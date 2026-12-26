# Final test report

Website tested: **https://www.chittomitho.com**  
Run: 2026-12-26 19:07 UTC  
Result: **23 of 26 checks groups passed**

| # | What is checked | Language | Plan task | Result | Checks |
| --- | --- | --- | --- | --- | --- |
| 1 | Unit tests: WhatsApp message and link, opening hours (5 time zones), places, images, menu import, website address | - | 1-15 | ✅ PASS | 478 checks, 5/5 zones |
| 2 | Typecheck (TypeScript) | - | all | ✅ PASS | clean |
| 3 | Lint (ESLint) | - | all | ✅ PASS | clean |
| 4 | Customer journey: home > food > café > basket > details > WhatsApp message | English | 1, 2 | ✅ PASS | 38/38 |
| 5 | Customer journey: home > food > café > basket > details > WhatsApp message | नेपाली | 1, 2 | ✅ PASS | 38/38 |
| 6 | WhatsApp link: opens a filled chat on Android, iPhone, desktop; header/bar/footer buttons never blank | - | 1 | ✅ PASS | 72/72 |
| 7 | Address section: ward, tole, house, landmark, charge note (passed on the second try) | - | 2 | ✅ PASS | 26/26 |
| 8 | Forms: parcel, anything, gifts, partner (required marks, errors, messages) | English | 2 | ✅ PASS | 33/33 |
| 9 | Forms: parcel, anything, gifts, partner (required marks, errors, messages) | नेपाली | 2 | ✅ PASS | 33/33 |
| 10 | Gifts, parcel and order-anything details | - | 2 | ❌ FAIL | crashed |
| 11 | Menu text: spelling, unit, price spacing | English | 3, 4 | ❌ FAIL | 14/17 |
| 12 | Menu text: spelling, unit, price spacing | नेपाली | 3, 4 | ❌ FAIL | 14/17 |
| 13 | No 'Loading' placeholder text in server HTML | - | 5 | ✅ PASS | 32/32 |
| 14 | Contact and social labels, alt text on images | - | 6 | ✅ PASS | 198/198 |
| 15 | Partner logos link somewhere real; 'Menu coming soon' | English | 7 | ✅ PASS | 31/31 |
| 16 | Partner logos link somewhere real; 'Menu coming soon' | नेपाली | 7 | ✅ PASS | 26/26 |
| 17 | Groceries, gifts, liquor sections; 18+ gate; empty sections | English | 10 | ✅ PASS | 14/14 |
| 18 | Groceries, gifts, liquor sections; 18+ gate; empty sections | नेपाली | 10 | ✅ PASS | 14/14 |
| 19 | Language toggle, <html lang>, remembered, names fall back to English | - | 11 | ✅ PASS | 15/15 |
| 20 | Nepali audit: no untranslated English on any page or pop-up | - | 11 | ✅ PASS | 30/30 |
| 21 | Open / Closed at 09:59, 10:00, 21:59, 22:00 + order for later | English | 12 | ✅ PASS | 33/33 |
| 22 | Open / Closed at 09:59, 10:00, 21:59, 22:00 + order for later | नेपाली | 12 | ✅ PASS | 33/33 |
| 23 | Edge cases: closed shop, laptop layout, groceries list, liquor | - | 12, 13 | ✅ PASS | 16/16 |
| 24 | SEO: titles, descriptions, share previews, JSON-LD, robots, sitemap | - | 14 | ✅ PASS | 408/408 |
| 25 | Accessibility: h1, names, contrast, single controls, accordion, chips (4 screen sizes) | English | 13 | ✅ PASS | 503/503 |
| 26 | Accessibility: h1, names, contrast, single controls, accordion, chips (4 screen sizes) | नेपाली | 13 | ✅ PASS | 503/503 |

## Failures

- **gift-parcel-anything**: FAIL The bouquet has an Add button
- **menu-text [en]**: FAIL Groceries: Rice shows its unit apart from the name and the price; FAIL Groceries: the rice item is under 'Rice, Dal & Grains'  -> ["How grocery ordering works","Three quick questions"]; FAIL Groceries: in the basket (and the WhatsApp message) the line reads 'Rice 5 kg'
- **menu-text [ne]**: FAIL Groceries: Rice shows its unit apart from the name and the price; FAIL Groceries: the rice item is under 'Rice, Dal & Grains'  -> ["किराना अर्डर कसरी हुन्छ","तीन छोटा प्रश्न"]; FAIL Groceries: in the basket (and the WhatsApp message) the line reads 'Rice 5 kg'
