-- =============================================================================
-- Ritrato ni Max: his curated, full quality photos (December 2026)
-- =============================================================================
-- Run once in the Supabase SQL editor, after the site update is live.
-- Replaces the photos in Portraits, Graduations, Weddings and Food Photography
-- and the ones floating in the hero. Events and everything else stay as they are.
-- It stops without changing anything if it already ran, or if a photo was
-- uploaded to one of these galleries in the admin.
-- =============================================================================

do $photos$
declare
  galleries uuid[] := array[
    '59850a01-50da-4d78-8533-005f25e12aa8',
    '18531b46-e24d-4b89-8fcb-c4713ce4ecb8',
    'de79d17d-ef24-4c61-933e-dc969e5e0e70',
    'e6a8ec76-06de-4d53-b8df-d48178c17a16'
  ]::uuid[];
begin
  if exists (select 1 from public.photos where url like '/img/works/%') then
    raise notice 'the curated photos are already in, skipped';
    return;
  end if;
  if exists (select 1 from public.photos where section_id = any (galleries) and storage_path is not null) then
    raise exception 'A gallery has photos uploaded in the admin. Nothing was changed.';
  end if;

  delete from public.photos where section_id = any (galleries);

  insert into public.photos (section_id, url, width, height, alt, position) values
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/01.webp', 1184, 1776, 'Man in a grey suit smiling at a bar', 0),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/02.webp', 1184, 1776, 'Woman in a yellow dress against a dark backdrop', 1),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/03.webp', 1360, 2040, 'Smiling woman in a red restaurant booth', 2),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/04.webp', 1650, 2200, 'Close-up beauty portrait in white ruffles', 3),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/05.webp', 1184, 1776, 'Woman in black lying on a white studio floor', 4),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/06.webp', 1466, 2200, 'Woman in a black top with red rose embroidery', 5),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/07.webp', 1365, 2048, 'Office-themed portrait in front of a pinboard', 6),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/08.webp', 546, 820, 'Escenzia perfume campaign portrait', 7),
    ('59850a01-50da-4d78-8533-005f25e12aa8', '/img/works/portraits/09.webp', 1258, 2200, 'Woman in a cream Filipiniana-inspired outfit', 8),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/01.webp', 1466, 2200, 'Graduate in a cap looking up among trees', 0),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/02.webp', 1466, 2200, 'Graduate in white in front of the university tower', 1),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/03.webp', 2200, 1466, 'Four graduates in front of the main building', 2),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/04.webp', 1466, 2200, 'Graduate laughing in the rain', 3),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/05.webp', 1466, 2200, 'Red gown in front of golden lights', 4),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/06.webp', 1466, 2200, 'Two graduates walking hand in hand', 5),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/07.webp', 1466, 2200, 'Smiling graduate reaching her cap to the camera', 6),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/08.webp', 1466, 2200, 'Graduates spinning in a circle on the field', 7),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/09.webp', 1466, 2200, 'Portrait beside the tiger statue', 8),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/10.webp', 1466, 2200, 'Five friends in pastel dresses walking on campus', 9),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/11.webp', 1466, 2200, 'Graduate in a barong holding his cap', 10),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/12.webp', 1466, 2200, 'Silhouette in a gown against golden lights', 11),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/13.webp', 1466, 2200, 'Graduate sitting on the grass', 12),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/14.webp', 1466, 2200, 'Three graduates having coffee', 13),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/15.webp', 1466, 2200, 'Red gown against concrete architecture', 14),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/16.webp', 1466, 2200, 'Graduate with a purple hood on the walkway', 15),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/17.webp', 1466, 2200, 'Graduate in white on the university field', 16),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/18.webp', 1466, 2200, 'Dancing on the field in front of the tower', 17),
    ('18531b46-e24d-4b89-8fcb-c4713ce4ecb8', '/img/works/graduations/19.webp', 1184, 1776, 'Graduate in white on red steps', 18),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/01.webp', 712, 1066, 'Couple at the church altar', 0),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/02.webp', 1466, 2200, 'Couple holding hands under sunlit trees', 1),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/03.webp', 2200, 1466, 'Couple at the top of a grand staircase', 2),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/04.webp', 630, 943, 'Couple embracing under a chandelier', 3),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/05.webp', 1466, 2200, 'Hands with wedding rings', 4),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/06.webp', 1066, 712, 'Couple showing their rings', 5),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/07.webp', 1466, 2200, 'Couple dancing outdoors', 6),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/08.webp', 1466, 2200, 'Couple by a tall arched window', 7),
    ('de79d17d-ef24-4c61-933e-dc969e5e0e70', '/img/works/weddings/09.webp', 1360, 2040, 'Silhouette of a couple by a window', 8),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/01.webp', 1360, 2040, 'Pizza with basil on a wooden table', 0),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/02.webp', 2200, 1466, 'Table full of shared dishes', 1),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/03.webp', 1080, 1350, 'Texas Roadhouse meal with a guest', 2),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/04.webp', 2048, 2048, 'Texas Roadhouse set meal campaign', 3),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/05.webp', 1184, 1776, 'Tanduay rum bottles', 4),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/06.webp', 1080, 1350, 'Valencia''s La Merienda campaign', 5),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/07.webp', 1080, 1350, 'Valencia''s steak pasta campaign', 6),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/08.webp', 1466, 2200, 'Spaghetti and meatballs with waffles', 7),
    ('e6a8ec76-06de-4d53-b8df-d48178c17a16', '/img/works/food/09.webp', 1360, 2040, 'Iced and hot coffee drinks', 8);

  -- the old exact layout was measured for the old photos
  update public.sections set content = (content - 'ratio') || '{"layout": "auto"}'::jsonb where id = any (galleries);

  update public.site set content = jsonb_set(content, '{hero,photos}', '[{"url":"/img/works/portraits/09.webp","width":1258,"height":2200},{"url":"/img/works/weddings/04.webp","width":630,"height":943},{"url":"/img/works/food/02.webp","width":2200,"height":1466},{"url":"/img/works/graduations/19.webp","width":1184,"height":1776},{"url":"/img/events/06.jpg","width":819,"height":1229},{"url":"/img/events/01.jpg","width":888,"height":592},{"url":"/img/works/weddings/06.webp","width":1066,"height":712},{"url":"/img/works/graduations/03.webp","width":2200,"height":1466},{"url":"/img/works/portraits/01.webp","width":1184,"height":1776},{"url":"/img/works/food/03.webp","width":1080,"height":1350}]'::jsonb) where id = 1;
end
$photos$;

-- check: expect Portraits 9, Graduations 19, Weddings 9, Events 6, Food Photography 9
select s.content->>'title' as gallery, count(p.id) as photos
from public.sections s left join public.photos p on p.section_id = s.id
where s.type = 'gallery' group by s.id order by s.position;
