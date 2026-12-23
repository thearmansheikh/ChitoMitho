-- "Tiffin by Saze" is Saze Restro: this renames the same place row, so its 24 categories,
-- 151 dishes and 103 dish photos stay attached. Nothing is copied or deleted.
-- The old page address /p/tiffin-by-saze keeps working: next.config.mjs sends it to /p/saze-restro.
update public.places
set name = 'Saze Restro',
    name_ne = 'साजे रेस्ट्रो',
    slug = 'saze-restro',
    description = 'A place to pause'
where slug = 'tiffin-by-saze';

-- The dish photos move with it: /images/menu/tiffin-by-saze/... becomes /images/menu/saze-restro/...
-- (the old photo addresses redirect too, so nothing breaks while this is being run)
update public.items i
set image_url = replace(i.image_url, '/images/menu/tiffin-by-saze/', '/images/menu/saze-restro/')
from public.places p
where i.place_id = p.id
  and p.slug = 'saze-restro'
  and i.image_url like '/images/menu/tiffin-by-saze/%';

-- Check the result
select p.name, p.slug, p.name_ne, p.description,
       count(distinct c.id) as categories,
       count(i.id) filter (where i.image_url is not null) as with_photo,
       count(i.id) as dishes
from public.places p
left join public.categories c on c.place_id = p.id
left join public.items i on i.place_id = p.id
where p.slug = 'saze-restro'
group by p.name, p.slug, p.name_ne, p.description;
