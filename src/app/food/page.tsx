import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getMenu, getPlaces, getSettings } from "@/lib/data";
import { noMenuModeOf, visiblePlaces } from "@/lib/places";
import FoodBrowser from "@/components/shop/FoodBrowser";
import PageHeader from "@/components/ui/PageHeader";
import ServiceIcon from "@/components/ui/ServiceIcon";
import { localizedMeta } from "@/lib/meta";
import ServiceGuide from "@/components/guide/ServiceGuide";

export async function generateMetadata(): Promise<Metadata> {
  return localizedMeta("/food", {
    title: "Food delivery in Dharan",
    description: "Order from cafés and restaurants in Dharan. Momo, burgers, coffee and more, delivered to your door. Order on WhatsApp."
  });
}

export default async function FoodPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const t = await getTranslations("pages");
  const settings = await getSettings();
  const mode = noMenuModeOf(settings);
  const places = visiblePlaces(await getPlaces("food"), mode);
  const { categories, items } = await getMenu(places.map((p) => p.id));
  // Search looks through everything we sell — every café, the bakery and gifts — not only the menus listed here.
  const searchPlaces = visiblePlaces(await getPlaces(), mode);
  const { categories: searchCategories, items: searchItems } = await getMenu(searchPlaces.map((p) => p.id));
  const { q } = await searchParams;
  const raw = Array.isArray(q) ? q[0] : q;
  const initialQuery = (raw ?? "").slice(0, 60);

  return (
    <div className="space-y-6">
      <PageHeader icon={<ServiceIcon name="food" className="h-9 w-9" />} tone="red" title={t("foodTitle")} subtitle={t("foodIntro")} />
      {places.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow-card">{t("noPlaces")}</p>
      ) : (
        <FoodBrowser places={places} categories={categories} items={items} initialQuery={initialQuery} whatsapp={settings.whatsapp_number} searchPlaces={searchPlaces} searchCategories={searchCategories} searchItems={searchItems} />
      )}
      <ServiceGuide page="food" />
    </div>
  );
}
