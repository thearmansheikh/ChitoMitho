import "server-only";
import { unstable_cache } from "next/cache";
import { getMenu, getPlaces, getSettings } from "./data";
import { noMenuModeOf, visiblePlaces } from "./places";
import { prepareSearch, searchScored } from "./search";
import type { Category, Item, Place } from "@/types/db";

/**
 * The dish pages: /food/momo, /food/pizza, /food/burger and /food/cake. Each one is built from the live
 * menus with the same search the site already uses, so a dish that is on a menu today is on its page and a
 * dish that is taken off disappears without anyone editing this file.
 */
export const DISHES = ["momo", "pizza", "burger", "cake"] as const;
export type Dish = (typeof DISHES)[number];

export const isDish = (s: string): s is Dish => (DISHES as readonly string[]).includes(s);

/** A dish page is only made when at least this many real dishes match it — one lonely item is a thin page. */
export const MIN_DISHES = 5;

export interface DishHit {
  item: Item;
  place: Place;
  category: Category | undefined;
}

/**
 * Everything that answers each dish name, best match first. Matches that only share the letters are left
 * out (search scores them 4: "Pancake" for cake), so the page holds real cakes and real momo only.
 */
export const getDishLists = unstable_cache(
  async (): Promise<Record<Dish, DishHit[]>> => {
    const settings = await getSettings();
    const places = visiblePlaces(await getPlaces(), noMenuModeOf(settings));
    const { categories, items } = await getMenu(places.map((p) => p.id));
    const placeById = new Map(places.map((p) => [p.id, p]));
    const catById = new Map(categories.map((c) => [c.id, c]));
    const prepared = prepareSearch(items, (i) => {
      const place = placeById.get(i.place_id);
      const cat = i.category_id ? catById.get(i.category_id) : undefined;
      return { name: i.name, nameNe: i.name_ne, description: i.description, category: cat?.name, categoryNe: cat?.name_ne, place: place?.name, placeNe: place?.name_ne };
    });

    const out = {} as Record<Dish, DishHit[]>;
    for (const dish of DISHES) {
      out[dish] = searchScored(prepared, dish)
        .filter((h) => h.score <= 3)
        .flatMap((h) => {
          const place = placeById.get(h.item.place_id);
          return place ? [{ item: h.item, place, category: h.item.category_id ? catById.get(h.item.category_id) : undefined }] : [];
        });
    }
    return out;
  },
  ["dish-lists"],
  { revalidate: 60 },
);
