-- Run this whole file as postgres in the Supabase SQL Editor after migration.
-- Requires one account with no profile yet. No new Auth users are created.
-- The second identity is simulated. All profile writes roll back.
begin;
do $$
declare
  owner_id uuid;
begin
  select u.id into owner_id from auth.users u
    where not exists (select 1 from public.student_profiles p where p.user_id = u.id)
    limit 1;
  if owner_id is null then
    raise exception 'Sign up one test account without a cloud profile before running this test.';
  end if;
  perform set_config('exampilot.test_owner', owner_id::text, true);
  if has_table_privilege('anon','public.student_profiles','SELECT')
    or has_any_column_privilege('anon','public.student_profiles','INSERT')
    or has_any_column_privilege('anon','public.student_profiles','UPDATE')
    or has_table_privilege('anon','public.student_profiles','DELETE') then
    raise exception 'Guest access is too broad';
  end if;
end;
$$;

set local role authenticated;
do $$
declare
  owner_id uuid := current_setting('exampilot.test_owner')::uuid;
  other_id uuid := gen_random_uuid();
  sample jsonb := '{"studentName":"Test student","subject":"Control Systems","currentTime":"2026-12-25T10:00:00Z","examTime":"2026-12-27T10:00:00Z","internalObtained":18,"internalMaximum":30,"externalMaximum":70,"passingTotal":40,"targetTotal":60,"additionalBufferMinutes":0,"commitments":[]}';
begin
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  if auth.uid() is distinct from owner_id then raise exception 'Owner simulation failed'; end if;
  insert into public.student_profiles(profile) values (sample);
  update public.student_profiles set profile = profile || '{"subject":"Updated"}'::jsonb where user_id = owner_id;
  if not found then raise exception 'Owner update failed'; end if;
  if not exists (select 1 from public.student_profiles where user_id = owner_id and profile->>'subject'='Updated') then
    raise exception 'Owner read failed';
  end if;
  perform set_config('request.jwt.claim.sub',other_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other_id,'role','authenticated')::text,true);
  if auth.uid() is distinct from other_id then raise exception 'Second identity simulation failed'; end if;
  if exists (select 1 from public.student_profiles where user_id=owner_id) then
    raise exception 'Second identity read the owner profile';
  end if;
  update public.student_profiles set profile=sample where user_id=owner_id;
  if found then raise exception 'Second identity changed the owner profile'; end if;
  begin
    insert into public.student_profiles(user_id,profile) values (owner_id,sample);
    raise exception 'Second identity inserted for another user';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
select 'Profile isolation checks passed' as result;
