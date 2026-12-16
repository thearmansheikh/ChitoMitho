/**
 * Order alerts for the two partners: a Telegram message (and optionally an email) the moment an
 * order is saved. Nothing here is allowed to fail an order — every send is caught and only logged.
 * Secrets stay in server env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, RESEND_API_KEY, ALERT_EMAILS.
 */
import { SITE_URL } from "./site";
import { formatNPR } from "./format";

export interface AlertOrder {
  id: string;
  ref: string;
  order_type: string;
  customer_name: string;
  customer_phone: string;
  area: string;
  address?: string | null;
  notes?: string | null;
  items: { name: string; qty: number; unit_price?: number }[];
  items_subtotal: number;
}

const TYPE_LABEL: Record<string, string> = {
  food: "Food", grocery: "Grocery", liquor: "Liquor", gifts: "Gift", parcel: "Parcel", anything: "Anything",
};

/** The alert as plain text: the same wording on Telegram and in the email. */
export function alertText(o: AlertOrder, siteUrl: string = SITE_URL): string {
  const items = o.items.length > 0
    ? o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")
    : (o.notes ?? "").split("\n")[0] || "—";
  const lines = [
    `🛵 New order ${o.ref}`,
    `Area: ${o.area}  |  Type: ${TYPE_LABEL[o.order_type] ?? o.order_type}`,
    `Name: ${o.customer_name}  ${o.customer_phone}`,
    `Items: ${items}`,
  ];
  if (o.items.length > 0) lines.push(`Subtotal: ${formatNPR(o.items_subtotal)}`);
  if (o.address) lines.push(`Address: ${o.address}`);
  if (o.notes) lines.push(`Note: ${o.notes.replace(/\s+/g, " ").trim().slice(0, 240)}`);
  lines.push(`Open: ${siteUrl}/admin/orders/${o.id}`);
  return lines.join("\n");
}

async function sendTelegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("notify: telegram answered HTTP", res.status);
  } catch (e) {
    console.error("notify: telegram failed:", (e as Error).message);
  }
}

async function sendEmail(o: AlertOrder, text: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.ALERT_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!key || to.length === 0) return;
  const from = process.env.ALERT_FROM?.trim() || "Chitto Mitho Orders <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject: `New order ${o.ref} — ${o.area}`, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("notify: email answered HTTP", res.status);
  } catch (e) {
    console.error("notify: email failed:", (e as Error).message);
  }
}

/** Fire both alerts. Never throws: a missing or broken messenger leaves the order untouched. */
export async function notifyNewOrder(o: AlertOrder): Promise<void> {
  const text = alertText(o);
  await Promise.allSettled([sendTelegram(text), sendEmail(o, text)]);
}
