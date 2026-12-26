/**
 * What POST /api/orders accepts and how it is checked. Kept out of the route so the same rules
 * can be unit-tested without a server.
 */
import { z } from "zod";
import type { ItemOptionGroup } from "@/types/db";

export const ORDER_TYPES = ["food", "grocery", "liquor", "gifts", "parcel", "anything"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = ["new", "confirmed", "out_for_delivery", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const orderItem = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  name_ne: z.string().trim().max(120).optional(),
  qty: z.number().int().min(1).max(50),
  unit_price: z.number().finite().min(0).max(1_000_000),
  shop: z.string().trim().max(120).optional(),
  /** The choices the customer made, by name ("Large", "Extra cheese"), for re-pricing on the server. */
  options: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  note: z.string().trim().max(200).optional(),
});

export const orderSchema = z.object({
  id: z.string().uuid(),
  ref: z.string().regex(/^CM-\d{4}-[A-Z0-9]{4}$/),
  order_type: z.enum(ORDER_TYPES),
  customer_name: z.string().trim().min(2).max(80),
  customer_phone: z.string().trim().min(7).max(30),
  area: z.string().trim().min(1).max(80),
  area_id: z.string().uuid().nullish(),
  area_group: z.string().trim().max(20).nullish(),
  address: z.string().trim().max(300).default(""),
  notes: z.string().trim().max(500).default(""),
  payment: z.enum(["cod", "qr"]).nullish(),
  items: z.array(orderItem).max(50).default([]),
  language: z.enum(["en", "ne"]).default("en"),
  /** A gift sent from abroad: who sent it and who receives it in Nepal (migration 0030). */
  sender_name: z.string().trim().max(80).nullish(),
  sender_phone: z.string().trim().max(30).nullish(),
  sender_country: z.string().trim().max(60).nullish(),
  recipient_name: z.string().trim().max(80).nullish(),
  recipient_phone: z.string().trim().max(30).nullish(),
  keep_surprise: z.boolean().nullish(),
  want_photo: z.boolean().nullish(),
  visitor_id: z.string().trim().max(64).nullish(),
  referrer: z.string().trim().max(300).nullish(),
  device: z.enum(["mobile", "desktop"]).nullish(),
  /** Honeypot: a field only a bot fills in. Must be empty. */
  website: z.string().max(0).optional(),
});

export type OrderInput = z.infer<typeof orderSchema>;
export type OrderItemInput = z.infer<typeof orderItem>;

/** The item snapshot as it is stored and shown to the team. */
export interface OrderItemSnapshot {
  id: string;
  name: string;
  name_ne?: string;
  qty: number;
  unit_price: number;
  shop?: string;
  options?: string[];
  note?: string;
  /** True when unit_price was checked against the live menu on the server. */
  price_checked: boolean;
}

/** Sum in paisa (integer) so 0.1 + 0.2 never becomes 0.30000000000000004, then back to rupees. */
export function subtotalOf(items: { qty: number; unit_price: number }[]): number {
  const paisa = items.reduce((n, i) => n + Math.round(i.qty * i.unit_price * 100), 0);
  return paisa / 100;
}

/** The menu row we need to re-price an item: its base price and its option groups. */
export interface MenuPriceRow {
  id: string;
  price_npr: number | string;
  options?: unknown;
}

/**
 * The price the team should be paid, from the live menu where it can be worked out.
 * Base price plus the price of each chosen option group choice. If the item is not in the menu,
 * or a choice does not match anything (an old basket, a free-text line), the customer's own
 * figure is kept and the item is flagged as not checked.
 */
export function serverUnitPrice(
  item: { unit_price: number; options?: string[] },
  menu: MenuPriceRow | undefined,
): { unit_price: number; price_checked: boolean } {
  const client = { unit_price: item.unit_price, price_checked: false };
  if (!menu) return client;
  const base = Number(menu.price_npr);
  if (!Number.isFinite(base) || base < 0) return client;

  const chosen = item.options ?? [];
  if (chosen.length === 0) return { unit_price: base, price_checked: true };

  const choices = flattenChoices(menu.options);
  let extra = 0;
  for (const name of chosen) {
    const hit = choices.find((c) => c.name === name || (c.name_ne && c.name_ne === name));
    if (!hit) return client; // a choice the menu does not know: do not guess a price
    extra += Number(hit.price) || 0;
  }
  const price = Math.max(0, Math.round((base + extra) * 100) / 100);
  return { unit_price: price, price_checked: true };
}

function flattenChoices(options: unknown): { name: string; name_ne?: string | null; price: number }[] {
  if (!Array.isArray(options)) return [];
  const out: { name: string; name_ne?: string | null; price: number }[] = [];
  for (const group of options as Partial<ItemOptionGroup>[]) {
    if (!group || !Array.isArray(group.choices)) continue;
    for (const c of group.choices) if (c && typeof c.name === "string") out.push({ name: c.name, name_ne: c.name_ne ?? null, price: Number(c.price) || 0 });
  }
  return out;
}

/** Apply the menu prices and take the snapshot that gets stored. */
export function priceAndSnapshot(items: OrderItemInput[], menu: MenuPriceRow[]): OrderItemSnapshot[] {
  const byId = new Map(menu.map((m) => [m.id, m]));
  return items.map((i) => {
    const { unit_price, price_checked } = serverUnitPrice(i, byId.get(i.id));
    return {
      id: i.id, name: i.name, ...(i.name_ne ? { name_ne: i.name_ne } : {}),
      qty: i.qty, unit_price: Math.round(unit_price * 100) / 100, ...(i.shop ? { shop: i.shop } : {}),
      ...(i.options?.length ? { options: i.options } : {}), ...(i.note ? { note: i.note } : {}),
      price_checked,
    };
  });
}
