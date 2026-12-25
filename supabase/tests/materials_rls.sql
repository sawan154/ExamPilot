-- Run after uploading a test file as a signed-in user. Reads only, no files changed.
begin;
do $$
declare
  r public.material_reports%rowtype;
begin
  if not exists(select 1 from storage.buckets where id='exam-pilot-materials' and public=false)
    then raise exception 'Missing private bucket'; end if;
  select * into r from public.material_reports order by added_at desc limit 1;
  if not found then raise exception 'Upload a test file in Materials while signed in, then run this test'; end if;
  perform set_config('ep.owner',r.user_id::text,true);
  perform set_config('ep.object',r.user_id::text||'/'||r.object_key,true);
  perform set_config('ep.doc',r.document_id,true);
  if has_any_column_privilege('anon','public.material_reports','SELECT, INSERT, UPDATE')
    or has_table_privilege('anon','public.material_reports','DELETE')
    then raise exception 'Anonymous report privileges too broad'; end if;
end;
$$;
set local role authenticated;
do $$
declare
 a uuid := current_setting('ep.owner')::uuid;
 b uuid := gen_random_uuid();
 k text := current_setting('ep.object');
 d text := current_setting('ep.doc');
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 if auth.uid() is distinct from a then raise exception 'Invalid owner simulation'; end if;
 if not exists(select from public.material_reports where user_id=a and document_id=d)
    or not exists(select from storage.objects where bucket_id='exam-pilot-materials' and name=k)
    then raise exception 'Owner cannot read object metadata or report'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 if auth.uid() is distinct from b then raise exception 'Invalid second identity simulation'; end if;
 if exists(select from public.material_reports where user_id=a and document_id=d)
    or exists(select from storage.objects where bucket_id='exam-pilot-materials' and name=k)
    then raise exception 'Second user can read protected material metadata'; end if;
end;
$$;
rollback;
select 'Material metadata isolation checks passed' as result;
