-- First "Today's picks" on the home page: three dishes per menu, all with a real photo.
-- The strip stays hidden while nothing is featured, so the site looks the same until this runs.
-- Change any pick in /admin -> Items -> "Feature on home" (the star); nothing here is fixed.
update items set is_featured = true
where is_featured = false
  and name in (
    -- The Chicken Box
    'TCB Special Bucket',
    'Cheesy Zinger Burger (Signature Burger)',
    'Combo 3',
    -- SAM Cafe & Restro
    'Chicken Momo jhol',
    'Chicken Biryani',
    'American Breakfast',
    -- Sweet Treats
    'Chocolate Truffle',
    'Red Velvet with cheese cream',
    'Mini Cake'
  );
