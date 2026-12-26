import type { Metadata } from "next";
import { headers } from "next/headers";
import { pageMeta } from "./seo";

export type LocalMeta = { title: string; description: string; image?: string | null; noindex?: boolean; absolute?: boolean };

/**
 * The Nepali title and description of every fixed page, by its English address. The English wording stays
 * in each page file where it always was; this table is what /ne/... shows instead.
 */
export const NE_META: Record<string, { title: string; description: string }> = {
  "": {
    title: "धरानमा डेलिभरी: खाना, किराना, उपहार",
    description: "खाना, किराना, उपहार र फूल, पार्सल र जहाँबाट जे चाहिए पनि अर्डर गर्नुहोस्। धरान, इटहरी र विराटनगरमा डेलिभरी। बिहान १० बजेदेखि राति १० बजेसम्म।",
  },
  "/food": {
    title: "धरानमा खाना डेलिभरी",
    description: "धरानका क्याफे र रेस्टुरेन्टबाट अर्डर गर्नुहोस्। म:म, बर्गर, कफी र धेरै कुरा तपाईंको ढोकामै। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/groceries": {
    title: "धरानमा किराना डेलिभरी",
    description: "धरान, इटहरी र विराटनगरमा किराना र तरकारी अर्डर गर्नुहोस्, वा आफ्नै सामानको सूची लेख्नुहोस्। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/gifts": {
    title: "धरानमा उपहार र फूल डेलिभरी",
    description: "धरानमा गुच्छा, केक र उपहार तपाईंले छानेको दिन र समयमा, कार्ड सन्देशसहित पठाउनुहोस्। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/parcel": {
    title: "धरानमा पार्सल पिकअप र ड्रप",
    description: "धरानभरि जहाँबाट पनि पार्सल उठाएर पुर्‍याउँछौं। साइज छान्नुहोस् र व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/anything": {
    title: "जहाँबाट जे पनि अर्डर गर्नुहोस्",
    description: "के चाहियो र कहाँबाट किन्ने भन्नुहोस् — औषधि, चार्जर, केक वा बजारको सामान। हामी तपाईंका लागि ल्याइदिन्छौं।",
  },
  "/about": {
    title: "हाम्रो बारेमा र सम्पर्क",
    description: "छिटो मिठो धरान, नेपालको दैनिक डेलिभरी सेवा हो। खुल्ने समय, फोन, व्हाट्सएप, टिकटक र इन्स्टाग्राम।",
  },
  "/promise": {
    title: "हाम्रो डेलिभरी वाचा",
    description: "व्हाट्सएपमा पक्का गरिएको डेलिभरी शुल्क, ढोकामै नगद वा QR, गोप्य विवरण, र केही गडबड भए के गर्ने।",
  },
  "/partner": {
    title: "हामीसँग साझेदार हुनुहोस्",
    description: "आफ्नो क्याफे, रेस्टुरेन्ट वा पसल छिटो मिठोमा सूचीकृत गर्नुहोस्, वा राइडरका रूपमा आवेदन दिनुहोस्। व्हाट्सएपमा विवरण पठाउनुहोस्।",
  },
  "/areas": {
    title: "डेलिभरी क्षेत्र: धरान, इटहरी, विराटनगर",
    description: "छिटो मिठो धरान र वरपरका क्षेत्रमा, इटहरी र विराटनगरसहित डेलिभरी गर्छ। कहाँ डेलिभरी हुन्छ र शुल्क कसरी गणना हुन्छ हेर्नुहोस्।",
  },
  "/help": {
    title: "सहयोग: अर्डर कसरी हुन्छ",
    description: "व्हाट्सएपमा अर्डर, डेलिभरी शुल्क, भुक्तानी, खुल्ने समय, क्षेत्र र समस्याबारे छोटो जवाफ। छिटो मिठो, धरान।",
  },
  "/privacy": {
    title: "गोपनीयता",
    description: "यो वेबसाइटले तपाईंको जानकारीमा के गर्छ, सरल शब्दमा।",
  },
  "/terms": {
    title: "सेवाका सर्तहरू",
    description: "छिटो मिठो डेलिभरी सेवा प्रयोग गर्दाका सर्तहरू, सरल शब्दमा।",
  },
  "/basket": {
    title: "तपाईंको बास्केट",
    description: "तपाईंको बास्केट। सामान जाँच्नुहोस् र व्हाट्सएपमा अर्डर पठाउनुहोस्।",
  },
  "/liquor": {
    title: "धरानमा रक्सी डेलिभरी (१८+)",
    description: "धरानमा १८ वर्ष वा माथिका लागि बियर, वाइन र स्पिरिट डेलिभरी। ढोकामै परिचयपत्र जाँचिन्छ। व्हाट्सएपमा अर्डर।",
  },
  "/food/momo": {
    title: "धरानमा ममो डेलिभरी",
    description: "धरानका क्याफेबाट स्टिम, कोथे, फ्राइ, झोल र चिली ममो — मूल्यसहित एकै ठाउँमा। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/food/pizza": {
    title: "धरानमा पिज्जा डेलिभरी",
    description: "चिज, चिकन, पनिर, मशरुम, ससेज र मार्गरिटा पिज्जा धरानका क्याफेबाट तपाईंको ढोकामै। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/food/burger": {
    title: "धरानमा बर्गर डेलिभरी",
    description: "चिकन, जिङ्गर, भेज र पनिर बर्गर धरानका क्याफेबाट तपाईंको ढोकामै। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/food/cake": {
    title: "धरानमा केक डेलिभरी",
    description: "स्वीट ट्रिट्सका चकलेट, ब्ल्याक फरेस्ट, ब्लुबेरी र बेन्टो केक, तपाईंले छानेको दिनमा। व्हाट्सएपमा अर्डर गर्नुहोस्।",
  },
  "/areas/dharan": {
    title: "धरानमा डेलिभरी",
    description: "धरानभित्रका वडा र टोलमा खाना, किराना, केक र पार्सल डेलिभरी। डेलिभरी शुल्क र समय व्हाट्सएपमा पक्का गरिन्छ।",
  },
  "/areas/itahari": {
    title: "इटहरीमा डेलिभरी",
    description: "धरानबाट इटहरीसम्म खाना, किराना, उपहार र पार्सल डेलिभरी। शुल्क दूरी र अर्डरअनुसार, व्हाट्सएपमा पक्का गरिन्छ।",
  },
  "/areas/biratnagar": {
    title: "विराटनगरमा डेलिभरी",
    description: "धरानबाट विराटनगरसम्म खाना, किराना, उपहार र पार्सल डेलिभरी। शुल्क दूरी र अर्डरअनुसार, व्हाट्सएपमा पक्का गरिन्छ।",
  },
  "/liquor-off": {
    title: "रक्सी डेलिभरी: छिट्टै आउँदैछ",
    description: "धरानमा रक्सी डेलिभरी छिट्टै सुरु हुँदैछ। अहिले हामी रक्सी डेलिभरी गर्दैनौं — पछि फेरि हेर्नुहोस्। खाना, किराना र उपहार व्हाट्सएपमा।",
  },
  "/send-gifts-to-dharan": {
    title: "विदेशबाट धरानमा उपहार पठाउनुहोस्",
    description: "संसारको जुनसुकै ठाउँबाट धरानमा परिवारलाई केक, फूल वा उपहार पठाउनुहोस्। नेपालमा डेलिभरीमा भुक्तानी; डेलिभरी व्हाट्सएपमा पक्का गरिन्छ।",
  },
};

/** True when this request is the Nepali version of a page (an address under /ne, rewritten by src/proxy.ts). */
export async function isNepaliPage(): Promise<boolean> {
  return (await headers()).get("x-locale") === "ne";
}

/**
 * Page metadata in the language of the address: English at /food, Nepali at /ne/food with its own title and
 * description, a canonical pointing at itself and the hreflang pair. `ne` overrides the table for a page
 * whose Nepali wording depends on the data (a shop page; liquor on or off).
 */
export async function localizedMeta(path: string, en: LocalMeta, ne?: { title: string; description: string }): Promise<Metadata> {
  const pageIsNe = await isNepaliPage();
  const copy = pageIsNe ? ne ?? NE_META[path] : undefined;
  if (pageIsNe && copy) return pageMeta({ ...en, ...copy, path, locale: "ne" });
  return pageMeta({ ...en, path });
}
