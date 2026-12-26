/**
 * Menu search: one place where a typed word is matched against everything we sell.
 *
 * The rules, in one paragraph: capitals, punctuation and extra spaces do not matter; simple plurals
 * count as the same word ("momo" = "momos"); the words can come in any order; a word in the synonym
 * list below finds the others that mean the same thing; and a word of five letters or more is still
 * found with one letter typed wrong ("burgur" finds burger). Exact names come first, then names that
 * start with what was typed, then names with the words in them, then matches in a description,
 * category or shop name, and last anything that merely contains the letters ("cake" finds Pancake
 * last, after every real cake).
 *
 * No imports: the same file is compiled on its own by tests/unit/search.cjs.
 */

/** Words that mean the same thing. Add a line here and the search picks it up — no other change needed. */
export const SYNONYM_GROUPS: string[][] = [
  ["momo", "mo:mo", "mo mo", "mo", "मोमो", "म:म"],
  ["cake", "केक"],
  ["burger", "बर्गर"],
  ["chowmein", "chow mein", "noodles", "chaumin", "चाउमिन"],
  ["biryani", "biriyani", "बिर्यानी"],
  ["chilli", "chilly", "chili"],
  ["pakoda", "pakauda", "pakora", "पकौडा"],
  ["aloo", "alu", "aaloo", "आलु"],
  ["coffee", "कफी"],
  ["pizza", "पिज्जा"],
  ["cold drink", "coke", "pepsi", "sprite", "fanta", "soft drink"],
];

/** Anything that is not a letter or a digit becomes a space. Devanagari letters are kept as they are. */
const PUNCT = /[.,!?;:'"“”‘’()[\]{}<>_\-/\\|+*&@#%^~`=]/g;

/** Lower-case, punctuation to spaces, one space between words. */
export function normalise(s: string): string {
  return String(s ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(PUNCT, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A simple plural counts as its singular: momos -> momo, cakes -> cake, fries -> fry. */
export function stem(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith("ies") && word.length > 4) return word.slice(0, -3) + "y";
  if (word.endsWith("s") && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

/** True when a and b differ by at most one added, missing or changed letter. */
export function withinOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++diff > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
}

/** Every word in a synonym group, keyed by each word in it. Phrases stay whole ("mo mo", "म म"). */
const SYNONYMS: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const group of SYNONYM_GROUPS) {
    const phrases = group.map(normalise).filter(Boolean);
    for (const p of phrases) {
      const key = p.split(" ").map(stem).join(" ");
      const list = map.get(key) ?? [];
      for (const other of phrases) if (!list.includes(other)) list.push(other);
      map.set(key, list);
    }
  }
  return map;
})();

/** The fields a customer can type to find an item. */
export interface SearchFields {
  name: string;
  nameNe?: string | null;
  description?: string | null;
  category?: string | null;
  categoryNe?: string | null;
  place?: string | null;
  placeNe?: string | null;
}

export interface Prepared<T> {
  item: T;
  /** Normalised names (English and Nepali) for the exact / starts-with ranks. */
  names: string[];
  nameTokens: Set<string>;
  nameHay: string;
  tokens: Set<string>;
  hay: string;
}

const tokensOf = (text: string) => new Set(text.split(" ").filter(Boolean).map(stem));

/** Work out each item's searchable text once, so every keystroke only compares words. */
export function prepareSearch<T>(items: T[], fields: (item: T) => SearchFields): Prepared<T>[] {
  return items.map((item) => {
    const f = fields(item);
    const names = [f.name, f.nameNe].filter(Boolean).map((n) => normalise(n as string)).filter(Boolean);
    const all = [f.name, f.nameNe, f.description, f.category, f.categoryNe, f.place, f.placeNe]
      .filter(Boolean)
      .map((v) => normalise(v as string))
      .join(" ");
    return {
      item,
      names,
      nameTokens: tokensOf(names.join(" ")),
      nameHay: " " + names.join(" ") + " ",
      tokens: tokensOf(all),
      hay: " " + all + " ",
    };
  });
}

/** Does one spelling of a query word (a word or a phrase) appear in the given text? */
function variantHits(tokens: Set<string>, hay: string, variant: string): boolean {
  const parts = variant.split(" ").filter(Boolean);
  if (parts.length === 0) return false;
  if (parts.length > 1) return hay.includes(" " + parts.join(" ") + " ");
  const v = parts[0];
  for (const d of tokens) {
    if (d === v) return true;
    if (v.length >= 3 && d.startsWith(v)) return true;
    if (v.length >= 5 && withinOne(d, v)) return true;
  }
  return false;
}

/** Does a query word (or anything in its synonym group) appear in this text? */
function wordHits(tokens: Set<string>, hay: string, word: string): boolean {
  const variants = SYNONYMS.get(word) ?? [];
  if (variantHits(tokens, hay, word)) return true;
  for (const v of variants) if (variantHits(tokens, hay, v)) return true;
  return false;
}

/**
 * How well an item answers a query: 0 exact name, 1 name starts with it, 2 every word is in the
 * name, 3 matched in a description, category or shop name, 4 only the letters match (a part of a
 * word). null when it does not match at all.
 */
export function scorePrepared<T>(doc: Prepared<T>, query: string): number | null {
  const q = normalise(query);
  if (!q) return null;
  const words = q.split(" ").map(stem);

  let allWordsFound = true;
  for (const w of words) {
    if (!wordHits(doc.tokens, doc.hay, w)) {
      allWordsFound = false;
      break;
    }
  }
  if (!allWordsFound) {
    // Something like "choc" for "chocolate", or "cake" inside "Pancake": the letters are there.
    return q.length >= 3 && doc.hay.includes(q) ? 4 : null;
  }

  for (const name of doc.names) if (name === q) return 0;
  for (const name of doc.names) if (name.startsWith(q)) return 1;
  if (words.every((w) => wordHits(doc.nameTokens, doc.nameHay, w))) return 2;
  return 3;
}

/** Every match with its score (0 is best), best answer first; equal scores keep the order they came in. */
export function searchScored<T>(prepared: Prepared<T>[], query: string): { item: T; score: number }[] {
  if (!normalise(query)) return [];
  const hits: { score: number; at: number; item: T }[] = [];
  for (let at = 0; at < prepared.length; at++) {
    const score = scorePrepared(prepared[at], query);
    if (score !== null) hits.push({ score, at, item: prepared[at].item });
  }
  hits.sort((a, b) => a.score - b.score || a.at - b.at);
  return hits.map((h) => ({ item: h.item, score: h.score }));
}

/** Every matching item, best answer first. */
export function searchPrepared<T>(prepared: Prepared<T>[], query: string): T[] {
  return searchScored(prepared, query).map((h) => h.item);
}

/** True when the query finds anything at all — a home chip with nothing behind it is hidden. */
export function hasMatches<T>(prepared: Prepared<T>[], query: string): boolean {
  if (!normalise(query)) return false;
  return prepared.some((doc) => scorePrepared(doc, query) !== null);
}

/**
 * Looks like a phone number or an email rather than something to search for. A failed search is
 * kept to learn what to add, and a customer who types their number by mistake should not have it
 * written down — anything with 7 or more digits, or an @, is dropped.
 */
export function looksPersonal(text: string): boolean {
  const digits = (text.match(/\d/g) ?? []).length;
  return digits >= 7 || text.includes("@");
}
