import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { looksPersonal } from "@/lib/search";

export const dynamic = "force-dynamic";

/** A track call is a few hundred bytes; anything bigger is not the website. */
const MAX_BODY = 4_000;

export const EVENT_NAMES = [
  "page_view", "category_opened", "item_added_to_basket", "basket_opened",
  "order_started", "order_submitted", "whatsapp_icon_clicked", "language_changed", "search_no_results",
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

/**
 * Public key, server-side: the row is written by the track_event database function
 * (supabase/migrations/0022_public_write_functions.sql), which validates and rate-limits.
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

  // A failed search keeps only the words typed, and nothing that looks like a phone number or an email.
  let props = e.props ?? {};
  if (e.event === "search_no_results") {
    const q = String(props.q ?? "").trim().slice(0, 60);
    if (!q || looksPersonal(q)) return quiet();
    props = { q };
  }

  const ip = clientIp(req);
  const ipHash = ip ? await hashIp(ip) : null;

  const sb = publicClient();
  if (!sb) {
    console.error("track: Supabase is not configured — visits are not counted");
    return quiet(503);
  }

  const { data, error } = await sb.rpc("track_event", {
    p: {
      visitor_id: e.visitor_id,
      session_id: e.session_id ?? null,
      event: e.event,
      path: e.path ?? null,
      language: e.language ?? null,
      device: e.device ?? null,
      referrer: e.referrer || null,
      utm_source: e.utm_source ?? null,
      props,
      ip_hash: ipHash,
    },
  });
  // Telemetry is never worth an error page: a failed write is logged and the visitor is told nothing.
  if (error) {
    console.error("track: track_event failed:", error.code, error.message);
    return quiet();
  }
  const why = (data as { ok?: boolean; error?: string } | null)?.error;
  if (why === "rate_limited") return quiet(429);
  return quiet();
}
