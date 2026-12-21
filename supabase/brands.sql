-- =============================================================================
-- Ritrato ni Max: the "Worked with" section (brand logos)
-- =============================================================================
-- Run once in the Supabase SQL editor, after the site update is live.
-- 1. allows the new "brands" section type
-- 2. adds the section right after "Who am I?" with the 8 logos
-- Nothing else on the page is changed. Safe to run again.
-- =============================================================================

alter table public.sections drop constraint if exists sections_type_check;
alter table public.sections add constraint sections_type_check
  check (type in ('about', 'marquee', 'gallery', 'testimonials', 'text', 'brands'));

do $brands$
declare
  spot int;
begin
  if exists (select 1 from public.sections where type = 'brands') then
    raise notice 'a brands section already exists, skipped';
    return;
  end if;

  select coalesce(min(position) + 1, 0) into spot from public.sections where type = 'about';
  update public.sections set position = position + 1 where position >= spot;

  insert into public.sections (id, type, position, visible, content)
  values ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', 'brands', spot, true, '{"title": "Worked with"}'::jsonb);

  insert into public.photos (section_id, url, width, height, alt, position) values
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/art-in-island.webp', 1301, 215, 'Art in Island, The Media Square', 0),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/valencias.webp', 1108, 253, 'Valencia''s House of Paella', 1),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/escenzia.webp', 703, 398, 'Escenzia', 2),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/tanduay.webp', 1148, 244, 'Tanduay Brands International', 3),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/texas-roadhouse.webp', 721, 389, 'Texas Roadhouse', 4),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/easybus.webp', 1075, 261, 'EasyBus PH', 5),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/ananas.webp', 832, 337, 'Ananas', 6),
    ('b7a4d0c2-5e1f-4c39-9d68-2f8e61a3c750', '/img/brands/ayala-museum.webp', 1278, 219, 'Ayala Museum', 7);
end
$brands$;

-- check: expect "brands" right after "about", with 8 pictures
select s.position, s.type, s.content->>'title' as title, count(p.id) as pictures
from public.sections s left join public.photos p on p.section_id = s.id
group by s.id order by s.position;
