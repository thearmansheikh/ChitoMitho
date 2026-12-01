-- Loads the printed menus for SAM Cafe & Restro and Sweet Treats into the live database.
-- Paste this whole file into Supabase > SQL Editor and press Run, once.
-- Safe to run again: it only adds categories and items that are not there yet, and changes nothing else.
-- Prices are exactly as printed on the cards. Nepali names are left empty (nothing was printed on the cards).

-- ==============================================================================
-- SAM Cafe & Restro: 13 categories, 67 items
-- ==============================================================================

-- 1. Categories
insert into public.categories (place_id, name, sort_order)
select p.id, v.name, v.sort_order
from public.places p
cross join (values
  ('Nepali Breakfast', 1),
  ('English Breakfast', 2),
  ('Veg. Appetizer', 3),
  ('WRAP', 4),
  ('Hakka Noodles', 5),
  ('Salad', 6),
  ('Non-Veg Appetizer', 7),
  ('Sausage', 8),
  ('Pizza', 9),
  ('Biryani', 10),
  ('Fried Rice', 11),
  ('Mo: Mo', 12),
  ('Burger', 13)
) as v(name, sort_order)
where p.slug = 'sam-cafe-restro'
  and not exists (select 1 from public.categories x where x.place_id = p.id and lower(x.name) = lower(v.name));

-- 2. Items (name, price and description exactly as on the card)
insert into public.items (place_id, category_id, name, description, price_npr, is_available, sort_order)
select p.id, c.id, v.name, v.description, v.price, true, v.sort_order
from public.places p
cross join (values
  ('Nepali Breakfast', 'Kodo ko Roti', 300, null::text, 1),
  ('Nepali Breakfast', 'Fapar ko Roti', 300, null::text, 2),
  ('English Breakfast', 'Muesli Bowl', 290, null::text, 3),
  ('English Breakfast', 'Plain Omelette', 150, null::text, 4),
  ('English Breakfast', 'Cheese Omelette', 290, null::text, 5),
  ('English Breakfast', 'Sunny Side Up', 150, null::text, 6),
  ('English Breakfast', 'Pancake', 300, null::text, 7),
  ('English Breakfast', 'Bread Omelette', 290, null::text, 8),
  ('English Breakfast', 'Bread Butter Jam', 170, null::text, 9),
  ('English Breakfast', 'Regular Breakfast', 450, 'Two Slices of Toasted Bread, Sausage, Sunny Side Up, Mixed Fruit, Jam, Cup of Tea or Americano', 10),
  ('English Breakfast', 'American Breakfast', 600, 'Two Slices of Toasted Bread, Sausage, Bacon, Mixed Fruit, Sauteed Corn, Grilled Mushroom, Baked Beans, Sunny Side Up, butter jam with fresh juice', 11),
  ('Veg. Appetizer', 'Lokaliko Makai', 300, null::text, 12),
  ('Veg. Appetizer', 'Mustange Aaloo', 275, null::text, 13),
  ('Veg. Appetizer', 'Paneer Chilli', 345, null::text, 14),
  ('Veg. Appetizer', 'Mushroom Cholla', 365, null::text, 15),
  ('Veg. Appetizer', 'Peanuts Sadeko', 300, null::text, 16),
  ('Veg. Appetizer', 'Wai Wai Sadeko', 150, null::text, 17),
  ('Veg. Appetizer', 'Chatpate', 150, null::text, 18),
  ('Veg. Appetizer', 'Papad Masala', 350, null::text, 19),
  ('Veg. Appetizer', 'Paneer Pakauda', 345, null::text, 20),
  ('Veg. Appetizer', 'Veg Pakauda', 295, null::text, 21),
  ('Veg. Appetizer', 'French Fries', 200, null::text, 22),
  ('Veg. Appetizer', 'Chips Chilli', 290, null::text, 23),
  ('WRAP', 'Corn Paneer Wrap', 400, null::text, 24),
  ('WRAP', 'Fish Finger Wrap', 400, null::text, 25),
  ('WRAP', 'Crunchy Chicken Wrap', 400, null::text, 26),
  ('Hakka Noodles', 'Chicken Hakka Noodles', 250, null::text, 27),
  ('Hakka Noodles', 'Veg Hakka Noodles', 200, null::text, 28),
  ('Hakka Noodles', 'Pork Hakka Noodles', 270, null::text, 29),
  ('Hakka Noodles', 'Egg Hakka Noodles', 230, null::text, 30),
  ('Hakka Noodles', 'Mixed Hakka Noodles', 370, null::text, 31),
  ('Salad', 'Garden Fresh Salad', 200, null::text, 32),
  ('Salad', 'Nepali Salad', 200, null::text, 33),
  ('Salad', 'Fruits Salad', 550, null::text, 34),
  ('Non-Veg Appetizer', 'High Voltage Pork', 450, null::text, 35),
  ('Non-Veg Appetizer', 'Timur Chicken', 395, null::text, 36),
  ('Non-Veg Appetizer', 'Chicken Chilli', 395, null::text, 37),
  ('Non-Veg Appetizer', 'Chicken Choila', 395, null::text, 38),
  ('Non-Veg Appetizer', 'Chicken Sadeko', 360, null::text, 39),
  ('Non-Veg Appetizer', 'Chicken Hot Wings', 420, null::text, 40),
  ('Non-Veg Appetizer', 'Pork Chilli', 395, null::text, 41),
  ('Non-Veg Appetizer', 'Pork Sadeko', 395, null::text, 42),
  ('Non-Veg Appetizer', 'Sukuti Sadeko', 375, null::text, 43),
  ('Non-Veg Appetizer', 'Sukuti Fire', 390, null::text, 44),
  ('Sausage', 'Sausage Fried', 300, null::text, 45),
  ('Sausage', 'Sausage Chilli', 350, null::text, 46),
  ('Sausage', 'Sausage Boiled', 300, null::text, 47),
  ('Pizza', 'Margherita', 450, null::text, 48),
  ('Pizza', 'Italian', 550, null::text, 49),
  ('Pizza', 'Smoke Chicken', 500, null::text, 50),
  ('Pizza', 'Funghi', 500, null::text, 51),
  ('Pizza', 'Same Meat Lovers', 695, null::text, 52),
  ('Biryani', 'Chicken Biryani', 370, null::text, 53),
  ('Biryani', 'Egg Biryani', 400, null::text, 54),
  ('Biryani', 'Veg Biryani', 380, null::text, 55),
  ('Fried Rice', 'Pork Fried Rice', 265, null::text, 56),
  ('Fried Rice', 'Chicken Fried Rice', 250, null::text, 57),
  ('Fried Rice', 'Veg Fried Rice', 200, null::text, 58),
  ('Fried Rice', 'Egg Fried Rice', 230, null::text, 59),
  ('Fried Rice', 'Mixed Fried Rice', 350, null::text, 60),
  ('Mo: Mo', 'Pork Mo Steam', 220, null::text, 61),
  ('Mo: Mo', 'Pork Momo jhol', 240, null::text, 62),
  ('Mo: Mo', 'Chicken Momo steam', 220, null::text, 63),
  ('Mo: Mo', 'Chicken Momo jhol', 240, null::text, 64),
  ('Mo: Mo', 'Veg steam momo', 170, null::text, 65),
  ('Mo: Mo', 'Veg Momo jhol', 190, null::text, 66),
  ('Burger', 'Club Burger', 495, null::text, 67)
) as v(category, name, price, description, sort_order)
left join public.categories c on c.place_id = p.id and lower(c.name) = lower(v.category)
where p.slug = 'sam-cafe-restro'
  and not exists (select 1 from public.items x where x.place_id = p.id and lower(x.name) = lower(v.name));

