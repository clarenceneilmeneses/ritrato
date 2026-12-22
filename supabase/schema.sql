-- =============================================================================
-- Ritrato ni Max — database for the portfolio CMS
-- =============================================================================
-- Run once: Supabase -> SQL editor -> paste this file -> Run.
-- Then run seed.sql (the current portfolio content) and admin.sql (who can edit).
-- Safe to run again.
--
-- Tables
--   site      one row of settings (hero, booking text, contact, SEO)
--   sections  the page, in order: about, marquee, galleries, testimonials, text, brands
--   photos    gallery photos (files live in the "media" storage bucket, or in
--             the site's own /img folder for the photos it shipped with)
--   admins    the accounts allowed to edit
--
-- Anyone can read what is visible. Only accounts listed in admins can change
-- anything, including uploading to the media bucket.
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables ----
create table if not exists public.site (
  id int primary key default 1 check (id = 1),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('about', 'marquee', 'gallery', 'testimonials', 'text', 'brands', 'equipment')),
  position int not null default 0,
  visible boolean not null default true,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sections_position_idx on public.sections (position);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  url text not null,
  storage_path text,
  width int not null default 0,
  height int not null default 0,
  alt text not null default '',
  position int not null default 0,
  box jsonb,
  created_at timestamptz not null default now()
);
create index if not exists photos_section_idx on public.photos (section_id, position);

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- keep updated_at honest
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists site_touch on public.site;
create trigger site_touch before update on public.site for each row execute function public.touch_updated_at();
drop trigger if exists sections_touch on public.sections;
create trigger sections_touch before update on public.sections for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------- is_admin ----
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ------------------------------------------------------------------ RLS ----
alter table public.site enable row level security;
alter table public.sections enable row level security;
alter table public.photos enable row level security;
alter table public.admins enable row level security;

drop policy if exists site_read on public.site;
create policy site_read on public.site for select to anon, authenticated using (true);
drop policy if exists site_write on public.site;
create policy site_write on public.site for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists sections_read on public.sections;
create policy sections_read on public.sections for select to anon, authenticated using (visible or public.is_admin());
drop policy if exists sections_write on public.sections;
create policy sections_write on public.sections for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists photos_read on public.photos;
create policy photos_read on public.photos for select to anon, authenticated
  using (exists (select 1 from public.sections s where s.id = section_id and (s.visible or public.is_admin())));
drop policy if exists photos_write on public.photos;
create policy photos_write on public.photos for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- an account can only see whether it is itself an admin; nobody can add admins from the app
drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

grant select on public.site, public.sections, public.photos to anon, authenticated;
grant insert, update, delete on public.site, public.sections, public.photos to authenticated;
grant select on public.admins to authenticated;

-- -------------------------------------------------------------- storage ----
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set public = true;

-- Storage needs SELECT to find a file before it can delete or overwrite it;
-- without this, removes "succeed" but delete nothing.
drop policy if exists media_admin_select on storage.objects;
create policy media_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_insert on storage.objects;
create policy media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());

notify pgrst, 'reload schema';

-- check: expect 4 tables and the bucket
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('site', 'sections', 'photos', 'admins')) as tables_ready,
  exists (select 1 from storage.buckets where id = 'media') as bucket_ready;
