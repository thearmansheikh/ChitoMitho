"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useBasket } from "@/context/BasketContext";
import WhatsAppLink from "@/components/WhatsAppLink";

/** "Type your shopping list": whatever is typed goes with the basket and into the WhatsApp order. */
export default function ShoppingList({ whatsapp }: { whatsapp: string }) {
  const t = useTranslations("groceries");
  const locale = useLocale();
  const { extras, setShoppingList } = useBasket();
  const list = extras.shoppingList.trim();

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-4">
      <label htmlFor="shopping-list" className="block text-lg font-bold">{t("listTitle")}</label>
      <p className="text-sm text-slate-600">{t("listHelp")}</p>
      <textarea id="shopping-list" rows={5} value={extras.shoppingList} placeholder={t("listPlaceholder")}
        onChange={(e) => setShoppingList(e.target.value)}
        className="w-full rounded-lg border border-slate-300 p-3 text-base focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/30" />
      {list && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-sm font-semibold text-emerald-800">✅ {t("listInBasket")}</p>
          <Link href="/basket" className="inline-flex min-h-[44px] items-center rounded-xl bg-brand-blue px-4 text-sm font-bold text-white">
            {t("viewBasket")}
          </Link>
          <WhatsAppLink
            number={whatsapp}
            message={locale === "ne" ? `नमस्ते छिटो मिठो, मलाई यी सामान चाहियो:\n${list}` : `Hi Chitto Mitho, I would like these groceries:\n${list}`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-green-700 px-4 text-sm font-bold text-white"
          >
            💬 {t("askWhatsApp")}
          </WhatsAppLink>
        </div>
      )}
    </div>
  );
}
