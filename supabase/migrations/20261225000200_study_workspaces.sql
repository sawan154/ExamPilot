-- One snapshot per student and exam. Apply once as postgres.
begin;
create table public.study_workspaces (
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id text not null check (exam_id ~ '^[a-f0-9]{64}$'),
  revision integer not null default 1 check (revision > 0),
  content jsonb not null check (
    jsonb_typeof(content) = 'object'
    and content - array['chapters','plans','history']::text[] = '{}'::jsonb
    and octet_length(content::text) <= 6291456
  ),
  updated_at timestamptz not null default now(),
  primary key(user_id, exam_id)
);

alter table public.study_workspaces enable row level security;
revoke all on public.study_workspaces from public, anon, authenticated;
grant select, insert(user_id, exam_id, content), update(content)
  on public.study_workspaces to authenticated;
create policy study_read on public.study_workspaces for select to authenticated
  using ((select auth.uid()) = user_id);
create policy study_insert on public.study_workspaces for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy study_update on public.study_workspaces for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.exam_pilot_study_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke execute on function public.exam_pilot_study_revision() from public, anon, authenticated;
create trigger study_revision before update on public.study_workspaces
  for each row execute function public.exam_pilot_study_revision();
commit;
select 'Study storage ready' as result;
