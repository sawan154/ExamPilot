-- Run once in the ExamPilot Supabase SQL Editor. One current exam per account.
-- Store student inputs only. Revalidate them and recalculate results on load.
begin;

create table public.student_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  profile jsonb not null,
  updated_at timestamptz not null default now(),
  constraint valid_profile_object check (
    jsonb_typeof(profile) = 'object'
    and profile ?& array['studentName','subject','currentTime','examTime']
    and jsonb_typeof(profile->'studentName') = 'string'
    and jsonb_typeof(profile->'subject') = 'string'
    and char_length(trim(profile->>'studentName')) between 1 and 100
    and char_length(trim(profile->>'subject')) between 1 and 200
    and jsonb_typeof(profile->'currentTime') = 'string'
    and jsonb_typeof(profile->'examTime') = 'string'
    and octet_length(profile::text) <= 262144
  )
);

alter table public.student_profiles enable row level security;
revoke all on public.student_profiles from public, anon, authenticated;
grant select, insert (user_id, profile), update (profile) on public.student_profiles to authenticated;

create policy student_profiles_read on public.student_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy student_profiles_create on public.student_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy student_profiles_edit on public.student_profiles
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.exam_pilot_profile_timestamp() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke execute on function public.exam_pilot_profile_timestamp() from public, anon, authenticated;
create trigger student_profiles_timestamp before update on public.student_profiles
  for each row execute function public.exam_pilot_profile_timestamp();
commit;

select 'Profile table ready' as result;
