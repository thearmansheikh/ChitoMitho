/**
 * Nepal phone numbers as the server accepts them: +977 followed by 10 digits for a mobile
 * (97/98 + 8 digits), or +977 followed by the area code and local number for a landline.
 *
 * Kept apart from lib/details.ts on purpose: the order form only ever asks the sender for a mobile
 * (the rider calls it), while an order saved on the server can carry either.
 */

export type NepalPhone =
  | { ok: true; e164: string; isMobile: boolean }
  | { ok: false; reason: "empty" | "invalid" };

const MOBILE = /^9[78]\d{8}$/;        // 9812345678
const LANDLINE = /^0\d{8,9}$/;        // 0 + 2-digit area code (025 Dharan, 021 Biratnagar) + 6-7 digits

export function normalizeNepalPhone(input: string): NepalPhone {
  if (typeof input !== "string") return { ok: false, reason: "invalid" };
  // Spaces, dashes, brackets and dots are how people write numbers; drop them.
  let d = input.replace(/[^\d+]/g, "");
  if (!d) return { ok: false, reason: "empty" };

  if (d.startsWith("+")) {
    if (!d.startsWith("+977")) return { ok: false, reason: "invalid" };
    d = d.slice(4);
  } else if (d.startsWith("00977")) {
    d = d.slice(5);
  } else if (d.startsWith("977") && d.length >= 12) {
    d = d.slice(3);
  }

  if (MOBILE.test(d)) return { ok: true, e164: "+977" + d, isMobile: true };
  if (LANDLINE.test(d)) return { ok: true, e164: "+977" + d.slice(1), isMobile: false };
  return { ok: false, reason: "invalid" };
}
