-- Searches that found nothing: the team learns what customers looked for and could not find.
-- Stored as an anonymous visit event ("search_no_results") with only the words typed in props.q.
-- Anything that looks like a phone number or an email is refused here and again in the route.

-- 1. Allow the new event on the table.
alter table public.site_events drop constraint if exists site_events_event_check;
alter table public.site_events
  add constraint site_events_event_check check (event in (
    'page_view', 'category_opened', 'item_added_to_basket', 'basket_opened',
    'order_started', 'order_submitted', 'whatsapp_icon_clicked', 'language_changed',
    'search_no_results'
  ));

-- 2. The writing function, same as 0022 with the new event and its guard.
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
                                        'order_started', 'order_submitted', 'whatsapp_icon_clicked', 'language_changed',
                                        'search_no_results') then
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

  -- A failed search keeps only the words typed. A phone number or an email typed by mistake is never stored.
  if p->>'event' = 'search_no_results' then
    if coalesce(v_props->>'q', '') = '' or char_length(v_props->>'q') > 60 then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    if (v_props->>'q') ~ '[0-9]{7,}|@' then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    v_props := jsonb_build_object('q', v_props->>'q');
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
revoke all on function public.track_event(jsonb) from public;
grant execute on function public.track_event(jsonb) to anon, authenticated;
