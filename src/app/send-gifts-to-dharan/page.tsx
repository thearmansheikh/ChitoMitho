import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getAreas, getSettings } from "@/lib/data";
import { sendGiftsEnabledOf } from "@/lib/orderConfig";
import { localizedMeta } from "@/lib/meta";
import PageHeader from "@/components/ui/PageHeader";
import SendGiftForm from "@/components/shop/SendGiftForm";
import TypeMenus from "@/components/shop/TypeMenus";

export async function generateMetadata(): Promise<Metadata> {
  const on = sendGiftsEnabledOf(await getSettings());
  return localizedMeta("/send-gifts-to-dharan", {
    title: "Send gifts to Dharan from abroad",
    description: "Send a cake, flowers or a gift to your family in Dharan from anywhere in the world. Pay on delivery in Nepal; delivery confirmed on WhatsApp.",
    // Hidden until the switch is turned on: noindex, and not in the sitemap either.
    noindex: !on,
  });
}

/**
 * "Send love home": gifts ordered from abroad for someone in Dharan. Off by default (settings.send_gifts_enabled):
 * while it is off this address is a 404 and nothing on the site links to it, because how customers abroad
 * will pay has not been confirmed yet.
 */
export default async function SendGiftsPage() {
  const settings = await getSettings();
  if (!sendGiftsEnabledOf(settings)) notFound();
  const t = await getTranslations("sendGifts");
  const areas = await getAreas();

  return (
    <div className="space-y-6">
      <PageHeader icon="💝" tone="pink" title={t("title")} subtitle={t("intro")} />
      <TypeMenus type="gifts" />
      <SendGiftForm whatsapp={settings.whatsapp_number} areas={areas} openTime={settings.open_time.slice(0, 5)} closeTime={settings.close_time.slice(0, 5)} />
    </div>
  );
}
