# Final test report

Website tested: **https://www.chittomitho.com**  
Run: 2026-12-26 18:34 UTC  
Result: **18 of 26 checks groups passed**

| # | What is checked | Language | Plan task | Result | Checks |
| --- | --- | --- | --- | --- | --- |
| 1 | Unit tests: WhatsApp message and link, opening hours (5 time zones), places, images, menu import, website address | - | 1-15 | ✅ PASS | 478 checks, 5/5 zones |
| 2 | Typecheck (TypeScript) | - | all | ✅ PASS | clean |
| 3 | Lint (ESLint) | - | all | ✅ PASS | clean |
| 4 | Customer journey: home > food > café > basket > details > WhatsApp message (passed on the second try) | English | 1, 2 | ✅ PASS | 38/38 |
| 5 | Customer journey: home > food > café > basket > details > WhatsApp message | नेपाली | 1, 2 | ❌ FAIL | crashed |
| 6 | WhatsApp link: opens a filled chat on Android, iPhone, desktop; header/bar/footer buttons never blank | - | 1 | ✅ PASS | 72/72 |
| 7 | Address section: ward, tole, house, landmark, charge note | - | 2 | ❌ FAIL | 25/26 |
| 8 | Forms: parcel, anything, gifts, partner (required marks, errors, messages) | English | 2 | ✅ PASS | 33/33 |
| 9 | Forms: parcel, anything, gifts, partner (required marks, errors, messages) | नेपाली | 2 | ✅ PASS | 33/33 |
| 10 | Gifts, parcel and order-anything details | - | 2 | ❌ FAIL | crashed |
| 11 | Menu text: spelling, unit, price spacing | English | 3, 4 | ❌ FAIL | 14/17 |
| 12 | Menu text: spelling, unit, price spacing | नेपाली | 3, 4 | ❌ FAIL | 10/17 |
| 13 | No 'Loading' placeholder text in server HTML | - | 5 | ✅ PASS | 32/32 |
| 14 | Contact and social labels, alt text on images | - | 6 | ✅ PASS | 198/198 |
| 15 | Partner logos link somewhere real; 'Menu coming soon' | English | 7 | ✅ PASS | 31/31 |
| 16 | Partner logos link somewhere real; 'Menu coming soon' | नेपाली | 7 | ❌ FAIL | 21/26 |
| 17 | Groceries, gifts, liquor sections; 18+ gate; empty sections | English | 10 | ✅ PASS | 14/14 |
| 18 | Groceries, gifts, liquor sections; 18+ gate; empty sections | नेपाली | 10 | ✅ PASS | 14/14 |
| 19 | Language toggle, <html lang>, remembered, names fall back to English | - | 11 | ❌ FAIL | 13/15 |
| 20 | Nepali audit: no untranslated English on any page or pop-up | - | 11 | ❌ FAIL | 29/30 |
| 21 | Open / Closed at 09:59, 10:00, 21:59, 22:00 + order for later | English | 12 | ✅ PASS | 33/33 |
| 22 | Open / Closed at 09:59, 10:00, 21:59, 22:00 + order for later | नेपाली | 12 | ✅ PASS | 33/33 |
| 23 | Edge cases: closed shop, laptop layout, groceries list, liquor | - | 12, 13 | ✅ PASS | 16/16 |
| 24 | SEO: titles, descriptions, share previews, JSON-LD, robots, sitemap | - | 14 | ✅ PASS | 408/408 |
| 25 | Accessibility: h1, names, contrast, single controls, accordion, chips (4 screen sizes) (passed on the second try) | English | 13 | ✅ PASS | 503/503 |
| 26 | Accessibility: h1, names, contrast, single controls, accordion, chips (4 screen sizes) | नेपाली | 13 | ✅ PASS | 503/503 |

## Failures

- **customer-journey [ne]**: PASS Food page lists The Chicken Box | PASS Demo cafés are gone from the food list | TEST CRASHED: Waiting for selector `button[aria-label$=': Combo 1']` failed: Waiting failed: 15000ms exceeded
- **address-section**: FAIL Choosing BPKIHS shows that delivery there is Rs. 50  -> do you want it?
- **gift-parcel-anything**: FAIL The bouquet has an Add button
- **menu-text [en]**: FAIL Groceries: Rice shows its unit apart from the name and the price; FAIL Groceries: the rice item is under 'Rice, Dal & Grains'  -> ["How grocery ordering works","Three quick questions"]; FAIL Groceries: in the basket (and the WhatsApp message) the line reads 'Rice 5 kg'
- **menu-text [ne]**: FAIL Chicken Box: ten combos are named Combo 1 to Combo 10  -> []; FAIL Chicken Box: Combo 4 reads as name, description, price (then the Add button, apart); FAIL Chicken Box: the special bucket is described in plain capitals; FAIL Groceries: Rice shows its unit apart from the name and the price; FAIL Groceries: the rice item is under 'Rice, Dal & Grains'  -> ["किराना अर्डर कसरी हुन्छ","तीन छोटा प्रश्न"]; FAIL Groceries: in the basket (and the WhatsApp message) the line reads 'Rice 5 kg'; FAIL Food search: combos are found by name
- **partners [ne]**: FAIL /p/the-chicken-box: opens a real page (with a menu)  -> 200 h1="द चिकेन बक्स" wa=[]; FAIL /p/sweet-treats: opens a real page (with a menu)  -> 200 h1="स्वीट ट्रिट्स" wa=[]; FAIL /p/sam-cafe-restro: opens a real page (with a menu)  -> 200 h1="साम क्याफे एन्ड रेस्ट्रो" wa=[]; FAIL /p/saze-restro: opens a real page (with a menu)  -> 200 h1="साजे रेस्ट्रो" wa=[]; FAIL Gifts: Sweet Treats has a menu of its own now, so it is not labelled coming-soon
- **language-toggle**: FAIL Place with no Nepali name (Anzee's Cafe & Bakery) falls back to English, not blank  -> धरानमा खाना डेलिभरी; FAIL Menu items with no Nepali name show their English name (nothing is blank)  -> गृहपृष्ठ
- **nepali-audit**: FAIL Nepali: the review screen has no untranslated English (the order message itself is checked separately)  -> [text in pre.max-h-[46vh]] "🛵 नयाँ अर्डर – चित्
