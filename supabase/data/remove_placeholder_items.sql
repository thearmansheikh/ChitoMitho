-- Removes the five sample items left over from the first seed. They were never real products:
-- the names and prices were invented to make the site look populated, and they are still visible to
-- customers today (Rice Rs.900, Tomato Rs.80, Beer Rs.450, Red Rose Bouquet Rs.1,500, Chocolate Cake Rs.1,200).
--
-- Paste the whole file into Supabase > SQL Editor and press Run. Safe to run twice: the second run
-- deletes nothing. It only ever touches these five rows, by place and name.

-- 1. What is about to go (look at this result first)
select p.name as place, i.name as item, i.price_npr as price
from public.items i
join public.places p on p.id = i.place_id
where (p.slug = 'grocery' and i.name in ('Rice', 'Tomato'))
   or (p.slug = 'drinks'  and i.name = 'Beer')
   or (p.slug = 'gifts'   and i.name in ('Red Rose Bouquet', 'Chocolate Cake'))
order by p.name, i.name;

-- 2. Delete them
delete from public.items i
using public.places p
where i.place_id = p.id
  and ((p.slug = 'grocery' and i.name in ('Rice', 'Tomato'))
    or (p.slug = 'drinks'  and i.name = 'Beer')
    or (p.slug = 'gifts'   and i.name in ('Red Rose Bouquet', 'Chocolate Cake')));

-- 3. What is left, per place (the three sample shelves should now read 0)
select p.name as place, count(i.id) as items
from public.places p
left join public.items i on i.place_id = p.id
group by p.name
order by p.name;
