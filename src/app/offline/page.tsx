import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getSettings } from "@/lib/data";
import { callNumbers } from "@/lib/contact";
import WhatsAppLink from "@/components/WhatsAppLink";

export const metadata: Metadata = {
  title: "You are offline",
  robots: { index: false, follow: false },
};

/**
 * Shown by the service worker when the phone has no signal (public/sw.js caches this page). The two ways to
 * reach us — a call and WhatsApp — both work on a phone signal without data, so they lead.
 */
export default async function OfflinePage() {
  const t = await getTranslations("offline");
  const c = await getTranslations("common");
  const settings = await getSettings();
  const phone = callNumbers(settings)[0];
  return (
    <div className="flex flex-col items-center space-y-4 py-10 text-center">
      <p className="text-6xl" aria-hidden>📡</p>
      <h1 className="text-2xl font-bold text-brand-blue">{t("title")}</h1>
      <p className="max-w-sm text-slate-600">{t("body")}</p>
      <div className="grid w-full max-w-sm gap-3">
        <a href={`tel:+977${phone}`} className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-brand-blue px-4 font-bold text-white shadow-pop">
          <span aria-hidden>📞</span> {c("callLabel", { number: phone })}
        </a>
        <WhatsAppLink number={settings.whatsapp_number} className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-green-700 px-4 font-bold text-white">
          <span aria-hidden>💬</span> {c("whatsappLabel", { number: settings.whatsapp_number })}
        </WhatsAppLink>
      </div>
      <p className="text-sm text-slate-500">{t("hint")}</p>
    </div>
  );
}
