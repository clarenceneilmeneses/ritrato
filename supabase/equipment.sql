-- =============================================================================
-- Ritrato ni Max: the Equipment section
-- =============================================================================
-- Run once in the Supabase SQL editor, after the site update is live.
-- 1. allows the new "equipment" section type
-- 2. adds the section right before the testimonials, with empty groups
-- It does not show on the site until the first item is typed in the admin.
-- Nothing else on the page is changed. Safe to run again.
-- =============================================================================

alter table public.sections drop constraint if exists sections_type_check;
alter table public.sections add constraint sections_type_check
  check (type in ('about', 'marquee', 'gallery', 'testimonials', 'text', 'brands', 'equipment'));

do $equipment$
declare
  spot int;
begin
  if exists (select 1 from public.sections where type = 'equipment') then
    raise notice 'an equipment section already exists, skipped';
    return;
  end if;

  select coalesce(
    (select min(position) from public.sections where type = 'testimonials'),
    (select max(position) + 1 from public.sections),
    0) into spot;
  update public.sections set position = position + 1 where position >= spot;

  insert into public.sections (type, position, visible, content)
  values ('equipment', spot, true, '{"title": "Equipment", "groups": [{"name": "Cameras", "items": []}, {"name": "Lenses", "items": []}, {"name": "Lighting", "items": []}, {"name": "Others", "items": []}]}'::jsonb);
end
$equipment$;

-- check: Equipment should be listed right above the testimonials
select position, type, content->>'title' as title from public.sections order by position;
