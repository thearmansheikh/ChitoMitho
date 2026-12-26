/**
 * Sending a finished order to POST /api/orders.
 *
 * The one rule: an order must never be lost to a slow or broken connection, and WhatsApp must
 * still open if the save fails. So nothing here is awaited — the call starts inside the customer's
 * tap, next to WhatsApp opening. If it fails or has not answered in 3 seconds, the same order is
 * sent once more with sendBeacon, which the browser finishes even if the page is left. Because the
 * browser made the order id, the second copy lands on the same row.
 */
import { newOrderId, newOrderRef } from "./orderRef";
import { isTouchDevice } from "./openWhatsApp";
import type { OrderType } from "./orderValidation";

export interface SaveOrderItem {
  id: string;
  name: string;
  name_ne?: string;
  qty: number;
  unit_price: number;
  shop?: string;
  options?: string[];
  note?: string;
}

export interface SaveOrder {
  id: string;
  ref: string;
  order_type: OrderType;
  customer_name: string;
  customer_phone: string;
  area: string;
  area_id: string | null;
  area_group: string | null;
  address: string;
  notes: string;
  payment: "cod" | "qr";
  items: SaveOrderItem[];
  language: "en" | "ne";
  visitor_id: string | null;
  referrer: string | null;
  device: "mobile" | "desktop";
  /** Honeypot. A person never fills this in; the server refuses the order if it is filled. */
  website: string;
  /** Gift sent from abroad only: sender and recipient are kept on gift orders. */
  sender_name?: string;
  sender_phone?: string;
  sender_country?: string;
  recipient_name?: string;
  recipient_phone?: string;
  keep_surprise?: boolean;
  want_photo?: boolean;
}

const ENDPOINT = "/api/orders";
/** How long the first attempt gets before the backup copy is queued. */
const PATIENCE_MS = 3000;

/** One id and ref per order attempt: double-tapping the send button lands on the same row. */
export function newPendingOrder(): { id: string; ref: string } {
  return { id: newOrderId(), ref: newOrderRef() };
}

export function deviceKind(): "mobile" | "desktop" {
  return isTouchDevice() ? "mobile" : "desktop";
}

export function saveOrder(payload: SaveOrder): void {
  const body = JSON.stringify(payload);

  const backup = () => {
    try {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }))) return;
      }
    } catch {
      /* fall through to fetch */
    }
    try {
      void fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    } catch {
      /* the order still opens in WhatsApp */
    }
  };

  let settled = false;
  const timer = setTimeout(() => {
    if (settled) return;
    settled = true;
    backup();
  }, PATIENCE_MS);

  try {
    void fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true })
      .then((res) => {
        const finished = settled;
        settled = true;
        clearTimeout(timer);
        // 400 and 429 are real answers: the order was refused as it stands and sending it again is pointless.
        if (finished || (!res.ok && res.status !== 400 && res.status !== 429)) backup();
      })
      .catch(() => {
        const finished = settled;
        settled = true;
        clearTimeout(timer);
        if (!finished) backup();
      });
  } catch {
    settled = true;
    clearTimeout(timer);
    backup();
  }
}
