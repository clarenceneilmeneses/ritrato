-- =============================================================================
-- Ritrato ni Max: his real equipment, and Events hidden for now
-- =============================================================================
-- Run once in the Supabase SQL editor. Shows on the site right away.
-- 1. replaces the equipment list with the one Max sent (December 22, 2026)
-- 2. hides the Events gallery. Nothing is deleted: to bring it back, open
--    Page sections > Events in the admin and click the eye.
-- =============================================================================

update public.sections
set visible = true,
    content = content || '{"groups": [
      {"name": "Camera Body", "items": ["Fujifilm X-T3"]},
      {"name": "Lenses", "items": [
        "Fujinon XF 16-55mm f/2.8",
        "Fujinon XF 55-200mm",
        "Viltrox 85mm f/1.8",
        "Viltrox 56mm f/1.7",
        "Viltrox 9mm f/2.8",
        "TTArtisan 27mm f/2.8"
      ]},
      {"name": "Lighting", "items": ["Godox AD200 Pro strobe with 60cm softbox"]}
    ]}'::jsonb
where type = 'equipment';

update public.sections
set visible = false
where type = 'gallery' and content->>'title' = 'Events';

-- check: Events visible = false, Equipment visible = true with 3 groups
select position, content->>'title' as title, visible, jsonb_array_length(content->'groups') as gear_groups
from public.sections order by position;
