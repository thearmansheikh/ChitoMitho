-- Prompt 4 of the improvement plan: gifts sent from abroad, groceries, and per-area guide charges.
-- Everything here is additive and safe to run on live data: new columns are nullable or defaulted,
-- the new table is empty, and place_order only grows new optional fields.

-- A. Gifts from abroad. The page stays hidden until the switch is turned on.
alter table public.settings add column if not exists send_gifts_enabled boolean not null default false;

-- Sender (abroad) and recipient (in Nepal), kept on gift orders only.
alter table public.orders
  add column if not exists sender_name text,
  add column if not exists sender_phone text,
  add column if not exists sender_country text,
  add column if not exists recipient_name text,
  add column if not exists recipient_phone text,
  add column if not exists keep_surprise boolean,
  add column if not exists want_photo boolean;

-- B. Grocery products: a real product list with photo, unit, price and category.
create table if not exists public.grocery_products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  name_ne text,
  category text,
  category_ne text,
  unit text,                                   -- kg, packet, litre, dozen...
  price_npr numeric(10, 2) not null check (price_npr >= 0),
  description text,
  image_url text,
  is_available boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists grocery_products_category_idx on public.grocery_products (category);
create index if not exists grocery_products_sort_idx on public.grocery_products (sort_order, name);

drop trigger if exists grocery_products_set_updated_at on public.grocery_products;
create trigger grocery_products_set_updated_at before update on public.grocery_products
for each row execute function public.set_updated_at();

alter table public.grocery_products enable row level security;

drop policy if exists grocery_products_public_read on public.grocery_products;
create policy grocery_products_public_read on public.grocery_products for select to anon, authenticated using (is_available);
drop policy if exists grocery_products_admin_all on public.grocery_products;
create policy grocery_products_admin_all on public.grocery_products for all to authenticated using (is_admin()) with check (is_admin());

-- C. Guide delivery charge per area: an optional note that sits beside the charge ("usually Rs. 600, confirmed on WhatsApp").
alter table public.areas
  add column if not exists charge_note text,
  add column if not exists charge_note_ne text;

