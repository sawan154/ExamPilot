-- Run once as postgres. Links only; Eve owns messages and enforces membership.
begin;
create table public.tutor_links (
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id text not null check (session_id ~ '^[A-Za-z0-9_-]{1,160}$'),
 created_at timestamptz not null default now(),
 primary key(user_id,session_id)
);
create index tutor_links_recent on public.tutor_links(user_id,created_at desc);
alter table public.tutor_links enable row level security;
revoke all on public.tutor_links from public, anon, authenticated;
grant select,insert(user_id,session_id),delete on public.tutor_links to authenticated;
create policy tutor_links_read on public.tutor_links for select to authenticated
 using ((select auth.uid())=user_id);
create policy tutor_links_save on public.tutor_links for insert to authenticated
 with check ((select auth.uid())=user_id);
create policy tutor_links_remove on public.tutor_links for delete to authenticated
 using ((select auth.uid())=user_id);
commit;
select 'Tutor links ready' as result;
