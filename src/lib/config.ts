// Defaults used until settings come from Supabase (Prompt 2/3).
/**
 * The shop's name in Nepali — the one place it is set. messages/ne.json spells it "चित्तो मिठो";
 * every Nepali message is shown with this spelling instead, so the whole site changes with one edit here.
 */
export const BRAND_NE = "छिटो मिठो";

/** The spelling used inside messages/ne.json, which the constant above replaces. */
export const BRAND_NE_IN_MESSAGES = "चित्तो मिठो";

export const SITE = {
  openTime: "10:00",
  closeTime: "22:00",
  whatsappNumber: "9805338257",
  phones: ["9705468562", "9805338257"],
  tiktok: "chitomithooo",
  instagram: "chito_mithooo",
};

/* ---------------------------------------------------------------------------
 * Things the team edits by hand. Change the text here, push, and it is live.
 * ------------------------------------------------------------------------- */

/** The strip at the very top of the home page. Set enabled: false to hide it. */
export const BANNER: { enabled: boolean; text: string; textNe: string } = {
  enabled: true,
  text: "We're back! 🎉 Order anything, from anywhere — we deliver in Dharan, Itahari and Biratnagar.",
  textNe: "हामी फेरि आएका छौं! 🎉 जहाँबाट पनि, जे पनि अर्डर गर्नुहोस् — धरान, इटहरी र विराटनगरमा डेलिभरी।",
};

/** How long the banner stays dismissed, in days. */
export const BANNER_DISMISS_DAYS = 7;

/**
 * Customer reviews. Leave the list empty and the section does not appear — nothing is invented.
 * Add real ones only, with the customer's permission:
 *   { name: "Sita, Bhanu Chowk", text: "Food was hot and the rider called when he arrived." }
 */
export const TESTIMONIALS: { name: string; text: string }[] = [];

/**
 * Orders delivered, shown next to the reviews. Null hides it. Put a real number here when you have one;
 * a made-up number is the quickest way to lose a customer's trust.
 */
export const ORDERS_DELIVERED: number | null = null;
