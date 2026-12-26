import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CRAVINGS } from "@/lib/cravings";
import { hasMatches, prepareSearch } from "@/lib/search";
import { getMenu, getPlaces, getSettings } from "@/lib/data";
import { noMenuModeOf, visiblePlaces } from "@/lib/places";
import { MIN_DISHES, getDishLists, isDish } from "@/lib/dishes";
import DishIcon, { DISH_TINT } from "@/components/ui/DishIcon";
import SectionTitle from "@/components/ui/SectionTitle";

/**
 * Round dish shortcuts: tap "Momo" and land on the momo page when there are enough momo for one, or on a
 * search of every menu. A shortcut with nothing behind it is hidden.
 */
export default async function CravingRow() {
  const t = await getTranslations("craving");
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
  const chips = CRAVINGS.filter((c) => hasMatches(prepared, c.q));
  // A dish with a page of its own (/food/momo and the other three) goes straight there.
  const lists = await getDishLists();
  const hrefFor = (c: (typeof CRAVINGS)[number]) => (isDish(c.key) && lists[c.key].length >= MIN_DISHES ? `/food/${c.key}` : `/food?q=${encodeURIComponent(c.q)}`);
  return (
    <section aria-labelledby="craving-h" className="space-y-3">
      <SectionTitle id="craving-h">{t("title")}</SectionTitle>
      <ul className="no-scrollbar -mx-4 flex scroll-pl-4 snap-x gap-4 overflow-x-auto px-4 pb-2 pt-1">
        {chips.map((c) => (
          <li key={c.key} className="snap-start">
            <Link href={hrefFor(c)} className="group flex w-[76px] flex-col items-center gap-2 text-center">
              <span className={`flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gradient-to-br shadow-card ring-1 ring-slate-200/70 transition duration-200 group-hover:-translate-y-0.5 group-active:scale-95 ${DISH_TINT[c.dish]}`}>
                <DishIcon name={c.dish} className="h-11 w-11" />
              </span>
              <span className="text-xs font-semibold leading-tight">{t(`items.${c.key}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
