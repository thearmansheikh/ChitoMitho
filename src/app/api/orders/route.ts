import { NextResponse, after } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { orderSchema, priceAndSnapshot, subtotalOf, type MenuPriceRow } from "@/lib/orderValidation";
import { normalizeNepalPhone } from "@/lib/phone";
import { notifyNewOrder } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Bodies above this are refused before parsing. A basket of 50 items is nowhere near it. */
const MAX_BODY = 20_000;
/** Orders from one address in the window; more than this looks like a script, not a family. */
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 10 * 60_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The server's own client for this one job. The service role key bypasses RLS so the public
 * never gets insert rights on the orders table; it is never read outside this route.
 */
function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Vercel passes the caller's address in x-forwarded-for; the first entry is the client. */
function clientIp(req: Request): string {
  const fwd = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
  return fwd || (req.headers.get("x-real-ip") ?? "").trim();
}

/** Only a hash is kept, so the rate limit never stores anyone's address. */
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

  const sb = serviceClient();
  if (!sb) {
    console.error("orders: SUPABASE_SERVICE_ROLE_KEY is not set — cannot save orders");
    return fail(503, "unavailable");
  }

  const ip = clientIp(req);
  const ipHash = ip ? await hashIp(ip) : null;
  if (ipHash) {
    const since = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
    const { count, error } = await sb.from("orders").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if (error) console.error("orders: rate limit check failed:", error.message);
    else if ((count ?? 0) >= RATE_LIMIT) return fail(429, "rate_limited");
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
    source: "website" as const,
    referrer: input.referrer || null,
    device: input.device ?? null,
    visitor_id: input.visitor_id ?? null,
    ip_hash: ipHash,
  };

  // Upsert on the browser-made id: a retry after a timeout finds its own row and changes nothing.
  // Asking for the saved row back says whether this really was the insert (a retry returns nothing),
  // so the partners are alerted once per order, not once per attempt.
  const { data: saved, error } = await sb.from("orders").upsert(row, { onConflict: "id", ignoreDuplicates: true }).select("id");
  if (error) {
    console.error("orders: insert failed:", error.code, error.message);
    return fail(500, "save_failed");
  }

  // Alerts go out after the answer has been sent, so the customer never waits on Telegram.
  // notifyNewOrder never throws: a broken messenger cannot touch the order.
  if (Array.isArray(saved) && saved.length > 0) {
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
