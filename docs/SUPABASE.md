# Supabase setup

1. Create a project at supabase.com.
2. **SQL Editor**: run every file in `supabase/migrations/` in number order, `0001` to the last one
   (`0019` at the time of writing). They create the tables, Row Level Security, the public `media`
   storage bucket and the settings; `0002_seed.sql` adds sample data that you replace from the admin page.
3. **Authentication > Providers > Email**: turn **off** "Allow new users to sign up".
4. **Authentication > Users > Add user**: create the team member with email + password (tick "Auto confirm user").
5. Make them an admin (SQL Editor):

   ```sql
   insert into admins (user_id)
   select id from auth.users where email = 'team@example.com';
   ```

6. Copy `.env.example` to `.env.local` and fill in the project URL and anon key.
7. Run `npm run dev` and sign in at `/admin/login`.

Only users listed in the `admins` table can use `/admin` and write to the database
(enforced by Row Level Security, not just the UI). Product images and logos are stored in
the public `media` bucket created by the migration.

## Optional one-off files (`supabase/data/`)

Real menu data and clean-ups. All of them are safe to run twice: they add what is missing and
change nothing else.

| File | What it does |
| --- | --- |
| `sam-cafe-and-sweet-treats-menus.sql` | Adds the printed SAM Cafe & Restro (67 dishes) and Sweet Treats (21 cakes) menus |
| `sam-cafe-restro-photos.sql`, `sweet-treats-photos.sql` | Attaches their dish photos |
| `remove_placeholder_items.sql` | Deletes the five made-up seed items (Rice, Tomato, Beer, Rose, Cake) so customers never see invented prices |
| `chicken-box.sql`, `chicken-box-photos.sql`, `chicken-box-illustrations.sql` | The Chicken Box menu and its pictures |
