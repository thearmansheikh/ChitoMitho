/**
 * Helpers shared by the admin order screens: Nepal-time dates, status wording, totals, search
 * and the CSV export. No React, no network — so the same rules are easy to test.
 */
import { NPT_OFFSET_MINUTES } from "./format";
import type { Order, OrderStatus, OrderType } from "@/types/db";

const MIN = 60_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "New", confirmed: "Confirmed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled",
};
export const STATUS_CLASS: Record<OrderStatus, string> = {
  new: "bg-red-50 text-red-800 ring-red-200",
  confirmed: "bg-blue-50 text-blue-800 ring-blue-200",
  out_for_delivery: "bg-amber-50 text-amber-900 ring-amber-200",
  delivered: "bg-emerald-50 text-emerald-800 ring-emerald-100",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};
export const TYPE_LABEL: Record<OrderType, string> = {
  food: "Food", grocery: "Grocery", liquor: "Liquor", gifts: "Gift", parcel: "Parcel", anything: "Anything",
};

/** Start of today, this week (Monday) and this month in Nepal time, as UTC instants for comparing with created_at. */
export function boundaries(now: Date = new Date()) {
  const npt = new Date(now.getTime() + NPT_OFFSET_MINUTES * MIN);
  const y = npt.getUTCFullYear(), m = npt.getUTCMonth(), d = npt.getUTCDate();
  const toUtc = (ms: number) => new Date(ms - NPT_OFFSET_MINUTES * MIN);
  const dayStart = Date.UTC(y, m, d);
  const weekStart = dayStart - ((npt.getUTCDay() + 6) % 7) * 86_400_000;
  const monthStart = Date.UTC(y, m, 1);
  return { today: toUtc(dayStart), week: toUtc(weekStart), month: toUtc(monthStart) };
}

/** "16 Dec 2026" and "4:12 pm", in Nepal time. */
export function nptDateTime(iso: string): { date: string; time: string } {
  const d = new Date(new Date(iso).getTime() + NPT_OFFSET_MINUTES * MIN);
  const h24 = d.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    date: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
    time: `${h12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h24 < 12 ? "am" : "pm"}`,
  };
}

/** YYYY-MM-DD of an instant in Nepal time (for the day chart). */
export function nptDayKey(iso: string): string {
  const d = new Date(new Date(iso).getTime() + NPT_OFFSET_MINUTES * MIN);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Hour of the day (0–23) in Nepal time. */
export function nptHour(iso: string): number {
  return new Date(new Date(iso).getTime() + NPT_OFFSET_MINUTES * MIN).getUTCHours();
}

export function hourLabel(h: number): string {
  return h === 0 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`;
}

/** "just now", "12 min ago", "3 h ago", "2 d ago", then the date. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const sec = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} d ago`;
  return nptDateTime(iso).date;
}

export function orderTotal(o: Pick<Order, "items_subtotal" | "delivery_charge">): number {
  return Number(o.items_subtotal ?? 0) + Number(o.delivery_charge ?? 0);
}

export function itemCount(o: Pick<Order, "items">): number {
  return (o.items ?? []).reduce((n, i) => n + (Number(i.qty) || 0), 0);
}

/** "+9779812345678" reads better as "+977 9812345678"; anything else stays as it is. */
export function displayPhone(phone: string): string {
  return /^\+\d{1,3}\d{9,10}$/.test(phone) && phone.length === 14 ? `${phone.slice(0, 4)} ${phone.slice(4)}` : phone;
}

/** Opens the chat with a customer from the phone; the project's WhatsApp address, which keeps text intact. */
export function customerWhatsApp(phone: string): string {
  return `https://api.whatsapp.com/send?phone=${phone.replace(/\D/g, "")}`;
}

export function matchesSearch(o: Order, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\D/g, "");
  return (
    o.ref.toLowerCase().includes(q) ||
    o.customer_name.toLowerCase().includes(q) ||
    (digits.length >= 2 && o.customer_phone.replace(/\D/g, "").includes(digits))
  );
}

function csvCell(v: string | number | null | undefined): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+@-]/.test(s)) s = "'" + s; // a spreadsheet would otherwise run the cell as a formula
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** One row per order, for reconciling the month's money between the two partners. */
export function ordersCsv(orders: Order[]): string {
  const header = ["Ref", "Date (Nepal)", "Time", "Status", "Type", "Name", "Phone", "Area", "Address", "Items", "Items subtotal (NPR)", "Delivery charge (NPR)", "Total (NPR)", "Payment", "Notes", "Source", "Internal note"];
  const lines = [header.join(",")];
  [...orders].sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach((o) => {
    const { date, time } = nptDateTime(o.created_at);
    const items = (o.items ?? []).map((i) => `${i.qty}× ${i.name}${i.options?.length ? ` (${i.options.join(", ")})` : ""}`).join("; ");
    lines.push([
      o.ref, date, time, STATUS_LABEL[o.status] ?? o.status, TYPE_LABEL[o.order_type] ?? o.order_type, o.customer_name,
      o.customer_phone, o.area, o.address ?? "", items, o.items_subtotal, o.delivery_charge ?? "", orderTotal(o),
      o.payment ?? "", o.notes ?? "", o.source, o.internal_note ?? "",
    ].map(csvCell).join(","));
  });
  return lines.join("\r\n");
}
