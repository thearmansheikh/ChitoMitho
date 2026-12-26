import type { MetadataRoute } from "next";
import { getMenu, getPlaces, getSettings } from "@/lib/data";
import { liquorEnabledOf } from "@/lib/liquor";
import { sendGiftsEnabledOf } from "@/lib/orderConfig";
import { hasMenu } from "@/lib/places";
import { DISHES, MIN_DISHES, getDishLists } from "@/lib/dishes";
import { pathIn } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import type { Item } from "@/types/db";

/**
 * The date each fixed page's copy (or the data it shows) last changed. Kept by hand next to the page list:
 * change a page's words, move its date. A date only ever goes forward.
 */
const PAGE_UPDATED: Record<string, string> = {
  "": "2026-12-01",
  "/food": "2026-12-26",
  "/groceries": "2026-12-26",
  "/gifts": "2026-12-26",
  "/parcel": "2026-12-26",
  "/anything": "2026-11-20",
  "/about": "2026-11-20",
  "/promise": "2026-11-20",
  "/partner": "2026-11-20",
  "/areas": "2026-12-26",
  "/help": "2026-12-26",
  "/privacy": "2026-12-16",
  "/terms": "2026-11-20",
  "/liquor": "2026-11-20",
  "/send-gifts-to-dharan": "2026-12-26",
  "/areas/dharan": "2026-12-26",
  "/areas/itahari": "2026-12-26",
  "/areas/biratnagar": "2026-12-26",
};

const day = (iso: string | null | undefined): Date | null => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`) : null);
const later = (...dates: (Date | null)[]): Date => dates.filter((d): d is Date => !!d).sort((a, b) => +b - +a)[0] ?? new Date("2026-12-26T00:00:00Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ["", "/food", "/groceries", "/liquor", "/gifts", "/parcel", "/anything", "/about", "/promise", "/partner", "/areas", "/help", "/privacy", "/terms"];
  const places = await getPlaces();
  const settings = await getSettings();
  const liquorOn = liquorEnabledOf(settings);
  // The gifts-from-abroad page is listed only once its switch is on (off by default).
  const sendGiftsOn = sendGiftsEnabledOf(settings);
  const pages = sendGiftsOn ? [...fixed, "/send-gifts-to-dharan"] : fixed;

  const { items } = await getMenu(places.map((p) => p.id));
  const created = (i: Item) => day((i as Item & { created_at?: string }).created_at);
  const newestFor = (placeId: string) => later(...items.filter((i) => i.place_id === placeId).map(created));
  const placeDate = new Map(places.map((p) => [p.id, newestFor(p.id)]));
  const dishes = await getDishLists();

  /** One address in both languages, each entry naming the other as its alternate. */
  const both = (p: string, changeFrequency: "weekly" | "daily" | "monthly", priority: number, lastModified: Date): MetadataRoute.Sitemap => {
    const languages = { en: `${SITE_URL}${pathIn("en", p)}`, ne: `${SITE_URL}${pathIn("ne", p)}` };
    return [
      { url: languages.en, lastModified, changeFrequency, priority, alternates: { languages } },
      { url: languages.ne, lastModified, changeFrequency, priority, alternates: { languages } },
    ];
  };

  return [
    ...pages
      .filter((p) => p !== "/liquor" || liquorOn)
      .flatMap((p) => both(p, "weekly", p === "" ? 1 : 0.8, day(PAGE_UPDATED[p]) ?? new Date("2026-12-26T00:00:00Z"))),
    // The three town pages carry their own copy, so they have a date of their own.
    ...["dharan", "itahari", "biratnagar"].flatMap((c) => both(`/areas/${c}`, "monthly", 0.7, day(PAGE_UPDATED[`/areas/${c}`])!)),
    ...DISHES.filter((d) => dishes[d].length >= MIN_DISHES).flatMap((d) =>
      both(`/food/${d}`, "daily", 0.7, later(day(PAGE_UPDATED["/food"]), ...dishes[d].map((h) => created(h.item)))),
    ),
    ...places.filter((p) => hasMenu(p) && (liquorOn || p.type !== "liquor")).flatMap((p) => both(`/p/${p.slug}`, "daily", 0.7, placeDate.get(p.id) ?? new Date("2026-12-26T00:00:00Z"))),
  ];
}
