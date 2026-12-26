"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

const KEY = "cm-consent-v1";

/**
 * The privacy notice shown the first time someone opens the website. The site sets no advertising or
 * tracking cookies, so there is nothing optional to switch off: it says plainly what is kept on the
 * phone and that orders are saved, links to the Privacy page, and is gone for good once acknowledged.
 * It is rendered on the server too, so it is there before any script runs.
 */
export default function CookieConsent() {
  const t = useTranslations("consent");
  const pathname = usePathname();
  const [shown, setShown] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) setShown(false);
    } catch {
      /* storage blocked: the notice shows, which is the safe way round */
    }
  }, []);

  if (!shown || pathname.startsWith("/admin")) return null;

  const accept = () => {
    setShown(false);
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {
      /* not remembering the choice is not worth an error */
    }
  };

  return (
    <aside
      role="region"
      aria-label={t("label")}
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-3xl rounded-2xl bg-white p-4 shadow-float ring-1 ring-slate-200 md:bottom-4"
    >
      <p className="font-bold text-brand-blue">{t("title")}</p>
      <p className="mt-1 text-sm text-slate-700">{t("body")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={accept} className="min-h-[44px] rounded-xl bg-brand-blue px-5 text-sm font-bold text-white transition hover:bg-[#244a82] active:scale-95">
          {t("ok")}
        </button>
        <Link href="/privacy" className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-brand-blue underline">
          {t("privacy")}
        </Link>
      </div>
    </aside>
  );
}
