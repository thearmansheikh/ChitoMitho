import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** A track call is a few hundred bytes; anything bigger is not the website. */
const MAX_BODY = 4_000;
/** Events from one address in the window. A busy visitor still sends far fewer. */
const RATE_LIMIT = 300;
const RATE_WINDOW_MS = 5 * 60_000;

export const EVENT_NAMES = [
  "page_view", "category_opened", "item_added_to_basket", "basket_opened",
  "order_started", "order_submitted", "whatsapp_icon_clicked", "language_changed",
] as const;

/** Crawlers, link previews and headless browsers are not visitors. */
const BOT_RE = /bot|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|embedly|headless|monitor|curl|wget|python-requests/i;

const schema = z.object({
  visitor_id: z.string().trim().min(8).max(64),
  session_id: z.string().trim().min(8).max(64).nullish(),
  event: z.enum(EVENT_NAMES),
  path: z.string().trim().max(200).nullish(),
  language: z.enum(["en", "ne"]).nullish(),
  device: z.enum(["mobile", "desktop"]).nullish(),
  referrer: z.string().trim().max(300).nullish(),
  utm_source: z.string().trim().max(60).nullish(),
  props: z.record(z.string(), z.union([z.string().max(120), z.number(), z.boolean()])).nullish(),
});

function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function clientIp(req: Request): string {
  const fwd = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
  return fwd || (req.headers.get("x-real-ip") ?? "").trim();
}

async function hashIp(ip: string): Promise<string | null> {
  try {
    const data = new TextEncoder().encode("chitto-mitho:" + ip);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
  } catch {
    return null;
  }
}

const quiet = (status = 204) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/track — one anonymous visit event, sent with sendBeacon. Counts visits and the
 * steps that lead to an order; holds nothing that names a person. 204 on success (or when the
 * event is ignored on purpose), 400 on a malformed body, 429 too many.
 */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT_RE.test(ua)) return quiet();

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return quiet(400);

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return quiet(400);
    raw = JSON.parse(text);
  } catch {
    return quiet(400);
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) return quiet(400);
  const e = parsed.data;

  // Nothing inside the admin area is counted.
  if (e.path?.startsWith("/admin")) return quiet();

  const sb = serviceClient();
  if (!sb) {
    console.error("track: SUPABASE_SERVICE_ROLE_KEY is not set — visits are not counted");
    return quiet(503);
  }

  const ip = clientIp(req);
  const ipHash = ip ? await hashIp(ip) : null;
  if (ipHash) {
    const since = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
    const { count, error } = await sb.from("site_events").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if (error) console.error("track: rate limit check failed:", error.message);
    else if ((count ?? 0) >= RATE_LIMIT) return quiet(429);
  }

  const { error } = await sb.from("site_events").insert({
    visitor_id: e.visitor_id,
    session_id: e.session_id ?? null,
    event: e.event,
    path: e.path ?? null,
    language: e.language ?? null,
    device: e.device ?? null,
    referrer: e.referrer || null,
    utm_source: e.utm_source ?? null,
    props: e.props ?? {},
    ip_hash: ipHash,
  });
  // Telemetry is never worth an error page: a failed insert is logged and the visitor is told nothing.
  if (error) console.error("track: insert failed:", error.code, error.message);
  return quiet();
}
