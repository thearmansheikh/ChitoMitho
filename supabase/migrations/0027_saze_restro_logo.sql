-- Saze Restro's own logo (the lime circle with "saze — A place to pause"), shrunk to the 256 px WebP the other partners use.
update public.places
set logo_url = '/images/partners/saze-restro.webp'
where slug = 'saze-restro';

-- Check the result
select name, slug, logo_url from public.places where slug = 'saze-restro';
