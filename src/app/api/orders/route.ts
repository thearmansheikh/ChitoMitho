import { NextResponse, after } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { orderSchema, priceAndSnapshot, subtotalOf, type MenuPriceRow } from "@/lib/orderValidation";
import { normalizeIntlPhone, normalizeNepalPhone } from "@/lib/phone";
import { notifyNewOrder } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Bodies above this are refused before parsing. A basket of 50 items is nowhere near it. */
const MAX_BODY = 20_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The public Supabase key the site already ships with, used server-side. Writing an order goes
 * through the place_order database function (supabase/migrations/0022_public_write_functions.sql),
 * which checks every field, rate-limits by a hash of the caller's IP and writes the row — the
 * public cannot insert into the orders table directly (RLS refuses it), and no service key is kept.
 */
function publicClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Vercel passes the caller's address in x-forwarded-for; the first entry is the client. */
function clientIp(req: Request): string {
  const fwd = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
  return fwd || (req.headers.get("x-real-ip") ?? "").trim();
}

/** Only a hash is kept (the same one the database function expects), so no address is stored. */
async function hashIp(ip: string): Promise<string | null> {
  try {
    const data = new TextEncoder().encode("chitto-mitho:" + ip);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
  } catch {
    return null;
  }
}

const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/orders — saves one order. The browser calls this and opens WhatsApp in the same tap,
 * so it never waits for the answer; a retry (same id) lands on the same row.
 * 200 { ok: true, ref }.
 */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return fail(413, "too_large");

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return fail(413, "too_large");
    raw = JSON.parse(text);
  } catch {
    return fail(400, "bad_request");
  }

  const parsed = orderSchema.safeParse(raw);
  if (!parsed.success) return fail(400, "invalid");
  const input = parsed.data;

  const phone = normalizeNepalPhone(input.customer_phone);
  if (!phone.ok) return fail(400, "invalid_phone");

  // Sender (abroad) and recipient (in Nepal), gift orders only. Same rules as the database function.
  const isGift = input.order_type === "gifts" && !!(input.sender_name || input.recipient_name);
  let senderPhone: string | null = null;
  let recipientPhone: string | null = null;
  if (isGift) {
    if (input.sender_phone) {
      const sp = normalizeIntlPhone(input.sender_phone);
      if (!sp.ok) return fail(400, "invalid_phone");
      senderPhone = sp.e164;
    }
    if (input.recipient_phone) {
      const rp = normalizeNepalPhone(input.recipient_phone);
      if (!rp.ok) return fail(400, "invalid_phone");
      recipientPhone = rp.e164;
    }
  }

  const sb = publicClient();
  if (!sb) {
    console.error("orders: Supabase is not configured — cannot save orders");
    return fail(503, "unavailable");
  }

  // Cross-check prices against the live menu. Only real item ids are looked up (a basket may hold
  // lines from an older menu, whose ids are kept as the customer saw them).
  const ids = [...new Set(input.items.map((i) => i.id).filter((id) => UUID.test(id)))];
  let menu: MenuPriceRow[] = [];
  if (ids.length > 0) {
    const { data, error } = await sb.from("items").select("id, price_npr, options").in("id", ids);
    if (error) console.error("orders: menu price lookup failed:", error.message);
    menu = (data as MenuPriceRow[] | null) ?? [];
  }
  const items = priceAndSnapshot(input.items, menu);

  // An area id that no longer exists would fail the foreign key; the written area label is kept either way.
  let areaId: string | null = input.area_id && UUID.test(input.area_id) ? input.area_id : null;
  if (areaId) {
    const { data: area } = await sb.from("areas").select("id").eq("id", areaId).maybeSingle();
    if (!area) areaId = null;
  }

  const ip = clientIp(req);
  const ipHash = ip ? await hashIp(ip) : null;

  const row = {
    id: input.id,
    ref: input.ref,
    order_type: input.order_type,
    customer_name: input.customer_name,
    customer_phone: phone.e164,
    area: input.area,
    area_id: areaId,
    area_group: input.area_group ?? null,
    address: input.address || null,
    notes: input.notes || null,
    payment: input.payment ?? null,
    items,
    items_subtotal: subtotalOf(items),
    language: input.language,
    source: "website",
    referrer: input.referrer || null,
    device: input.device ?? null,
    visitor_id: input.visitor_id ?? null,
    ip_hash: ipHash,
    ...(isGift
      ? {
          sender_name: input.sender_name ?? null,
          sender_phone: senderPhone,
          sender_country: input.sender_country ?? null,
          recipient_name: input.recipient_name ?? null,
          recipient_phone: recipientPhone,
          keep_surprise: input.keep_surprise ?? null,
          want_photo: input.want_photo ?? null,
        }
      : {}),
  };

  // The function upserts on the browser-made id: a retry after a timeout finds its own row and
  // changes nothing, and it says whether this call really was the insert, so the partners are
  // alerted once per order, not once per attempt.
  const { data, error } = await sb.rpc("place_order", { p: row });
  if (error) {
    console.error("orders: place_order failed:", error.code, error.message);
    return fail(500, "save_failed");
  }
  const result = (data ?? {}) as { ok?: boolean; inserted?: boolean; error?: string };
  if (!result.ok) {
    const why = result.error ?? "save_failed";
    if (why === "rate_limited") return fail(429, "rate_limited");
    if (why === "duplicate_ref") return fail(409, "duplicate_ref");
    if (why === "invalid") return fail(400, "invalid");
    console.error("orders: place_order answered", why);
    return fail(500, "save_failed");
  }

  // Alerts go out after the answer has been sent, so the customer never waits on Telegram.
  // notifyNewOrder never throws: a broken messenger cannot touch the order.
  if (result.inserted) {
    after(() =>
      notifyNewOrder({
        id: row.id, ref: row.ref, order_type: row.order_type, customer_name: row.customer_name,
        customer_phone: row.customer_phone, area: row.area, address: row.address, notes: row.notes,
        items, items_subtotal: row.items_subtotal,
      }),
    );
  }

  return NextResponse.json({ ok: true, ref: input.ref }, { headers: { "Cache-Control": "no-store" } });
}
