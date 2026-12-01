"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useBasket } from "@/context/BasketContext";
import { formatNPR } from "@/lib/format";

/**
 * The basket, one thumb away, while scrolling a long menu. Appears only when there is something in the
 * basket, and sits above the mobile bar so it never covers it.
 */
export default function StickyBasket() {
  const t = useTranslations("basket");
  const pathname = usePathname();
  const { lines, total, hydrated } = useBasket();

  if (!hydrated || lines.length === 0 || pathname === "/basket") return null;
  const count = lines.reduce((n, l) => n + l.qty, 0);

  return (
    <div className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-30 md:hidden">
      <Link
        href="/basket"
        className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl bg-brand-blue px-4 py-3 text-white shadow-float ring-1 ring-white/15 transition active:scale-[0.98] motion-safe:animate-fade-up"
      >
        <span className="text-sm font-semibold">
          {count === 1 ? t("itemCountOne") : t("itemCount", { count })}
          <span aria-hidden className="mx-1.5 text-white/40">·</span>
          <span className="font-bold">{formatNPR(total)}</span>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-bold">
          {t("viewBasket")} <span aria-hidden>→</span>
        </span>
      </Link>
    </div>
  );
}
