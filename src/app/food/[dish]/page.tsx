import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { DISHES, MIN_DISHES, getDishLists, isDish, type Dish } from "@/lib/dishes";
import { displayName, withUnit } from "@/lib/itemName";
import { pick } from "@/lib/names";
import { localizedMeta } from "@/lib/meta";
import { SITE_URL } from "@/lib/site";
import PageHeader from "@/components/ui/PageHeader";
import ServiceIcon from "@/components/ui/ServiceIcon";
import ItemRow from "@/components/shop/ItemRow";

/** The English search-result wording of each dish page; the Nepali is in NE_META (lib/meta.ts), the visible copy in messages. */
const META: Record<Dish, { title: string; description: string }> = {
  momo: {
    title: "Momo delivery in Dharan",
    description: "Steamed, kothey, fried, jhol and chilly momo from cafés in Dharan, all in one place with prices. Delivered to your door. Order on WhatsApp.",
  },
  pizza: {
    title: "Pizza delivery in Dharan",
    description: "Cheese, chicken, paneer, mushroom, sausage and margherita pizza from cafés in Dharan, with prices. Delivered to your door. Order on WhatsApp.",
  },
  burger: {
    title: "Burger delivery in Dharan",
    description: "Chicken, zinger, veg, paneer and patty burgers from cafés in Dharan, with every price listed. Delivered to your door. Order on WhatsApp.",
  },
  cake: {
    title: "Cake delivery in Dharan",
    description: "Chocolate, black forest, blueberry, red velvet and bento cakes from Sweet Treats in Dharan, delivered on the date you choose. Order on WhatsApp.",
  },
};

/** A dish page is only made while at least MIN_DISHES dishes match it; anything else is a real 404. */
async function dishesFor(dish: string) {
  if (!isDish(dish)) return null;
  const list = (await getDishLists())[dish];
  return list.length >= MIN_DISHES ? list : null;
}

export async function generateMetadata({ params }: { params: Promise<{ dish: string }> }): Promise<Metadata> {
  const { dish } = await params;
  const list = await dishesFor(dish);
  if (!list) return {};
  return localizedMeta(`/food/${dish}`, META[dish as Dish]);
}

export default async function DishPage({ params }: { params: Promise<{ dish: string }> }) {
  const { dish } = await params;
  const list = await dishesFor(dish);
  if (!list) notFound();
  const key = dish as Dish;
  const locale = await getLocale();
  const t = await getTranslations("dishPage");
  const n = await getTranslations("nav");

  // One group per place, in the order the places are listed on the menus page.
  const groups: { place: (typeof list)[number]["place"]; hits: typeof list }[] = [];
  for (const hit of list) {
    const g = groups.find((x) => x.place.id === hit.place.id);
    if (g) g.hits.push(hit);
    else groups.push({ place: hit.place, hits: [hit] });
  }

  const title = t(`${key}.title`);
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: n("home"), item: `${SITE_URL}${locale === "ne" ? "/ne" : "/"}` },
      { "@type": "ListItem", position: 2, name: n("food"), item: `${SITE_URL}${locale === "ne" ? "/ne/food" : "/food"}` },
      { "@type": "ListItem", position: 3, name: title, item: `${SITE_URL}${locale === "ne" ? `/ne/food/${key}` : `/food/${key}`}` },
    ],
  };

  return (
    <div className="space-y-5">
      {/* "<" is escaped so no text can close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c") }} />
      <nav aria-label={n("breadcrumb")}>
        <ol className="flex flex-wrap items-center gap-x-1.5 text-sm text-slate-500">
          <li><Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue hover:underline">{n("home")}</Link></li>
          <li aria-hidden>›</li>
          <li><Link href="/food" className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue hover:underline">{n("food")}</Link></li>
          <li aria-hidden>›</li>
          <li aria-current="page" className="font-semibold text-ink">{title}</li>
        </ol>
      </nav>

      <PageHeader icon={<ServiceIcon name="food" className="h-9 w-9" />} tone="red" title={title} subtitle={t(`${key}.lede`)} />

      <p className="text-sm font-semibold text-slate-600">{t("count", { count: list.length, places: groups.length })}</p>

      {groups.map(({ place, hits }) => {
        const placeName = pick(place.name, place.name_ne, locale);
        return (
          <section key={place.id} aria-labelledby={`dish-${place.id}`} className="space-y-3 rounded-3xl bg-white p-4 shadow-card ring-1 ring-slate-200/70">
            <h2 id={`dish-${place.id}`} className="text-lg font-bold">
              <Link href={`/p/${place.slug}`} className="text-brand-blue underline-offset-2 hover:underline">{placeName}</Link>
            </h2>
            <ul className="space-y-3">
              {hits.map(({ item: i, category }) => (
                <ItemRow
                  key={i.id}
                  item={{ name: i.name, name_ne: i.name_ne, description: i.description, image_url: i.image_url, is_available: i.is_available, options: i.options, unit: i.unit }}
                  placeType={place.type}
                  placeName={placeName}
                  tileText={`${i.name} ${i.name_ne ?? ""} ${category ? pick(category.name, category.name_ne, locale) : ""}`}
                  line={{
                    itemId: i.id, placeId: place.id, placeName: place.name, placeNameNe: place.name_ne, placeSlug: place.slug,
                    placeType: place.type, name: withUnit(displayName(i.name), i.unit), nameNe: i.name_ne ? withUnit(displayName(i.name_ne), i.unit) : null, price: Number(i.price_npr),
                  }}
                />
              ))}
            </ul>
          </section>
        );
      })}

      <div className="flex flex-wrap gap-3">
        <Link href="/food" className="inline-flex min-h-[48px] items-center rounded-xl bg-brand-blue px-4 font-bold text-white shadow-pop transition active:scale-95">{t("allFood")}</Link>
        <Link href="/areas" className="inline-flex min-h-[48px] items-center rounded-xl bg-white px-4 font-bold text-brand-blue ring-1 ring-slate-300 transition active:scale-95">{t("seeAreas")}</Link>
      </div>
    </div>
  );
}