-- The writing function, same as 0022 with the sender / recipient fields for gift orders.
create or replace function public.place_order(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_ip text;
  v_hash text;
  v_n int;
  v_items jsonb;
  v_subtotal numeric(12, 2);
  v_inserted boolean := false;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  -- every field the table accepts, checked here as well as in the route
  if coalesce(p->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if coalesce(p->>'ref', '') !~ '^CM-[0-9]{4}-[A-Z0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if coalesce(p->>'order_type', '') not in ('food', 'grocery', 'liquor', 'gifts', 'parcel', 'anything') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(coalesce(p->>'customer_name', '')) not between 2 and 80 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if coalesce(p->>'customer_phone', '') !~ '^\+977[0-9]{9,10}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(coalesce(p->>'area', '')) not between 1 and 80 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(coalesce(p->>'address', '')) > 300 or char_length(coalesce(p->>'notes', '')) > 500 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if nullif(p->>'payment', '') is not null and p->>'payment' not in ('cod', 'qr') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if coalesce(nullif(p->>'language', ''), 'en') not in ('en', 'ne') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if nullif(p->>'device', '') is not null and p->>'device' not in ('mobile', 'desktop') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(coalesce(p->>'area_group', '')) > 20 or char_length(coalesce(p->>'referrer', '')) > 300
     or char_length(coalesce(p->>'visitor_id', '')) > 64 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if nullif(p->>'area_id', '') is not null
     and p->>'area_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}

  -- items: an array of priced lines, each one checked, and the subtotal worked out here
  if p->'items' is null or jsonb_typeof(p->'items') <> 'array' then
    v_items := '[]'::jsonb;
  else
    v_items := p->'items';
  end if;
  if jsonb_array_length(v_items) > 50 or pg_column_size(v_items) > 60000 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_items) as e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'id', '') = '' or char_length(e->>'id') > 64
       or coalesce(e->>'name', '') = '' or char_length(e->>'name') > 120
       or coalesce(e->>'qty', '') !~ '^[0-9]{1,2}$' or (e->>'qty')::int not between 1 and 50
       or coalesce(e->>'unit_price', '') !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  select coalesce(sum((e->>'qty')::int * (e->>'unit_price')::numeric), 0)
    into v_subtotal from jsonb_array_elements(v_items) as e;

  -- rate limit: 10 orders per 10 minutes from one address, kept only as a hash.
  -- The server route knows the customer's address and sends its hash; a caller that does not send
  -- one gets its own address hashed here from the request headers.
  v_hash := nullif(p->>'ip_hash', '');
  if v_hash is not null and v_hash !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if v_hash is null then
    begin
      v_ip := trim(split_part(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''), ',', 1));
    exception when others then
      v_ip := '';
    end;
    if v_ip <> '' then
      v_hash := left(encode(digest('chitto-mitho:' || v_ip, 'sha256'), 'hex'), 32);
    end if;
  end if;
  if v_hash is not null then
    select count(*) into v_n from public.orders where ip_hash = v_hash and created_at > now() - interval '10 minutes';
    if v_n >= 10 then
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end if;

  insert into public.orders (
    id, ref, order_type, status, customer_name, customer_phone, area, area_id, area_group,
    address, notes, payment, items, items_subtotal, language, source, referrer, device, visitor_id, ip_hash,
    sender_name, sender_phone, sender_country, recipient_name, recipient_phone, keep_surprise, want_photo
  ) values (
    (p->>'id')::uuid, p->>'ref', p->>'order_type', 'new',
    left(trim(p->>'customer_name'), 80), p->>'customer_phone', left(trim(p->>'area'), 80),
    case when nullif(p->>'area_id', '') is not null and exists (select 1 from public.areas a where a.id = (p->>'area_id')::uuid)
         then (p->>'area_id')::uuid else null end,
    nullif(p->>'area_group', ''), nullif(p->>'address', ''), nullif(p->>'notes', ''), nullif(p->>'payment', ''),
    v_items, round(v_subtotal, 2), coalesce(nullif(p->>'language', ''), 'en'), 'website',
    nullif(p->>'referrer', ''), nullif(p->>'device', ''), nullif(p->>'visitor_id', ''), v_hash,
    nullif(left(trim(coalesce(p->>'sender_name', '')), 80), ''),
    nullif(left(trim(coalesce(p->>'sender_phone', '')), 30), ''),
    nullif(left(trim(coalesce(p->>'sender_country', '')), 60), ''),
    nullif(left(trim(coalesce(p->>'recipient_name', '')), 80), ''),
    nullif(left(trim(coalesce(p->>'recipient_phone', '')), 30), ''),
    case when p->>'keep_surprise' = 'true' then true when p->>'keep_surprise' = 'false' then false else null end,
    case when p->>'want_photo' = 'true' then true when p->>'want_photo' = 'false' then false else null end
  )
  -- a retry of the same order (same id) changes nothing
  on conflict (id) do nothing;
  v_inserted := found;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'ref', p->>'ref');

exception
  when unique_violation then
    -- a different order already uses this reference
    return jsonb_build_object('ok', false, 'error', 'duplicate_ref');
  when others then
    raise log 'place_order failed: %', sqlerrm;
    return jsonb_build_object('ok', false, 'error', 'save_failed');
