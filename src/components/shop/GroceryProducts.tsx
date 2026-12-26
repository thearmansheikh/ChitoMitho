import Image from "next/image";
import { photoAlt } from "@/lib/itemName";
import { getLocale, getTranslations } from "next-intl/server";
import { getGroceryProducts, getPlaces } from "@/lib/data";
import { formatNPR } from "@/lib/format";
import { pick } from "@/lib/names";
import { displayName, withUnit } from "@/lib/itemName";
import AddToBasket from "./AddToBasket";
import DishTile from "@/components/ui/DishTile";

/**
 * Grocery products (migration 0030): a real shelf with photo, unit, price and category. They add to the
 * same basket and land in the same WhatsApp order as everything else. Empty until the team adds some.
 */
export default async function GroceryProducts() {
  const t = await getTranslations("groceries");
  const locale = await getLocale();
  const [products, places] = await Promise.all([getGroceryProducts(), getPlaces("grocery")]);
  if (products.length === 0) return null;
  const place = places[0];

  const groups = new Map<string, typeof products>();
  for (const p of products) {
    const key = (locale === "ne" ? p.category_ne || p.category : p.category) || "";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }

  return (
    <section aria-labelledby="grocery-products-h" className="space-y-5">
      <h2 id="grocery-products-h" className="flex items-center gap-2.5 text-lg font-bold">
        <span aria-hidden className="h-5 w-1.5 rounded-full bg-emerald-600" />
        {t("productsTitle")}
      </h2>
      {[...groups.entries()].map(([cat, list]) => (
        <div key={cat || "all"} className="space-y-2">
          {cat && <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">{cat}</h3>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((p) => {
              const name = displayName(locale === "ne" ? p.name_ne || p.name : p.name);
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card ring-1 ring-slate-200/70">
                  {p.image_url ? (
                    <Image src={p.image_url} alt={photoAlt(name)} width={56} height={56} className="h-14 w-14 flex-none rounded-xl object-cover" />
                  ) : (
                    <DishTile text={name} type="grocery" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug">{name}</p>
                    {p.unit && <p className="text-sm font-semibold text-slate-600">{p.unit}</p>}
                    <p className="mt-1 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-sm font-bold text-brand-blue">{formatNPR(p.price_npr)}</p>
                  </div>
                  <AddToBasket
                    item={{ name: p.name, name_ne: p.name_ne, description: p.description, image_url: p.image_url, is_available: p.is_available, options: null, unit: p.unit }}
                    available={p.is_available}
                    label={name}
                    line={{
                      itemId: p.id, placeId: place?.id ?? "", placeName: place?.name ?? "Chitto Mitho Grocery", placeNameNe: place?.name_ne ?? null,
                      placeSlug: place?.slug, placeType: "grocery", name: withUnit(displayName(p.name), p.unit),
                      nameNe: p.name_ne ? withUnit(displayName(p.name_ne), p.unit) : null, price: p.price_npr,
                    }}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
