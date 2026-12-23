-- Take the logo off Youberry, Anzee's and Circle Cafe & Bar. Their pages stay,
-- but the card falls back to the initial letter and they drop out of the home
-- logo strip and the type menus.
update public.places
set logo_url = null
where slug in ('youberry-restaurant', 'anzees-cafe-bakery', 'circle-cafe-bar');

-- Check the result (should be 6 rows with a logo, none of the three above)
select name, slug, logo_url from public.places where type = 'food' order by sort_order;
