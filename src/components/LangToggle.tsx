"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE } from "@/lib/locale";
import { track } from "@/lib/track";

export default function LangToggle() {
  const locale = useLocale();
  const t = useTranslations("header");
  const router = useRouter();

  function set(l: "en" | "ne") {
    document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    track("language_changed", { to: l });
    // Each language has its own address (English at /food, Nepali at /ne/food), so the button moves the
    // visitor to the matching one. A full page load, not a client-side switch: the /ne address is a rewrite
    // of the English page, and moving between the two is only faithful when the server renders the new page
    // (which is also how <html lang> gets set).
    const p = window.location.pathname;
    const isNe = p === "/ne" || p.startsWith("/ne/");
    const english = (isNe ? p.replace(/^\/ne(?=\/|$)/, "") : p) || "/";
    const target = l === "ne" ? (english === "/" ? "/ne" : `/ne${english}`) : english;
    if (target === p) router.refresh();
    else window.location.assign(target + window.location.search);
  }

  const base = "min-h-[44px] px-3 text-sm font-semibold transition-colors";
  return (
    <div role="group" aria-label={t("langToggle")} className="flex overflow-hidden rounded-full border border-brand-blue">
      <button type="button" onClick={() => set("en")} aria-pressed={locale === "en"}
        className={`${base} ${locale === "en" ? "bg-brand-blue text-white" : "text-brand-blue"}`}>EN</button>
      <button type="button" onClick={() => set("ne")} aria-pressed={locale === "ne"}
        className={`${base} ${locale === "ne" ? "bg-brand-blue text-white" : "text-brand-blue"}`}>नेपाली</button>
    </div>
  );
}
