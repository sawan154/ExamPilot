-- Apply once in the project's SQL Editor. Stop if this bucket already exists.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('exam-pilot-materials','exam-pilot-materials',false,20971520,
  array['application/pdf','image/jpeg','image/png','image/webp']);

create table public.material_reports (
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id text not null check (length(document_id) between 1 and 200),
  object_key text not null check (object_key ~ '^[0-9a-f-]{36}[.](pdf|jpg|jpeg|webp|png)$'),
  file_name text not null check (length(file_name) between 1 and 512),
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 20971520),
  modified bigint not null,
  category text not null check (category in ('Official syllabus','Past examination paper','Teacher material','Student notes','Other')),
  inspection jsonb not null check (
    jsonb_typeof(inspection)='object'
    and (inspection #>> '{document,documentId}') is not distinct from document_id
    and octet_length(inspection::text) <= 6291456
  ),
  added_at timestamptz not null default now(),
  primary key(user_id,document_id),
  unique(user_id,object_key)
);
alter table public.material_reports enable row level security;
revoke all on public.material_reports from public, anon, authenticated;
grant select,insert,update(category),delete on public.material_reports to authenticated;
create policy ep_reports_own on public.material_reports for all to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

-- Constrain this bucket even when a broader permissive policy exists.
create policy ep_materials_boundary on storage.objects as restrictive for all to public
using (bucket_id <> 'exam-pilot-materials' or
 ((storage.foldername(name))[1]=(select auth.uid())::text and owner_id=(select auth.uid())::text))
with check (bucket_id <> 'exam-pilot-materials' or
 ((storage.foldername(name))[1]=(select auth.uid())::text and owner_id=(select auth.uid())::text));
create policy ep_materials_immutable on storage.objects as restrictive for update to public
 using (bucket_id <> 'exam-pilot-materials') with check (bucket_id <> 'exam-pilot-materials');
create policy ep_materials_insert on storage.objects for insert to authenticated with check (
  bucket_id='exam-pilot-materials' and name ~ ('^'||(select auth.uid())::text||'/[0-9a-f-]{36}[.](pdf|jpeg|jpg|png|webp)$'));
create policy ep_materials_read on storage.objects for select to authenticated
  using (bucket_id='exam-pilot-materials' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy ep_materials_delete on storage.objects for delete to authenticated
  using (bucket_id='exam-pilot-materials' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
select 'Private materials ready' as result;
