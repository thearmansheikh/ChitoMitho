import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getMenu, getPlaceBySlug, getSettings } from "@/lib/data";
import { pick } from "@/lib/names";
import Menu from "@/components/shop/Menu";
import StickyBasket from "@/components/shop/StickyBasket";
import ComingSoon from "@/components/shop/ComingSoon";
import AgeGate from "@/components/shop/AgeGate";
import PlaceInfo from "@/components/shop/PlaceInfo";
import PageHeader, { type Tone } from "@/components/ui/PageHeader";
import ServiceIcon, { type ServiceIconName } from "@/components/ui/ServiceIcon";
import type { PlaceType } from "@/types/db";
import { localizedMeta } from "@/lib/meta";
import { displayName } from "@/lib/itemName";
import { SITE_URL } from "@/lib/site";
import type { Metadata } from "next";

const LOOK: Record<PlaceType, { icon: ServiceIconName; tone: Tone; href: string; navKey: "food" | "grocery" | "liquor" | "gifts" }> = {
  food: { icon: "food", tone: "red", href: "/food", navKey: "food" },
  grocery: { icon: "grocery", tone: "green", href: "/groceries", navKey: "grocery" },
  liquor: { icon: "liquor", tone: "amber", href: "/liquor", navKey: "liquor" },
  gifts: { icon: "gifts", tone: "pink", href: "/gifts", navKey: "gifts" },
};

const SENTENCE = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : s.trim() + ".");

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const place = await getPlaceBySlug(slug);
  if (!place) return {};
  const { items } = await getMenu([place.id]);
  const about = place.description ? ` ${SENTENCE(place.description)}` : "";
  const nameNe = place.name_ne ?? place.name;
  return localizedMeta(
    `/p/${place.slug}`,
    {
      title: `Order from ${place.name} — delivered in Dharan`,
      description: `Order from ${place.name} in Dharan.${about} Delivered by Chitto Mitho. Order on WhatsApp.`.slice(0, 200),
      image: place.cover_url ?? place.logo_url,
      // A page with no menu yet says little, so search engines are asked to leave it out until it has one.
      noindex: items.length === 0,
    },
    {
      title: `${nameNe} — धरानमा डेलिभरी`,
      description: `${nameNe} बाट धरानमा अर्डर गर्नुहोस्। छिटो मिठोले डेलिभरी गर्छ। व्हाट्सएपमा अर्डर गर्नुहोस्।`.slice(0, 200),
    },
  );
}

export default async function PlacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const place = await getPlaceBySlug(slug);
  if (!place) notFound();
  const locale = await getLocale();
  const n = await getTranslations("nav");
  const l = await getTranslations("liquor");
  const mt = await getTranslations("menu");
  const [{ categories, items }, settings] = await Promise.all([getMenu([place.id]), getSettings()]);
  const look = LOOK[place.type];
  const name = pick(place.name, place.name_ne, locale);

  const abs = (u: string | null) => (u ? (u.startsWith("http") ? u : `${SITE_URL}${u}`) : undefined);
  // The page has its own address in each language, so the structured data points at the address a visitor is on.
  const pageUrl = `${SITE_URL}${locale === "ne" ? "/ne" : ""}/p/${place.slug}`;
  // The menu, in the same sections and with the same names and prices the page shows (menu structured data).
  const placeCats = categories.filter((c) => c.place_id === place.id);
  const placeItems = items.filter((i) => i.place_id === place.id);
  const menuSections = [
    ...placeCats.map((c) => ({ name: pick(c.name, c.name_ne, locale), items: placeItems.filter((i) => i.category_id === c.id) })),
    { name: mt("uncategorised"), items: placeItems.filter((i) => !i.category_id || !placeCats.some((c) => c.id === i.category_id)) },
  ].filter((s) => s.items.length > 0);
  const menuLd = placeItems.length === 0 ? null : {
    "@context": "https://schema.org",
    "@type": "Menu",
    "@id": `${pageUrl}#menu`,
    name: mt("menuName", { place: name }),
    url: pageUrl,
    hasMenuSection: menuSections.map((s) => ({
      "@type": "MenuSection",
      name: s.name,
      hasMenuItem: s.items.map((i) => ({
        "@type": "MenuItem",
        name: displayName(pick(i.name, i.name_ne, locale)),
        ...(i.description ? { description: i.description } : {}),
        offers: {
          "@type": "Offer",
          price: Number(i.price_npr),
          priceCurrency: "NPR",
          availability: i.is_available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        },
      })),
    })),
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": place.type === "food" ? "FoodEstablishment" : "Store",
    "@id": `${pageUrl}#place`,
    name,
    url: pageUrl,
    ...(place.description ? { description: place.description } : {}),
    ...(abs(place.cover_url ?? place.logo_url) ? { image: abs(place.cover_url ?? place.logo_url) } : {}),
    ...(menuLd ? { hasMenu: { "@id": `${pageUrl}#menu` } } : {}),
    address: { "@type": "PostalAddress", ...(place.address ? { streetAddress: place.address } : {}), addressLocality: "Dharan", addressCountry: "NP" },
    areaServed: ["Dharan", "Itahari", "Biratnagar"].map((c) => ({ "@type": "City", name: c })),
    ...(place.maps_url && /^https?:/i.test(place.maps_url) ? { hasMap: place.maps_url } : {}),
    parentOrganization: { "@id": `${SITE_URL}/#business` },
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: n("home"), item: `${SITE_URL}${locale === "ne" ? "/ne" : ""}` },
      { "@type": "ListItem", position: 2, name: n(look.navKey), item: `${SITE_URL}${locale === "ne" ? "/ne" : ""}${look.href}` },
      { "@type": "ListItem", position: 3, name, item: pageUrl },
    ],
  };

  return (
    <div className="space-y-5">
      {/* "<" is escaped so no text can close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(menuLd ? [jsonLd, breadcrumb, menuLd] : [jsonLd, breadcrumb]).replace(/</g, "\\u003c") }} />
      <nav aria-label={n("breadcrumb")}>
        <ol className="flex flex-wrap items-center gap-x-1.5 text-sm text-slate-500">
          <li><Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue hover:underline">{n("home")}</Link></li>
          <li aria-hidden>›</li>
          <li><Link href={look.href} className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue hover:underline">{n(look.navKey)}</Link></li>
          <li aria-hidden>›</li>
          <li aria-current="page" className="font-semibold text-ink">{name}</li>
        </ol>
      </nav>

      <PageHeader
        icon={<ServiceIcon name={look.icon} className="h-9 w-9" />}
        tone={look.tone}
        title={name}
        subtitle={place.description}
        image={place.cover_url}
      />

      <PlaceInfo
        name={name}
        address={place.address}
        mapsUrl={place.maps_url}
        opensAt={place.opens_at}
        closesAt={place.closes_at}
        shopOpen={settings.open_time}
        shopClose={settings.close_time}
        paused={settings.orders_paused}
      />

      {place.type === "liquor" ? (
        <>
          <p className="rounded-xl bg-amber-50 p-3 text-center font-bold text-amber-900 ring-1 ring-amber-200">{l("ageNote")}</p>
          <AgeGate text={settings.liquor_age_text}>{items.length > 0 ? <Menu place={place} categories={categories} items={items} /> : <ComingSoon place={place} number={settings.whatsapp_number} />}</AgeGate>
        </>
      ) : (
        items.length > 0 ? <Menu place={place} categories={categories} items={items} /> : <ComingSoon place={place} number={settings.whatsapp_number} />
      )}
      {items.length > 0 && <StickyBasket />}
    </div>
  );
}
