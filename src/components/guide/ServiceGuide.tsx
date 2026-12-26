import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getSettings } from "@/lib/data";
import { deliveryFromOf } from "@/lib/orderConfig";
import { validWeekHours } from "@/lib/hours";
import { weekSummary } from "@/lib/weekText";
import { formatNPR } from "@/lib/format";

export type GuidePage = "food" | "groceries" | "gifts" | "parcel";

/**
 * The plain-words block that sits under the ordering tools on /food, /groceries, /gifts and /parcel:
 * what we deliver, where, when, how the charge works, how to pay, and three short questions.
 * Every figure in it comes from the settings, so it can never promise something the shop does not do.
 */
export default async function ServiceGuide({ page }: { page: GuidePage }) {
  const t = await getTranslations("guide");
  const a = await getTranslations("areasPage");
  const settings = await getSettings();
  const from = deliveryFromOf(settings);
  const week = validWeekHours(settings.weekday_hours);
  const hours = week
    ? a("hoursBodyWeek", { schedule: await weekSummary(week) })
    : t(`${page}.hours`, { open: settings.open_time.slice(0, 5), close: settings.close_time.slice(0, 5) });
  const charge = from != null ? t(`${page}.charge`, { amount: formatNPR(from) }) : t("chargeUnknown");

  return (
    <section data-guide={page} aria-labelledby={`guide-${page}`} className="space-y-4 rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-200/70">
      <h2 id={`guide-${page}`} className="text-xl font-bold text-brand-blue">{t(`${page}.heading`)}</h2>
      <div className="space-y-3 text-slate-700">
        <p>{t(`${page}.p1`)}</p>
        <p>{t(`${page}.p2`)}</p>
        <p>
          {t(`${page}.areas`)}{" "}
          <Link href="/areas" className="font-semibold text-brand-blue underline-offset-2 hover:underline">{t("areasLink")}</Link>
        </p>
        {page === "gifts" && (
          <p>
            <Link href="/food/cake" className="font-semibold text-brand-blue underline-offset-2 hover:underline">{t("cakesLink")}</Link>
          </p>
        )}
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[["hours", t("hoursLabel"), hours], ["charge", t("chargeLabel"), charge], ["pay", t("payLabel"), t(`${page}.pay`)]].map(([k, label, body]) => (
          <div key={k} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 text-sm text-slate-700">{body}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2">
        <h3 className="font-bold">{t(`${page}.faqTitle`)}</h3>
        {["1", "2", "3"].map((n) => (
          <details key={n} className="group rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 open:ring-brand-blue/40">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 font-semibold [&::-webkit-details-marker]:hidden">
              <span>{t(`${page}.q${n}`)}</span>
              <span aria-hidden className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-white text-lg text-brand-blue transition group-open:rotate-45 group-open:bg-brand-blue group-open:text-white">+</span>
            </summary>
            <p className="px-4 pb-4 text-sm text-slate-700">{t(`${page}.a${n}`, { open: settings.open_time.slice(0, 5), close: settings.close_time.slice(0, 5) })}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