end;
$$; then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  -- Sender and recipient (a gift sent from abroad): kept only on gift orders, every field length-checked.
  if coalesce(p->>'sender_name', '') <> '' or coalesce(p->>'recipient_name', '') <> '' then
    if p->>'order_type' <> 'gifts' then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    if char_length(coalesce(p->>'sender_name', '')) > 80 or char_length(coalesce(p->>'sender_phone', '')) > 30
       or char_length(coalesce(p->>'sender_country', '')) > 60
       or char_length(coalesce(p->>'recipient_name', '')) > 80 or char_length(coalesce(p->>'recipient_phone', '')) > 30 then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    if coalesce(p->>'sender_phone', '') <> '' and p->>'sender_phone' !~ '^+[0-9]{7,20}

  -- items: an array of priced lines, each one checked, and the subtotal worked out here
  if p->'items' is null or jsonb_typeof(p->'items') <> 'array' then
    v_items := '[]'::jsonb;
  else
    v_items := p->'items';
  end if;
  if jsonb_array_length(v_items) > 50 or pg_column_size(v_items) > 60000 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_items) as e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'id', '') = '' or char_length(e->>'id') > 64
       or coalesce(e->>'name', '') = '' or char_length(e->>'name') > 120
       or coalesce(e->>'qty', '') !~ '^[0-9]{1,2}$' or (e->>'qty')::int not between 1 and 50
       or coalesce(e->>'unit_price', '') !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  select coalesce(sum((e->>'qty')::int * (e->>'unit_price')::numeric), 0)
    into v_subtotal from jsonb_array_elements(v_items) as e;

  -- rate limit: 10 orders per 10 minutes from one address, kept only as a hash.
  -- The server route knows the customer's address and sends its hash; a caller that does not send
  -- one gets its own address hashed here from the request headers.
  v_hash := nullif(p->>'ip_hash', '');
  if v_hash is not null and v_hash !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if v_hash is null then
    begin
      v_ip := trim(split_part(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''), ',', 1));
    exception when others then
      v_ip := '';
    end;
    if v_ip <> '' then
      v_hash := left(encode(digest('chitto-mitho:' || v_ip, 'sha256'), 'hex'), 32);
    end if;
  end if;
  if v_hash is not null then
    select count(*) into v_n from public.orders where ip_hash = v_hash and created_at > now() - interval '10 minutes';
    if v_n >= 10 then
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end if;

  insert into public.orders (
    id, ref, order_type, status, customer_name, customer_phone, area, area_id, area_group,
    address, notes, payment, items, items_subtotal, language, source, referrer, device, visitor_id, ip_hash
  ) values (
    (p->>'id')::uuid, p->>'ref', p->>'order_type', 'new',
    left(trim(p->>'customer_name'), 80), p->>'customer_phone', left(trim(p->>'area'), 80),
    case when nullif(p->>'area_id', '') is not null and exists (select 1 from public.areas a where a.id = (p->>'area_id')::uuid)
         then (p->>'area_id')::uuid else null end,
    nullif(p->>'area_group', ''), nullif(p->>'address', ''), nullif(p->>'notes', ''), nullif(p->>'payment', ''),
    v_items, round(v_subtotal, 2), coalesce(nullif(p->>'language', ''), 'en'), 'website',
    nullif(p->>'referrer', ''), nullif(p->>'device', ''), nullif(p->>'visitor_id', ''), v_hash
  )
  -- a retry of the same order (same id) changes nothing
  on conflict (id) do nothing;
  v_inserted := found;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'ref', p->>'ref');

exception
  when unique_violation then
    -- a different order already uses this reference
    return jsonb_build_object('ok', false, 'error', 'duplicate_ref');
  when others then
    raise log 'place_order failed: %', sqlerrm;
    return jsonb_build_object('ok', false, 'error', 'save_failed');
end;
$$; then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    if coalesce(p->>'recipient_phone', '') <> '' and p->>'recipient_phone' !~ '^+977[0-9]{9,10}

  -- items: an array of priced lines, each one checked, and the subtotal worked out here
  if p->'items' is null or jsonb_typeof(p->'items') <> 'array' then
    v_items := '[]'::jsonb;
  else
    v_items := p->'items';
  end if;
  if jsonb_array_length(v_items) > 50 or pg_column_size(v_items) > 60000 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_items) as e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'id', '') = '' or char_length(e->>'id') > 64
       or coalesce(e->>'name', '') = '' or char_length(e->>'name') > 120
       or coalesce(e->>'qty', '') !~ '^[0-9]{1,2}$' or (e->>'qty')::int not between 1 and 50
       or coalesce(e->>'unit_price', '') !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  select coalesce(sum((e->>'qty')::int * (e->>'unit_price')::numeric), 0)
    into v_subtotal from jsonb_array_elements(v_items) as e;

  -- rate limit: 10 orders per 10 minutes from one address, kept only as a hash.
  -- The server route knows the customer's address and sends its hash; a caller that does not send
  -- one gets its own address hashed here from the request headers.
  v_hash := nullif(p->>'ip_hash', '');
  if v_hash is not null and v_hash !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if v_hash is null then
    begin
      v_ip := trim(split_part(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''), ',', 1));
    exception when others then
      v_ip := '';
    end;
    if v_ip <> '' then
      v_hash := left(encode(digest('chitto-mitho:' || v_ip, 'sha256'), 'hex'), 32);
    end if;
  end if;
  if v_hash is not null then
    select count(*) into v_n from public.orders where ip_hash = v_hash and created_at > now() - interval '10 minutes';
    if v_n >= 10 then
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end if;

  insert into public.orders (
    id, ref, order_type, status, customer_name, customer_phone, area, area_id, area_group,
    address, notes, payment, items, items_subtotal, language, source, referrer, device, visitor_id, ip_hash
  ) values (
    (p->>'id')::uuid, p->>'ref', p->>'order_type', 'new',
    left(trim(p->>'customer_name'), 80), p->>'customer_phone', left(trim(p->>'area'), 80),
    case when nullif(p->>'area_id', '') is not null and exists (select 1 from public.areas a where a.id = (p->>'area_id')::uuid)
         then (p->>'area_id')::uuid else null end,
    nullif(p->>'area_group', ''), nullif(p->>'address', ''), nullif(p->>'notes', ''), nullif(p->>'payment', ''),
    v_items, round(v_subtotal, 2), coalesce(nullif(p->>'language', ''), 'en'), 'website',
    nullif(p->>'referrer', ''), nullif(p->>'device', ''), nullif(p->>'visitor_id', ''), v_hash
  )
  -- a retry of the same order (same id) changes nothing
  on conflict (id) do nothing;
  v_inserted := found;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'ref', p->>'ref');

