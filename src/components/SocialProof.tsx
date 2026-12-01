import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { formatNPR } from "@/lib/format";
import { ORDERS_DELIVERED, TESTIMONIALS } from "@/lib/config";

/**
 * Customer reviews and an orders-delivered count.
 *
 * Both come from src/lib/config.ts and both are empty by default, so this renders nothing until there is
 * something true to show. A made-up review or an invented order count is a lie a customer can feel.
 */
export default async function SocialProof({ deliveryFrom }: { deliveryFrom: number | null }) {
  const t = await getTranslations("home");
  const d = await getTranslations("delivery");
  const hasReviews = TESTIMONIALS.length > 0;
  const hasCount = ORDERS_DELIVERED !== null && ORDERS_DELIVERED > 0;

  if (!hasReviews && !hasCount && deliveryFrom === null) return null;

  return (
    <section className="space-y-3">
      {hasCount && (
        <p className="rounded-2xl bg-brand-blue px-4 py-3 text-center text-sm font-bold text-white shadow-pop">
          {t("delivered", { count: ORDERS_DELIVERED!.toLocaleString("en-GB") })}
        </p>
      )}

      {hasReviews && (
        <>
          <h2 className="text-xl font-extrabold">{t("reviews")}</h2>
          <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
            {TESTIMONIALS.map((r) => (
              <li key={r.name} className="w-[78%] flex-none snap-start rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-200/70 sm:w-[46%]">
                <p aria-hidden className="text-sun">★★★★★</p>
                <p className="mt-1 text-sm leading-snug text-slate-600">“{r.text}”</p>
                <p className="mt-2 text-xs font-bold text-brand-blue">{r.name}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      {deliveryFrom !== null && (
        <Link href="/areas" className="flex min-h-[52px] items-center gap-3 rounded-2xl bg-white p-3.5 shadow-card ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 active:scale-[0.99]">
          <span aria-hidden className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-emerald-100 text-lg">🛵</span>
          <span className="min-w-0 flex-1 text-sm leading-snug text-slate-600">{d("noteFrom", { amount: formatNPR(deliveryFrom) })}</span>
          <span aria-hidden className="text-slate-300">→</span>
        </Link>
      )}
    </section>
  );
}
