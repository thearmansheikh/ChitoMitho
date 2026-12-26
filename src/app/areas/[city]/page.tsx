import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getAreas, getSettings } from "@/lib/data";
import { pick } from "@/lib/names";
import { validWeekHours } from "@/lib/hours";
import { deliveryFromOf } from "@/lib/orderConfig";
import { fixedChargeList, fixedChargeOf } from "@/lib/areaCharges";
import { formatNPR } from "@/lib/format";
import { weekSummary } from "@/lib/weekText";
import { localizedMeta } from "@/lib/meta";
import { SITE_URL } from "@/lib/site";
import PageHeader from "@/components/ui/PageHeader";
import SectionTitle from "@/components/ui/SectionTitle";
import type { AreaGroup } from "@/types/db";

/** The only three town pages; the wards and toles of each are listed from the areas table, not typed here. */
const CITIES = ["dharan", "itahari", "biratnagar"] as const;
type City = (typeof CITIES)[number];
const isCity = (s: string): s is City => (CITIES as readonly string[]).includes(s);

const MAP_QUERY: Record<City, string> = { dharan: "Dharan, Nepal", itahari: "Itahari, Nepal", biratnagar: "Biratnagar, Nepal" };

/** The English search-result wording; the Nepali is in NE_META (lib/meta.ts), the visible copy in messages. */
const META: Record<City, { title: string; description: string }> = {
  dharan: {
    title: "Delivery in Dharan",
    description: "Chitto Mitho delivers food, groceries, cakes and parcels inside Dharan, ward by ward. See the areas served, how charges work and when we deliver.",
  },
  itahari: {
    title: "Delivery in Itahari",
    description: "We deliver food, groceries, gifts and parcels from Dharan to Itahari. See how the delivery charge is worked out and when we come.",
  },
  biratnagar: {
    title: "Delivery in Biratnagar",
    description: "We deliver food, groceries, gifts and parcels from Dharan to Biratnagar. See how the delivery charge is worked out and when we come.",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  if (!isCity(city)) return {};
  return localizedMeta(`/areas/${city}`, META[city]);
}

export default async function AreaPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  if (!isCity(city)) notFound();
  const locale = await getLocale();
  const t = await getTranslations("areaPage");
  const ap = await getTranslations("areasPage");
  const n = await getTranslations("nav");
  const [areas, settings] = await Promise.all([getAreas(), getSettings()]);

  const listed = areas.filter((a) => a.area_group === (city as AreaGroup) && a.is_active !== false);
  const week = validWeekHours(settings.weekday_hours);
  const schedule = week ? await weekSummary(week) : "";
  const from = deliveryFromOf(settings);
  const fixedList = fixedChargeList(listed, locale);
  const cityName = ap(`groups.${city}`);
  const title = t(`${city}.title`);
  const ne = locale === "ne";
  const here = (p: string) => `${SITE_URL}${ne ? `/ne${p}` : p}`;

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: n("home"), item: here("") || `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: ap("title"), item: here("/areas") },
      { "@type": "ListItem", position: 3, name: cityName, item: here(`/areas/${city}`) },
    ],
  };

  const orderHere = [
    { href: "/food", key: "food" },
    { href: "/groceries", key: "grocery" },
    { href: "/gifts", key: "gifts" },
    { href: "/parcel", key: "parcel" },
  ] as const;

  return (
    <div className="space-y-7">
      {/* "<" is escaped so no text can close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c") }} />
      <nav aria-label={n("breadcrumb")}>
        <ol className="flex flex-wrap items-center gap-x-1.5 text-sm text-slate-500">
          <li><Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue hover:underline">{n("home")}</Link></li>
          <li aria-hidden>›</li>
          <li><Link href="/areas" className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue hover:underline">{n("areas")}</Link></li>
          <li aria-hidden>›</li>
          <li aria-current="page" className="font-semibold text-ink">{cityName}</li>
        </ol>
      </nav>

      <PageHeader icon="🗺️" tone="green" title={title} subtitle={t(`${city}.intro`)} />

      <div className="space-y-3 text-slate-700">
        <p>{t(`${city}.body`)}</p>
        <p>{t(`${city}.how`)}</p>
      </div>

      <section aria-labelledby="area-list-h" className="space-y-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-200/70">
        <SectionTitle id="area-list-h">{t("areasTitle")}</SectionTitle>
        {listed.length === 0 ? (
          <p className="text-slate-600">{ap("empty")}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {listed.map((a) => (
              <li key={a.id} className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-100">
                {pick(a.name, a.name_ne, locale)}
                {fixedChargeOf(a) !== null && <span className="font-normal"> · {formatNPR(fixedChargeOf(a) as number)}</span>}
                {(ne ? a.charge_note_ne || a.charge_note : a.charge_note) && <span className="font-normal"> · {ne ? a.charge_note_ne || a.charge_note : a.charge_note}</span>}
              </li>
            ))}
          </ul>
        )}
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY[city])}`}
          target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-brand-blue underline-offset-2 hover:underline"
        >
          <span aria-hidden>🗺️</span> {ap("viewMap", { place: cityName })}
        </a>
      </section>

      <section className="space-y-3">
        <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/70">
          <h2 className="font-bold">{ap("chargeTitle")}</h2>
          <p className="mt-1 text-slate-700">{city === "dharan" && from != null ? t("dharan.charge", { amount: formatNPR(from) }) : t(`${city}.charge`)}</p>
          {fixedList && <p className="mt-2 font-semibold text-slate-800">{t("chargeFixed", { list: fixedList })}</p>}
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/70">
          <h2 className="font-bold">{ap("hoursTitle")}</h2>
          <p className="mt-1 text-slate-700">
            {week ? ap("hoursBodyWeek", { schedule }) : ap("hoursBody", { open: settings.open_time.slice(0, 5), close: settings.close_time.slice(0, 5) })}
          </p>
        </div>
      </section>

      <section aria-labelledby="order-here-h" className="space-y-3">
        <SectionTitle id="order-here-h">{t("orderTitle")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {orderHere.map((x) => (
            <Link key={x.key} href={x.href} className="flex min-h-[52px] items-center justify-center rounded-2xl bg-white px-3 text-center font-bold text-brand-blue shadow-card ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 active:scale-95">
              {n(x.key)}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="other-cities-h" className="space-y-3">
        <SectionTitle id="other-cities-h">{t("otherTitle")}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {CITIES.filter((c) => c !== city).map((c) => (
            <Link key={c} href={`/areas/${c}`} className="flex min-h-[52px] items-center justify-between rounded-2xl bg-white px-4 font-bold text-brand-blue shadow-card ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 active:scale-95">
              {ap(`groups.${c}`)} <span aria-hidden className="text-slate-300">→</span>
            </Link>
          ))}
        </div>
        <Link href="/areas" className="inline-flex min-h-[44px] items-center font-semibold text-brand-blue underline-offset-2 hover:underline">{t("fullList")}</Link>
      </section>
    </div>
  );
}
