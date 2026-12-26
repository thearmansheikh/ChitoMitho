export type PlaceType = "food" | "grocery" | "liquor" | "gifts";
export type AreaGroup = "dharan" | "itahari" | "biratnagar" | "nearby";
export type Service = "food" | "grocery" | "liquor" | "gifts" | "parcel" | "anything";

export interface Place {
  id: string;
  name: string;
  name_ne: string | null;
  slug: string;
  type: PlaceType;
  logo_url: string | null;
  description: string | null;
  address: string | null;
  /** A Google Maps (or similar) web link to the place. */
  maps_url: string | null;
  cover_url: string | null;
  /** Own opening hours, "HH:MM:SS". Both null means "same as the shop". */
  opens_at: string | null;
  closes_at: string | null;
  is_active: boolean;
  sort_order: number;
  /** How many menu items this place has. Filled in by the data layer. */
  item_count?: number;
}
export interface Category {
  id: string;
  place_id: string;
  name: string;
  name_ne: string | null;
  sort_order: number;
}
export interface ItemChoice {
  name: string;
  name_ne?: string | null;
  /** Added to the item price (can be 0 or negative). */
  price: number;
}
export interface ItemOptionGroup {
  name: string;
  name_ne?: string | null;
  required: boolean;
  /** True: tick any number of choices. False: pick one. */
  multi: boolean;
  choices: ItemChoice[];
}
export interface Item {
  id: string;
  place_id: string;
  category_id: string | null;
  name: string;
  name_ne: string | null;
  description: string | null;
  /** Size or pack, shown beside the name and apart from the price ("5 kg", "650 ml"). */
  unit?: string | null;
  price_npr: number;
  image_url: string | null;
  is_available: boolean;
  /** Shown in "Today's picks" on the home page. */
  is_featured: boolean;
  /** Size, extras and so on. Read it with cleanOptions(). */
  options?: unknown;
  sort_order: number;
}
export interface Area {
  id: string;
  name: string;
  name_ne: string | null;
  area_group: AreaGroup;
  is_active: boolean;
  sort_order: number;
  /** A fixed delivery charge for this area (for example inside BPKIHS). Null: depends on distance and order. */
  delivery_charge_npr?: number | null;
  /** A short note shown next to the charge, English and Nepali ("usually Rs. 600, confirmed on WhatsApp"). */
  charge_note?: string | null;
  charge_note_ne?: string | null;
}

/** One grocery product (migration 0030): photo, unit, price and category. */
export interface GroceryProduct {
  id: string;
  name: string;
  name_ne: string | null;
  category: string | null;
  category_ne: string | null;
  /** kg, packet, litre, dozen... */
  unit: string | null;
  price_npr: number;
  description: string | null;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
}
export interface Settings {
  id: 1;
  whatsapp_number: string;
  phone_numbers: string[];
  open_time: string;
  close_time: string;
  timezone: string;
  orders_paused: boolean;
  pause_message: string | null;
  /** Tomorrow's opening and closing time (set when weekday hours are used), so "opens tomorrow at ..." is right. */
  tomorrow_open_time?: string;
  tomorrow_close_time?: string;
  /** Liquor is sold only when this is true. Off by default. */
  liquor_enabled?: boolean;
  /** The "Send love home" gifts-from-abroad page is shown only when this is true. Off by default. */
  send_gifts_enabled?: boolean;
  /** What to do with a place that has no menu yet. */
  places_without_menu?: "badge" | "hide";
  /** The delivery charge starts from this amount. Null: no amount is mentioned. */
  delivery_from_npr?: number | null;
  /** Hours for each day of the week (see lib/hours.ts). Null or missing: same hours every day. */
  weekday_hours?: unknown;
  /** Set only while a holiday closure is on: the Nepali version of pause_message. */
  pause_message_ne?: string | null;
  announcement: string | null;
  liquor_age_text: string | null;
}
export interface Closure {
  id: string;
  starts_on: string;
  ends_on: string;
  reason: string;
  message: string | null;
  message_ne: string | null;
  created_at: string;
}
export interface Tole {
  id: string;
  name: string;
  name_ne: string | null;
  /** The area (for example a ward) this tole sits in, or null to suggest it everywhere. */
  area_id: string | null;
  is_active: boolean;
}
export interface Offer {
  id: string;
  title: string;
  title_ne: string | null;
  body: string | null;
  body_ne: string | null;
  code: string | null;
  min_order_npr: number | null;
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface OrderClick {
  id: string;
  service: Service;
  place_id: string | null;
  items_total_npr: number | null;
  area_id: string | null;
  created_at: string;
}

export type OrderType = "food" | "grocery" | "liquor" | "gifts" | "parcel" | "anything";
export type OrderStatus = "new" | "confirmed" | "out_for_delivery" | "delivered" | "cancelled";

/** One line of a saved order, exactly as the customer ordered it (prices checked on the server where possible). */
export interface OrderItem {
  id: string;
  name: string;
  name_ne?: string;
  qty: number;
  unit_price: number;
  shop?: string;
  options?: string[];
  note?: string;
  /** True when unit_price was checked against the live menu when the order was saved. */
  price_checked?: boolean;
}

/** One row of public.orders — see supabase/migrations/0020_orders.sql. */
export interface Order {
  id: string;
  ref: string;
  created_at: string;
  order_type: OrderType;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  area: string;
  area_id: string | null;
  area_group: string | null;
  address: string | null;
  notes: string | null;
  payment: "cod" | "qr" | null;
  items: OrderItem[];
  items_subtotal: number;
  delivery_charge: number | null;
  language: string;
  source: "website" | "manual";
  referrer: string | null;
  device: string | null;
  visitor_id: string | null;
  internal_note: string | null;
  updated_at: string;
}

/** A visit event — see supabase/migrations/0021_site_events.sql. */
export interface SiteEvent {
  id: number;
  created_at: string;
  visitor_id: string;
  session_id: string | null;
  event: string;
  path: string | null;
  language: string | null;
  device: string | null;
  referrer: string | null;
  utm_source: string | null;
  props: Record<string, unknown> | null;
}
