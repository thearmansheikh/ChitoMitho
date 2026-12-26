import type { Metadata } from "next";
import { SITE_URL } from "./site";

const BRAND = "Chitto Mitho";
/** The Nepali brand name, used in Nepali page titles. */
const NE_BRAND = "छिटो मिठो";
/** The picture shown when a link to the site is shared (WhatsApp, Facebook, Messenger...). */
export const DEFAULT_OG_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: "Chitto Mitho – Your everyday delivery partner" };

export interface PageMetaInput {
  /** The page title without the brand. The layout adds " | Chitto Mitho". Keep it under about 45 characters. */
  title: string;
  /** One or two sentences for search results and shared links, 70 to 160 characters. */
  description: string;
  /** The page's own address, starting with "/". "" is the home page. */
  path: string;
  /** A picture for shared links. Defaults to the site picture. */
  image?: string | null;
  /** Ask search engines to leave this page out. */
  noindex?: boolean;
  /** Use the title exactly as written, with the brand added once here (for the home page, which the layout title template does not reach). */
  absolute?: boolean;
  /** Which language this copy is in: "ne" means the page is being shown at /ne/... */
  locale?: "en" | "ne";
}

/** The address of a page in the other language: English at /food, Nepali at /ne/food, the home page / and /ne. */
export function pathIn(locale: "en" | "ne", path: string): string {
  if (locale === "en") return path || "/";
  return path ? `/ne${path}` : "/ne";
}

/**
 * Everything a page needs for search engines and shared links, built from one source so the browser-tab title,
 * the search-result title and the shared-link title (Open Graph and Twitter) are always the same words.
 * Each language version points its canonical at itself, and the pair points at each other with hreflang
 * (x-default is English). A page left out of the index (noindex) carries no hreflang pair.
 */
export function pageMeta({ title, description, path, image, noindex = false, absolute = false, locale = "en" }: PageMetaInput): Metadata {
  const ne = locale === "ne";
  const brand = ne ? NE_BRAND : BRAND;
  const full = `${title} | ${brand}`;
  const images = image ? [{ url: image }] : [DEFAULT_OG_IMAGE];
  const self = pathIn(locale, path);
  return {
    // Nepali pages carry their own brand name in the tab title, so the layout template (English brand) is bypassed.
    title: absolute || ne ? { absolute: full } : title,
    description,
    alternates: noindex
      ? { canonical: self }
      : {
          canonical: self,
          languages: {
            en: `${SITE_URL}${pathIn("en", path)}`,
            ne: `${SITE_URL}${pathIn("ne", path)}`,
            "x-default": `${SITE_URL}${pathIn("en", path)}`,
          },
        },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: { type: "website", siteName: BRAND, locale: ne ? "ne_NP" : "en_NP", url: `${SITE_URL}${self}`, title: full, description, images },
    twitter: { card: "summary_large_image", title: full, description, images: images.map((i) => i.url) },
  };
}