exception
  when unique_violation then
    -- a different order already uses this reference
    return jsonb_build_object('ok', false, 'error', 'duplicate_ref');
  when others then
    raise log 'place_order failed: %', sqlerrm;
    return jsonb_build_object('ok', false, 'error', 'save_failed');
end;
$$; then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
  end if;

  -- items: an array of priced lines, each one checked, and the subtotal worked out here
  if p->'items' is null or jsonb_typeof(p->'items') <> 'array' then
    v_items := '[]'::jsonb;
  else
    v_items := p->'items';
  end if;
  if jsonb_array_length(v_items) > 50 or pg_column_size(v_items) > 60000 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_items) as e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'id', '') = '' or char_length(e->>'id') > 64
       or coalesce(e->>'name', '') = '' or char_length(e->>'name') > 120
       or coalesce(e->>'qty', '') !~ '^[0-9]{1,2}$' or (e->>'qty')::int not between 1 and 50
       or coalesce(e->>'unit_price', '') !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  select coalesce(sum((e->>'qty')::int * (e->>'unit_price')::numeric), 0)
    into v_subtotal from jsonb_array_elements(v_items) as e;

  -- rate limit: 10 orders per 10 minutes from one address, kept only as a hash.
  -- The server route knows the customer's address and sends its hash; a caller that does not send
  -- one gets its own address hashed here from the request headers.
  v_hash := nullif(p->>'ip_hash', '');
  if v_hash is not null and v_hash !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if v_hash is null then
    begin
      v_ip := trim(split_part(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''), ',', 1));
    exception when others then
      v_ip := '';
    end;
    if v_ip <> '' then
      v_hash := left(encode(digest('chitto-mitho:' || v_ip, 'sha256'), 'hex'), 32);
    end if;
  end if;
  if v_hash is not null then
    select count(*) into v_n from public.orders where ip_hash = v_hash and created_at > now() - interval '10 minutes';
    if v_n >= 10 then
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end if;

  insert into public.orders (
    id, ref, order_type, status, customer_name, customer_phone, area, area_id, area_group,
    address, notes, payment, items, items_subtotal, language, source, referrer, device, visitor_id, ip_hash
  ) values (
    (p->>'id')::uuid, p->>'ref', p->>'order_type', 'new',
    left(trim(p->>'customer_name'), 80), p->>'customer_phone', left(trim(p->>'area'), 80),
    case when nullif(p->>'area_id', '') is not null and exists (select 1 from public.areas a where a.id = (p->>'area_id')::uuid)
         then (p->>'area_id')::uuid else null end,
    nullif(p->>'area_group', ''), nullif(p->>'address', ''), nullif(p->>'notes', ''), nullif(p->>'payment', ''),
    v_items, round(v_subtotal, 2), coalesce(nullif(p->>'language', ''), 'en'), 'website',
    nullif(p->>'referrer', ''), nullif(p->>'device', ''), nullif(p->>'visitor_id', ''), v_hash
  )
  -- a retry of the same order (same id) changes nothing
  on conflict (id) do nothing;
  v_inserted := found;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'ref', p->>'ref');

exception
  when unique_violation then
    -- a different order already uses this reference
    return jsonb_build_object('ok', false, 'error', 'duplicate_ref');
  when others then
    raise log 'place_order failed: %', sqlerrm;
    return jsonb_build_object('ok', false, 'error', 'save_failed');
end;
$$;

-- Callable with the public key; nothing else about it is exposed.
revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;
