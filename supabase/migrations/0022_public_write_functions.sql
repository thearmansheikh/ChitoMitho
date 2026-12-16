-- Two functions the server routes call with the public Supabase key, so no service-role secret has
-- to be stored anywhere. Both are security definer: the public still cannot read or write the
-- orders or site_events tables directly (RLS refuses that) — it can only call these, which check
-- every field, rate-limit by a hash of the caller's IP, and write exactly the columns they allow.
--
-- place_order:  what POST /api/orders sends after its own checks. Returns { ok, inserted, ref }.
-- track_event:  what POST /api/track sends. Returns { ok }.
-- The routes still do the browser-side rules (honeypot, price cross-check against the live menu).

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
     and p->>'area_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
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

create or replace function public.track_event(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_ip text;
  v_hash text;
  v_n int;
  v_path text;
  v_props jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  if coalesce(p->>'visitor_id', '') !~ '^[A-Za-z0-9_-]{8,64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if nullif(p->>'session_id', '') is not null and p->>'session_id' !~ '^[A-Za-z0-9_-]{8,64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if coalesce(p->>'event', '') not in ('page_view', 'category_opened', 'item_added_to_basket', 'basket_opened',
                                        'order_started', 'order_submitted', 'whatsapp_icon_clicked', 'language_changed') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  v_path := nullif(p->>'path', '');
  if v_path is not null and (char_length(v_path) > 200 or v_path like '/admin%') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if nullif(p->>'language', '') is not null and p->>'language' not in ('en', 'ne') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if nullif(p->>'device', '') is not null and p->>'device' not in ('mobile', 'desktop') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(coalesce(p->>'referrer', '')) > 300 or char_length(coalesce(p->>'utm_source', '')) > 60 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  v_props := case when jsonb_typeof(p->'props') = 'object' then p->'props' else '{}'::jsonb end;
  if pg_column_size(v_props) > 2000 then
    v_props := '{}'::jsonb;
  end if;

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
    select count(*) into v_n from public.site_events where ip_hash = v_hash and created_at > now() - interval '5 minutes';
    if v_n >= 300 then
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end if;

  insert into public.site_events (visitor_id, session_id, event, path, language, device, referrer, utm_source, props, ip_hash)
  values (
    p->>'visitor_id', nullif(p->>'session_id', ''), p->>'event', v_path,
    nullif(p->>'language', ''), nullif(p->>'device', ''), nullif(p->>'referrer', ''), nullif(p->>'utm_source', ''),
    v_props, v_hash
  );

  return jsonb_build_object('ok', true);

exception
  when others then
    raise log 'track_event failed: %', sqlerrm;
    return jsonb_build_object('ok', false, 'error', 'failed');
end;
$$;

-- Callable with the public key (the routes use it); nothing else about them is exposed.
revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;
revoke all on function public.track_event(jsonb) from public;
grant execute on function public.track_event(jsonb) to anon, authenticated;
