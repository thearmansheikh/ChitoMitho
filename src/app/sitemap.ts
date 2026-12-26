import type { MetadataRoute } from "next";
import { getPlaces, getSettings } from "@/lib/data";
import { liquorEnabledOf } from "@/lib/liquor";
import { sendGiftsEnabledOf } from "@/lib/orderConfig";
import { hasMenu } from "@/lib/places";
import { pathIn } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ["", "/food", "/groceries", "/liquor", "/gifts", "/parcel", "/anything", "/about", "/promise", "/partner", "/areas", "/help", "/privacy", "/terms"];
  const places = await getPlaces();
  const settings = await getSettings();
  const liquorOn = liquorEnabledOf(settings);
  // The gifts-from-abroad page is listed only once its switch is on (off by default).
  const sendGiftsOn = sendGiftsEnabledOf(settings);
  const pages = sendGiftsOn ? [...fixed, "/send-gifts-to-dharan"] : fixed;

  /** One address in both languages, each entry naming the other as its alternate. */
  const both = (p: string, changeFrequency: "weekly" | "daily", priority: number): MetadataRoute.Sitemap => {
    const languages = { en: `${SITE_URL}${pathIn("en", p)}`, ne: `${SITE_URL}${pathIn("ne", p)}` };
    return [
      { url: languages.en, changeFrequency, priority, alternates: { languages } },
      { url: languages.ne, changeFrequency, priority, alternates: { languages } },
    ];
  };

  return [
    ...pages.filter((p) => p !== "/liquor" || liquorOn).flatMap((p) => both(p, "weekly", p === "" ? 1 : 0.8)),
    ...places.filter((p) => hasMenu(p) && (liquorOn || p.type !== "liquor")).flatMap((p) => both(`/p/${p.slug}`, "daily", 0.7)),
  ];
}
