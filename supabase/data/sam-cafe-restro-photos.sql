-- Attaches the real dish photos in public/images/menu/sam-cafe-restro/ to the menu.
-- Safe to run again; it only fills items that have no picture yet.
update public.items i set image_url = '/images/menu/sam-cafe-restro/' || v.file || '.webp'
from public.places p, (values
  ('American Breakfast', 'american-breakfast'),
  ('Bread Butter Jam', 'bread-butter-jam'),
  ('Bread Omelette', 'bread-omelette'),
  ('Cheese Omelette', 'cheese-omelette'),
  ('Chicken Biryani', 'chicken-biryani'),
  ('Chicken Chilli', 'chicken-chilli'),
  ('Chicken Choila', 'chicken-choila'),
  ('Chicken Fried Rice', 'chicken-fried-rice'),
  ('Chicken Momo jhol', 'chicken-momo-jhol'),
  ('Chicken Momo steam', 'chicken-momo-steam'),
  ('Chicken Sadeko', 'chicken-sadeko'),
  ('Corn Paneer Wrap', 'corn-paneer-wrap'),
  ('Crunchy Chicken Wrap', 'crunchy-chicken-wrap'),
  ('Egg Biryani', 'egg-biryani'),
  ('Egg Fried Rice', 'egg-fried-rice'),
  ('French Fries', 'french-fries'),
  ('Fruits Salad', 'fruits-salad'),
  ('Garden Fresh Salad', 'garden-fresh-salad'),
  ('Muesli Bowl', 'muesli-bowl'),
  ('Mushroom Cholla', 'mushroom-cholla'),
  ('Mustange Aaloo', 'mustange-aaloo'),
  ('Pancake', 'pancake'),
  ('Paneer Chilli', 'paneer-chilli'),
  ('Papad Masala', 'papad-masala'),
  ('Plain Omelette', 'plain-omelette'),
  ('Pork Mo Steam', 'pork-mo-steam'),
  ('Pork Momo jhol', 'pork-momo-jhol'),
  ('Regular Breakfast', 'regular-breakfast'),
  ('Same Meat Lovers', 'same-meat-lovers'),
  ('Smoke Chicken', 'smoke-chicken'),
  ('Veg Fried Rice', 'veg-fried-rice'),
  ('Veg Momo jhol', 'veg-momo-jhol'),
  ('Veg Pakauda', 'veg-pakauda'),
  ('Veg steam momo', 'veg-steam-momo')
) as v(item, file)
where p.slug = 'sam-cafe-restro' and i.place_id = p.id and i.name = v.item and i.image_url is null;

select p.name as place, count(*) filter (where i.image_url is not null) as with_photo, count(*) as dishes
from public.items i join public.places p on p.id = i.place_id
where p.slug = 'sam-cafe-restro' group by p.name;
