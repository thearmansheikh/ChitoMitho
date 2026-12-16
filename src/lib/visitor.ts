/**
 * An anonymous visitor id, kept only in this phone's browser. It holds no personal data and is
 * shared with nobody: it is how the site counts a visit and links a visit to the order it led to.
 */
import { newOrderId } from "./orderRef";

const KEY = "cm-visitor-v1";

export function visitorId(): string | null {
  try {
    const existing = localStorage.getItem(KEY);
    if (existing) return existing;
    const id = newOrderId();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return null; // storage blocked: the visit is simply not counted
  }
}
