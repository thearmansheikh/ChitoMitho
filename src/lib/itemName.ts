/** The name used in baskets and WhatsApp messages: the unit or size goes after the name ("Rice 5 kg"). */
export function withUnit(name: string, unit?: string | null): string {
  const u = (unit ?? "").trim();
  return u ? `${name} ${u}` : name;
}

/**
 * Short codes that stay in capitals when an ALL-CAPS menu name is shown in normal case ("BBQ Chicken").
 * Anything not listed is treated as an ordinary word.
 */
const KEEP_UPPER = new Set(["BBQ", "BBQS", "JR", "XL", "XXL", "OJ", "PB", "USB", "AC", "TV", "MC", "DJ", "IPL", "NPR", "MRP"]);

/**
 * A menu name as it should be read on the page: "VEG MOMO - STEAM" becomes "Veg Momo - Steam".
 * Only names written entirely in capitals are touched, so names the owner already typed in normal
 * case ("Combo 1", "Chicken Box Special", "Oreo/Kitkat/Chocolate/Caramel") are left exactly as they are,
 * and Nepali names have no capitals to change. The database keeps the original; this is for display only.
 */
export function displayName(name: string): string {
  if (!/[A-Z]/.test(name) || /[a-z]/.test(name)) return name;
  return name
    .split(/(\s+|\/|-|&|\(|\)|,|\+|\.)/)
    .map((part) => {
      if (part.length === 0 || !/[A-Z]/.test(part)) return part;
      const upper = part.toUpperCase();
      if (KEEP_UPPER.has(upper)) return upper;
      // A single letter ("W/" in "HOT LEMON W/ HONEY") stays as it is; "250ML" becomes "250ml".
      if (part.length === 1) return part;
      const lower = part.toLowerCase();
      return /^[a-z]/.test(lower) ? lower[0].toUpperCase() + lower.slice(1) : lower;
    })
    .join("");
}

/**
 * What a screen reader reads for an item's photo: the dish as the page names it, and the shop it comes
 * from when that is known ("Veg Momo — Saze Restro"). The dish name is already in the page's language.
 */
export function photoAlt(name: string, placeName?: string | null): string {
  const p = (placeName ?? "").trim();
  return p ? `${name} — ${p}` : name;
}
