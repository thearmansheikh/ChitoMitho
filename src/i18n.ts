import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, LOCALE_COOKIE, locales, type Locale } from "./lib/locale";
import { BRAND_NE, BRAND_NE_IN_MESSAGES } from "./lib/config";

/** Put the shop's Nepali name (lib/config.ts) into every Nepali message, so it is spelled one way everywhere. */
function withBrand(value: unknown): unknown {
  if (typeof value === "string") return value.split(BRAND_NE_IN_MESSAGES).join(BRAND_NE);
  if (Array.isArray(value)) return value.map(withBrand);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withBrand(v)]));
  }
  return value;
}

export default getRequestConfig(async () => {
  // A Nepali address (/ne/..., rewritten by src/proxy.ts) always renders Nepali, whatever the cookie says.
  // Any other address keeps the old cookie behaviour so the language button still works everywhere.
  const fromPath = (await headers()).get("x-locale");
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: Locale = fromPath === "ne" ? "ne" : locales.includes(c as Locale) ? (c as Locale) : defaultLocale;
  const messages = (await import(`../messages/${locale}.json`)).default;
  return {
    locale,
    timeZone: "Asia/Kathmandu",
    messages: locale === "ne" ? (withBrand(messages) as typeof messages) : messages,
  };
});
