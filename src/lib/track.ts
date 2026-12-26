/**
 * Anonymous visit tracking from the browser. One tiny event, sent with sendBeacon so it never
 * delays a tap and finishes even if the page is left. Nothing here names a person: the visitor id
 * is a random string kept in this browser, and the admin area is never counted.
 */
import { visitorId } from "./visitor";
import { isTouchDevice } from "./openWhatsApp";

export type TrackEvent =
  | "page_view" | "category_opened" | "item_added_to_basket" | "basket_opened"
  | "order_started" | "order_submitted" | "whatsapp_icon_clicked" | "language_changed"
  /** A search that found nothing: only the words typed are kept, never anything that looks like a phone number. */
  | "search_no_results";

const SESSION_KEY = "cm-session-v1";

/** A new session per browser tab (sessionStorage clears when the tab closes). */
function sessionId(): string | null {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID?.() ?? visitorId();
    if (id) sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return null;
  }
}

const LANDING_KEY = "cm-landing-v1";

/** Where this visit started: the referring page and any utm_source on the first URL. */
function landing(): { referrer: string | null; utmSource: string | null } {
  try {
    const saved = sessionStorage.getItem(LANDING_KEY);
    if (saved) return JSON.parse(saved) as { referrer: string | null; utmSource: string | null };
  } catch {
    /* fall through and record it now */
  }
  const v = { referrer: typeof document !== "undefined" && document.referrer ? document.referrer.slice(0, 300) : null, utmSource: null as string | null };
  try {
    v.utmSource = new URLSearchParams(window.location.search).get("utm_source")?.slice(0, 60) ?? null;
    sessionStorage.setItem(LANDING_KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: nothing to remember */
  }
  return v;
}

export function track(event: TrackEvent, props?: Record<string, string | number | boolean>): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  if (path.startsWith("/admin")) return;

  const visitor = visitorId();
  if (!visitor) return; // storage blocked: no id, no counting (and no way to join a visit to its order)

  const { referrer, utmSource } = landing();
  const lang = document.documentElement.lang;
  const payload = {
    visitor_id: visitor,
    session_id: sessionId(),
    event,
    path: path.slice(0, 200),
    language: lang === "ne" || lang === "en" ? lang : null,
    device: isTouchDevice() ? "mobile" : "desktop",
    referrer,
    utm_source: utmSource,
    ...(props ? { props } : {}),
  };

  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon && navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }))) return;
  } catch {
    /* fall through to fetch */
  }
  try {
    void fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {
    /* counting must never block anything a visitor does */
  }
}
