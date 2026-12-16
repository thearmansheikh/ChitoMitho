/**
 * Order references and ids.
 *
 * The customer's browser makes both before the order is sent: the id makes a retry safe (the server
 * upserts on it), the ref is what both people read out on the phone — CM + DDMM + 4 characters,
 * e.g. CM-2412-0731. The date is Nepal time, the same day the team sees on their phone.
 */
import { NPT_OFFSET_MINUTES } from "./format";

/** The 4-character tail: no I, L, O, 0 or 1, so it can be read aloud down the phone without confusion. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const ORDER_REF_RE = /^CM-\d{4}-[A-Z0-9]{4}$/;

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
  return b;
}

/** DDMM in Nepal time: 16 December becomes "1612". */
export function orderDatePart(now: Date = new Date()): string {
  const npt = new Date(now.getTime() + NPT_OFFSET_MINUTES * 60_000);
  const dd = String(npt.getUTCDate()).padStart(2, "0");
  const mm = String(npt.getUTCMonth() + 1).padStart(2, "0");
  return dd + mm;
}

export function newOrderRef(now: Date = new Date()): string {
  const bytes = randomBytes(4);
  let tail = "";
  for (let i = 0; i < 4; i++) tail += ALPHABET[bytes[i] % ALPHABET.length];
  return `CM-${orderDatePart(now)}-${tail}`;
}

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** A uuid v4 that also works on older iPhones, where crypto.randomUUID does not exist yet. */
export function newOrderId(): string {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isOrderId(s: string): boolean {
  return UUID_V4_RE.test(s);
}
