"use client";

import { useTranslations } from "next-intl";
import { useBasket } from "@/context/BasketContext";
import { formatNPR } from "@/lib/format";

/** Item count and running total next to the Basket button, so the customer always knows what they have. */
export default function BasketCount() {
  const { count, total, hydrated } = useBasket();
  const t = useTranslations("bar");
  if (!hydrated || count === 0) return null;
  return (
    <span className="ml-1 inline-flex items-center gap-2">
      {/* Read out in words; the number and amount below are only for the eyes. */}
      <span className="sr-only">, {t("contents", { count, total: formatNPR(total) })}</span>
      <span aria-hidden className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-brand-red px-1.5 text-sm font-bold text-white">
        {count}
      </span>
      {/* One line, never wrapped. On the narrowest phones (under 360px) the amount would not fit beside the word and the count, so it waits for a wider screen. */}
      <span aria-hidden className="whitespace-nowrap text-sm font-semibold text-white/90 max-[359px]:hidden">{formatNPR(total)}</span>
    </span>
  );
}
