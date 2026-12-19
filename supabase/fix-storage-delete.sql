-- =============================================================================
-- fix-storage-delete.sql — deleted or replaced photos now leave storage too
-- =============================================================================
-- 2026-12-19. Supabase Storage has to be allowed to SELECT a file before it
-- can delete it. schema.sql only allowed delete, so deleting or replacing a
-- photo in the admin removed it from the site but left the file in the bucket.
-- (schema.sql now includes this too.) Safe to run more than once.
-- =============================================================================

drop policy if exists media_admin_select on storage.objects;
create policy media_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_admin());

-- check: expect true
select exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'media_admin_select') as fixed;
