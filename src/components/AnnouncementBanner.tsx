"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BANNER, BANNER_DISMISS_DAYS } from "@/lib/config";

const KEY = "cm-banner-v1";

/**
 * The strip at the top of the home page. Its words come from BANNER in src/lib/config.ts, so changing the
 * message is a one-line edit. Closing it hides it for BANNER_DISMISS_DAYS — and because the dismissal is
 * tied to the text itself, writing a new message shows it again automatically.
 */
export default function AnnouncementBanner() {
  const locale = useLocale();
  const t = useTranslations("a11y");
  const text = locale === "ne" && BANNER.textNe ? BANNER.textNe : BANNER.text;
  // Rendered on the server too, so it is in the HTML and shows before any JavaScript runs on a slow phone.
  // If this visitor closed this exact message before, it is hidden again on the first tick after load.
  const [shown, setShown] = useState(true);

  useEffect(() => {
    if (!BANNER.enabled || !text) {
      setShown(false);
      return;
    }
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { text?: string; until?: number };
        if (saved.text === text && (saved.until ?? 0) > Date.now()) setShown(false); // still dismissed
      }
    } catch {
      /* a broken or blocked store just means the banner shows */
    }
  }, [text]);

  if (!BANNER.enabled || !text || !shown) return null;

  return (
    <div role="note" className="-mx-4 -mt-6 flex items-start gap-2 bg-accent px-4 py-2.5 text-white">
      <p className="flex-1 text-center text-sm font-semibold leading-snug">{text}</p>
      <button
        type="button"
        onClick={() => {
          setShown(false);
          try {
            localStorage.setItem(KEY, JSON.stringify({ text, until: Date.now() + BANNER_DISMISS_DAYS * 86400000 }));
          } catch {
            /* not being able to remember the choice is not worth an error */
          }
        }}
        aria-label={t("dismiss")}
        className="-my-1 flex h-11 w-9 flex-none items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white active:scale-95"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
