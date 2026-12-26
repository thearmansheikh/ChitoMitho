"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/** Set by the order forms once an order has been sent. The hint only ever appears after one exists. */
export const ORDER_SENT_KEY = "cm-order-sent";
/** "Don't show again": kept on this phone for good. */
export const INSTALL_HINT_OFF = "cm-install-hint-off";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * "Add to home screen", offered once someone has actually ordered — never on a first visit.
 * Uses the browser's own prompt where there is one (Chrome on Android), and says where the menu is otherwise.
 * Dismissing it hides it for good.
 */
export default function InstallHint() {
  const t = useTranslations("install");
  const [show, setShow] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(INSTALL_HINT_OFF) === "1" || localStorage.getItem(ORDER_SENT_KEY) !== "1") return;
    } catch {
      return;
    }
    // Already installed: nothing to suggest.
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    setShow(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!show) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(INSTALL_HINT_OFF, "1");
    } catch {
      /* private mode: it simply comes back next time */
    }
    setShow(false);
  };

  const add = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    if (choice.outcome === "accepted") dismiss();
    setPrompt(null);
  };

  return (
    <aside
      role="region" aria-label={t("title")}
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-3xl rounded-2xl bg-white p-4 shadow-float ring-1 ring-slate-200 md:bottom-4"
    >
      <p className="font-bold text-brand-blue">{t("title")}</p>
      <p className="mt-1 text-sm text-slate-700">{t("body")}</p>
      {!prompt && <p className="mt-1 text-sm text-slate-500">{t("how")}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {prompt && (
          <button type="button" onClick={add} className="min-h-[44px] rounded-xl bg-brand-blue px-5 text-sm font-bold text-white transition hover:bg-[#244a82] active:scale-95">
            {t("add")}
          </button>
        )}
        <button type="button" onClick={dismiss} className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-slate-600 underline underline-offset-2">
          {t("dismiss")}
        </button>
      </div>
    </aside>
  );
}
