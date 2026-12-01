-- Attaches the real dish photos in public/images/menu/sweet-treats/ to the menu.
-- Safe to run again; it only fills items that have no picture yet.
update public.items i set image_url = '/images/menu/sweet-treats/' || v.file || '.webp'
from public.places p, (values
  ('Caramel Cake', 'caramel-cake')
) as v(item, file)
where p.slug = 'sweet-treats' and i.place_id = p.id and i.name = v.item and i.image_url is null;

select p.name as place, count(*) filter (where i.image_url is not null) as with_photo, count(*) as dishes
from public.items i join public.places p on p.id = i.place_id
where p.slug = 'sweet-treats' group by p.name;
