-- Anonymous visit events: how many people came, and how many went on to order.
-- No personal data: a random visitor id the browser keeps, what happened, the page, the language,
-- the device and where they came from. Written only by the server route /api/track (service role).
-- There is deliberately no insert policy for the public; admins can read for the dashboard.

create table public.site_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id text not null,               -- random id in localStorage, not linked to a person
  session_id text,
  event text not null check (event in (
    'page_view', 'category_opened', 'item_added_to_basket', 'basket_opened',
    'order_started', 'order_submitted', 'whatsapp_icon_clicked', 'language_changed'
  )),
  path text,
  language text,                          -- 'en' | 'ne'
  device text,                            -- 'mobile' | 'desktop'
  referrer text,
  utm_source text,
  props jsonb not null default '{}',
  -- sha256 of the sender's IP, used only to rate-limit floods; the address itself is not stored
  ip_hash text
);

create index site_events_created_idx on public.site_events (created_at desc);
create index site_events_event_idx on public.site_events (event);
create index site_events_visitor_idx on public.site_events (visitor_id, created_at desc);
create index site_events_ip_rate_idx on public.site_events (ip_hash, created_at desc);

alter table public.site_events enable row level security;

create policy site_events_admin_select on public.site_events for select to authenticated using (is_admin());
-- No insert, update or delete policies: only the server route writes, through the service role key.
