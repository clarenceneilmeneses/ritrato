-- =============================================================================
-- Ritrato ni Max: the Equipment section, with a sample list
-- =============================================================================
-- Run once in the Supabase SQL editor.
-- 1. allows the new "equipment" section type
-- 2. adds the section right before the testimonials
-- 3. fills it with SAMPLE gear, which shows on the site right away.
--    Max replaces it in the admin: Page sections > Equipment.
-- Safe to run again: a list that already has items is never overwritten.
-- =============================================================================

alter table public.sections drop constraint if exists sections_type_check;
alter table public.sections add constraint sections_type_check
  check (type in ('about', 'marquee', 'gallery', 'testimonials', 'text', 'brands', 'equipment'));

do $equipment$
declare
  spot int;
  sample jsonb := '[
    {"name": "Cameras",  "items": ["Sony A7 IV", "Sony A7 III"]},
    {"name": "Lenses",   "items": ["35mm f/1.4", "85mm f/1.8", "24-70mm f/2.8", "70-200mm f/2.8"]},
    {"name": "Lighting", "items": ["Godox AD200 Pro", "Godox V1 flash", "Softbox and reflectors"]},
    {"name": "Others",   "items": ["DJI Mini 4 Pro drone", "DJI RS 3 gimbal"]}
  ]'::jsonb;
begin
  if exists (select 1 from public.sections where type = 'equipment') then
    -- already added: fill it only if every group is still empty
    update public.sections set content = content || jsonb_build_object('groups', sample)
    where type = 'equipment'
      and not jsonb_path_exists(content, '$.groups[*].items[*] ? (@ != "")');
    return;
  end if;

  select coalesce(
    (select min(position) from public.sections where type = 'testimonials'),
    (select max(position) + 1 from public.sections),
    0) into spot;
  update public.sections set position = position + 1 where position >= spot;

  insert into public.sections (type, position, visible, content)
  values ('equipment', spot, true, jsonb_build_object('title', 'Equipment', 'groups', sample));
end
$equipment$;

-- check: Equipment should be right above the testimonials, with 4 groups
select position, type, content->>'title' as title, jsonb_array_length(content->'groups') as gear_groups
from public.sections order by position;