-- ==============================================================================
-- Sweet Treats Dharan: 1 categories, 21 items
-- ==============================================================================

-- 1. Categories
insert into public.categories (place_id, name, sort_order)
select p.id, v.name, v.sort_order
from public.places p
cross join (values
  ('Cakes', 1)
) as v(name, sort_order)
where p.slug = 'sweet-treats'
  and not exists (select 1 from public.categories x where x.place_id = p.id and lower(x.name) = lower(v.name));

-- 2. Items (name, price and description exactly as on the card)
insert into public.items (place_id, category_id, name, description, price_npr, is_available, sort_order)
select p.id, c.id, v.name, v.description, v.price, true, v.sort_order
from public.places p
cross join (values
  ('Cakes', 'Vanilla', 500, null::text, 1),
  ('Cakes', 'Chocolate Vanilla', 600, null::text, 2),
  ('Cakes', 'Choco Vanilla', 650, null::text, 3),
  ('Cakes', 'Strawberry', 600, null::text, 4),
  ('Cakes', 'Pineapple', 600, null::text, 5),
  ('Cakes', 'Black Forest', 600, null::text, 6),
  ('Cakes', 'White Forest', 700, null::text, 7),
  ('Cakes', 'Butterscotch', 700, null::text, 8),
  ('Cakes', 'Mocha', 700, null::text, 9),
  ('Cakes', 'Chocolate Cake', 700, null::text, 10),
  ('Cakes', 'White Chocolate Cake', 800, null::text, 11),
  ('Cakes', 'KitKat Cake', 800, null::text, 12),
  ('Cakes', 'Chocolate Truffle', 900, null::text, 13),
  ('Cakes', 'Blueberry Cake', 900, null::text, 14),
  ('Cakes', 'Caramel Cake', 900, null::text, 15),
  ('Cakes', 'Red Velvet without cheese cream', 900, null::text, 16),
  ('Cakes', 'Red Velvet with cheese cream', 1000, null::text, 17),
  ('Cakes', 'Bento Cake', 390, null::text, 18),
  ('Cakes', 'Mini Cake', 450, null::text, 19),
  ('Cakes', 'Bento with Cupcake (Normal)', 700, null::text, 20),
  ('Cakes', 'Bento with Cupcake (Extra Design)', 900, null::text, 21)
) as v(category, name, price, description, sort_order)
left join public.categories c on c.place_id = p.id and lower(c.name) = lower(v.category)
where p.slug = 'sweet-treats'
  and not exists (select 1 from public.items x where x.place_id = p.id and lower(x.name) = lower(v.name));

-- ==============================================================================
-- 3. Check the result (this is the part you should read)
-- ==============================================================================
select pl.name as place,
       count(distinct c.id) as categories,
       count(distinct i.id) as items,
       min(i.price_npr) as cheapest,
       max(i.price_npr) as dearest
from public.places pl
left join public.categories c on c.place_id = pl.id
left join public.items i on i.place_id = pl.id
where pl.slug in ('sam-cafe-restro', 'sweet-treats')
group by pl.name
order by pl.name;
