-- Run entire file as postgres. A real account is needed, no new account required.
begin;
do $$
declare
  owner_id uuid := (select id from auth.users limit 1);
begin
  if owner_id is null then raise exception 'Sign up first'; end if;
  perform set_config('exampilot.owner',owner_id::text,true);
  if has_any_column_privilege('anon','public.study_workspaces','SELECT, INSERT, UPDATE')
     or has_table_privilege('anon','public.study_workspaces','DELETE') then
    raise exception 'Guest access is too broad';
  end if;
end;
$$;
set local role authenticated;
do $$
declare
  a uuid := current_setting('exampilot.owner')::uuid;
  b uuid := gen_random_uuid();
  k text := repeat(replace(gen_random_uuid()::text,'-',''),2);
  rev integer;
begin
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
  if auth.uid() is distinct from a then raise exception 'Account A simulation failed'; end if;
  insert into public.study_workspaces(user_id,exam_id,content) values(a,k,'{}');
  update public.study_workspaces set content='{"plans":{}}'
    where user_id=a and exam_id=k and revision=1 returning revision into rev;
  if rev is distinct from 2 then raise exception 'Owner update failed'; end if;
  update public.study_workspaces set content='{}' where user_id=a and exam_id=k and revision=1;
  if found then raise exception 'Stale version was accepted'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
  if auth.uid() is distinct from b then raise exception 'Account B simulation failed'; end if;
  if exists(select from public.study_workspaces where user_id=a and exam_id=k) then
    raise exception 'Cross-account read allowed'; end if;
  update public.study_workspaces set content='{}' where user_id=a and exam_id=k;
  if found then raise exception 'Cross-account update allowed'; end if;
  begin
    insert into public.study_workspaces(user_id,exam_id,content)
      values(a,repeat(replace(gen_random_uuid()::text,'-',''),2),'{}');
    raise exception 'Cross-account insert allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
select 'Study isolation and revision checks passed' as result;
