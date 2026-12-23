// The printed menu for Saze Restro (first listed as Tiffin by Saze) (5 card photos: IMG_5006-5010 in documents/menu-import).
// Every name and price is as printed on the card. Where one printed line carried two or three prices
// (sizes, half/full, milkshake/smoothie) it is split into one item per price, named the way the card
// words them. Nepali names are transliterations, like the other three menus.
// Run: node tools/tiffin-by-saze-menu.cjs  ->  writes the CSV and supabase/migrations/0025_tiffin_by_saze_menu.sql
const fs = require("fs");
const path = require("path");

const PLACE = "saze-restro";
const TANDOORI_NOTE = "TANDOORI ITEMS TAKE TIME TO PREPARE!";

// [category, nepali, [[name, price, nepali, description?], ...]]
const MENU = [
  ["Veg-Starters", "भेज स्टार्टर", [
    ["DRY/FRY PAPAD", 100, "ड्राइ/फ्राइ पापड"],
    ["PEANUT SADHEKO", 170, "बदाम सदेको"],
    ["VEG PAKODA", 190, "भेज पकौडा"],
    ["FRENCH FRIES", 190, "फ्रेन्च फ्राइज"],
    ["MASALA PAPAD", 230, "मसला पापड"],
    ["CRISPY CORN", 240, "क्रिस्पी कर्न"],
    ["MUSTANG ALU", 265, "मुस्ताङ आलु"],
    ["ONION PAKODA", 300, "प्याज पकौडा"],
    ["PANEER PAKODA", 320, "पनिर पकौडा"],
    ["PANEER CHILLY", 340, "पनिर चिली"],
    ["PANEER TIKKA", 550, "पनिर टिक्का"],
  ]],
  ["Tandoor Item", "तन्दूरी आइटम", [
    ["TANDOORI WINGS", 420, "तन्दूरी विंग्स", TANDOORI_NOTE],
    ["CHICKEN SEEKH KEBAB", 485, "चिकन सिख कबाब", TANDOORI_NOTE],
    ["TANDOORI CHICKEN (HALF)", 650, "तन्दूरी चिकन (हाफ)", TANDOORI_NOTE],
    ["TANDOORI CHICKEN (FULL)", 1150, "तन्दूरी चिकन (फुल)", TANDOORI_NOTE],
  ]],
  ["Non Veg-Starters", "नन भेज स्टार्टर", [
    ["WINGS FRY (PER PIECE)", 170, "विंग्स फ्राइ (प्रति पिस)"],
    ["SAUSAGE FRY (3 pcs)", 220, "ससेज फ्राइ (३ पिस)"],
    ["CHICKEN PAKODA", 295, "चिकन पकौडा"],
    ["CHICKEN SADHEKO", 300, "चिकन सदेको"],
    ["CHICKEN CHILLY", 315, "चिकन चिली"],
    ["CHICKEN DRUMSTICK", 320, "चिकन ड्रमस्टिक"],
    ["TUMI-JR CHICKEN", 345, "तुमी-जेआर चिकन"],
    ["HOT & SPICY WINGS (6 pcs)", 410, "हट एन्ड स्पाइसी विंग्स (६ पिस)"],
    ["CHICKEN LOLIPOP", 420, "चिकन लोलीपप"],
    ["GRILLED CHICKEN", 420, "ग्रिल्ड चिकन"],
    ["CHICKEN BASKET", 450, "चिकन बास्केट"],
    ["BUFFALO WINGS", 450, "बफेलो विंग्स"],
    ["KOREAN WINGS (6 pcs)", 470, "कोरियन विंग्स (६ पिस)"],
    ["CHICKEN TIKKA", 485, "चिकन टिक्का"],
    ["FISH AND CHIPS", 520, "फिस एन्ड चिप्स"],
    ["GRILLED WHOLE FISH", 980, "ग्रिल्ड होल फिस"],
  ]],
  ["Biriyani", "बिर्यानी", [
    ["VEG BIRIYANI", 300, "भेज बिर्यानी"],
    ["CHICKEN DUM BIRIYANI", 380, "चिकन दम बिर्यानी"],
    ["PANEER BIRIYANI", 380, "पनिर बिर्यानी"],
  ]],
  ["Naan/Roti", "नान/रोटी", [
    ["SUKHI ROTI", 50, "सुखी रोटी"],
    ["TANDOORI ROTI", 65, "तन्दूरी रोटी"],
    ["RUMALI ROTI", 90, "रुमाली रोटी"],
    ["PLAIN NAAN", 90, "प्लेन नान"],
    ["BUTTER NAAN", 100, "बटर नान"],
    ["GARLIC NAAN", 110, "गार्लिक नान"],
    ["BUTTER GARLIC NAAN", 110, "बटर गार्लिक नान"],
    ["MASALA KULCHA", 165, "मसला कुल्चा"],
    ["PANEER KULCHA", 245, "पनिर कुल्चा"],
  ]],
  ["Veg Curry", "भेज करी", [
    ["DAL FRY", 300, "दाल फ्राइ"],
    ["MIX VEG CURRY", 320, "मिक्स भेज करी"],
    ["DAL MAKHANI", 450, "दाल मखनी"],
    ["SAHI PANEER", 480, "शाही पनिर"],
    ["BUTTER PANEER MASALA", 500, "बटर पनिर मसला"],
    ["KADHAI PANEER", 550, "कढाई पनिर"],
    ["PANEER TIKKA MASALA", 550, "पनिर टिक्का मसला"],
  ]],
  ["Non Veg Curry", "नन भेज करी", [
    ["CHICKEN MASALA", 425, "चिकन मसला"],
    ["BUTTER CHICKEN MASALA", 450, "बटर चिकन मसला"],
    ["KADHAI CHICKEN", 450, "कढाई चिकन"],
    ["CHICKEN DO PYAZA", 480, "चिकन दो प्याजा"],
    ["HYDERABADI GREEN CHICKEN", 490, "हैदराबादी ग्रिन चिकन"],
    ["CHICKEN TIKKA MASALA", 550, "चिकन टिक्का मसला"],
  ]],
  ["Classic Coffee", "क्लासिक कफी", [
    ["RISTRETTO", 90, "रिस्ट्रेटो"],
    ["ESPRESSO", 90, "एस्प्रेसो"],
    ["DOPPIO", 90, "डोपियो"],
    ["AMERICANO", 90, "अमेरिकानो"],
    ["LUNGO", 90, "लुङ्गो"],
    ["CAPPUCCINO", 150, "क्यापुचिनो"],
    ["LATTE", 150, "लाटे"],
    ["FLAT WHITE", 150, "फ्लाट ह्वाइट"],
    ["MACCHIATO", 150, "माकियाटो"],
    ["CARAMEL MACCHIATO", 220, "कारामेल माकियाटो"],
    ["AFFOGATO", 150, "अफोगाटो"],
    ["MOCHA MADNESS", 220, "मोका म्याड्नेस"],
  ]],
  ["Iced Coffee", "आइस्ड कफी", [
    ["ICED AMERICANO", 120, "आइस्ड अमेरिकानो"],
    ["ICED LATTE", 160, "आइस्ड लाटे"],
    ["ICED MOCHA", 160, "आइस्ड मोका"],
    ["ICED CAPPUCCINO", 160, "आइस्ड क्यापुचिनो"],
    ["FLAVOURED LATTE (VANILLA/CARAMEL/HONEY)", 160, "फ्लेभर्ड लाटे (भेनिला/कारामेल/हनी)"],
  ]],
  ["Frappe", "फ्रापे", [
    ["Oreo/Kitkat/Chocolate/Caramel", 250, "ओरियो/किटक्याट/चकलेट/कारामेल"],
  ]],
  ["Refreshers", "रिफ्रेसर", [
    ["MINT/KIWI/BLUEBERRY [STRAWBERRY LIME]", 190, "मिन्ट/किवी/ब्लुबेरी [स्ट्रबेरी लाइम]"],
    ["VIRGIN MOJITO", 240, "भर्जिन मोजिटो"],
    ["VIRGIN KIWI MOJITO", 270, "भर्जिन किवी मोजिटो"],
    ["VIRGIN STRAWBERRY MOJITO", 270, "भर्जिन स्ट्रबेरी मोजिटो"],
  ]],
  ["Smoothie/Milkshake", "स्मुथी/मिल्कसेक", [
    ["OREO/KITKAT MILKSHAKE", 240, "ओरियो/किटक्याट मिल्कसेक"],
    ["VANILLA/CHOCOLATE/CARAMEL/STRAWBERRY MILKSHAKE", 240, "भेनिला/चकलेट/कारामेल/स्ट्रबेरी मिल्कसेक"],
    ["VANILLA/CHOCOLATE/CARAMEL/STRAWBERRY SMOOTHIE", 250, "भेनिला/चकलेट/कारामेल/स्ट्रबेरी स्मुथी"],
  ]],
  ["Soft Drinks", "सफ्ट ड्रिंक्स", [
    ["COKE/FANTA/SPRITE - 250ML", 70, "कोक/फान्टा/स्प्राइट - २५० एमएल"],
    ["COKE/FANTA/SPRITE - 1.5L", 230, "कोक/फान्टा/स्प्राइट - १.५ लिटर"],
    ["COKE/FANTA/SPRITE - 2.25L", 330, "कोक/फान्टा/स्प्राइट - २.२५ लिटर"],
    ["PEACH/LEMON ICED TEA", 180, "पिच/लेमन आइस्ड टी"],
    ["LEMON SODA/SPRITE", 90, "लेमन सोडा/स्प्राइट"],
    ["MASALA COKE", 90, "मसला कोक"],
  ]],
  ["Hot Beverage", "हट बेभरेज", [
    ["HOT LEMON", 90, "हट लेमन"],
    ["HOT LEMON W/ HONEY", 150, "हट लेमन विथ हनी"],
    ["HOT LEMON HONEY & GINGER", 170, "हट लेमन हनी एन्ड जिङ्गर"],
    ["PEACH TEA", 90, "पिच टी"],
    ["LEMON TEA", 90, "लेमन टी"],
    ["HOT CHOCOLATE", 220, "हट चकलेट"],
  ]],
  ["Lassi", "लस्सी", [
    ["PLAIN LASSI", 140, "प्लेन लस्सी"],
    ["SWEET LASSI", 150, "स्वीट लस्सी"],
    ["BANANA LASSI", 175, "बनाना लस्सी"],
    ["CHOCOLATE LASSI", 185, "चकलेट लस्सी"],
    ["VANILLA LASSI", 185, "भेनिला लस्सी"],
    ["STRAWBERRY LASSI", 185, "स्ट्रबेरी लस्सी"],
  ]],
  ["Saze Special", "साजे स्पेशल", [
    ["SUMMER SUNRISE", 240, "समर सनराइज"],
    ["BLUEBERRY LATTE", 250, "ब्लुबेरी लाटे"],
    ["SAZE SPECIAL MOCKTAIL", 350, "साजे स्पेशल मक्टेल"],
    ["WILDCAT COOLER", 290, "वाइल्डक्याट कुलर"],
  ]],
  ["MoMo", "म:म", [
    ["VEG MOMO - STEAM", 140, "भेज म:म - स्टिम"],
    ["CHICKEN MOMO - STEAM", 170, "चिकन म:म - स्टिम"],
    ["VEG MOMO - FRY", 160, "भेज म:म - फ्राइ"],
    ["CHICKEN MOMO - FRY", 200, "चिकन म:म - फ्राइ"],
    ["VEG MOMO - KOTHEY", 170, "भेज म:म - कोथे"],
    ["CHICKEN MOMO - KOTHEY", 210, "चिकन म:म - कोथे"],
    ["VEG MOMO - JHOL", 180, "भेज म:म - झोल"],
    ["CHICKEN MOMO - JHOL", 220, "चिकन म:म - झोल"],
    ["VEG MOMO - CHILLY", 200, "भेज म:म - चिली"],
    ["CHICKEN MOMO - CHILLY", 235, "चिकन म:म - चिली"],
  ]],
  ["Noodles", "नुडल्स", [
    ["VEG NOODLES", 160, "भेज नुडल्स"],
    ["EGG NOODLES", 170, "एग नुडल्स"],
    ["CHICKEN KEEMA NOODLES", 200, "चिकन किमा नुडल्स"],
  ]],
  ["Sizzler", "सिजलर", [
    ["VEG SIZZLER", 520, "भेज सिजलर"],
    ["CHICKEN SIZZLER", 690, "चिकन सिजलर"],
  ]],
  ["Soup", "सुप", [
    ["CLEAR VEG SOUP", 150, "क्लियर भेज सुप"],
    ["MUSHROOM SOUP", 180, "मसरुम सुप"],
    ["HOT & SOUR SOUP (VEG)", 200, "हट एन्ड साउर सुप (भेज)"],
    ["CLEAR CHICKEN SOUP", 200, "क्लियर चिकन सुप"],
    ["CREAM OF MUSHROOM SOUP", 220, "क्रिम अफ मसरुम सुप"],
    ["HOT & SOUR SOUP (CHICKEN)", 250, "हट एन्ड साउर सुप (चिकन)"],
    ["CREAM OF CHICKEN SOUP", 250, "क्रिम अफ चिकन सुप"],
  ]],
  ["Rice", "राइस", [
    ["PLAIN RICE", 100, "प्लेन राइस"],
    ["JEERA RICE", 120, "जिरा राइस"],
    ["VEG FRIED RICE", 160, "भेज फ्राइड राइस"],
    ["EGG FRIED RICE", 170, "एग फ्राइड राइस"],
    ["CHICKEN FRIED RICE", 200, "चिकन फ्राइड राइस"],
    ["MIX NON VEG FRIED RICE", 250, "मिक्स नन भेज फ्राइड राइस"],
  ]],
  ["Pizza", "पिज्जा", [
    ["VEG PIZZA", 380, "भेज पिज्जा"],
    ["MARGHERITA PIZZA", 400, "मार्गेरिटा पिज्जा"],
    ["MUSHROOM PIZZA", 425, "मसरुम पिज्जा"],
    ["CHEESE PIZZA", 450, "चिज पिज्जा"],
    ["CHICKEN PIZZA", 480, "चिकन पिज्जा"],
    ["SAUSAGE PIZZA", 500, "ससेज पिज्जा"],
    ["PANEER PIZZA", 500, "पनिर पिज्जा"],
    ["MUSHROOM CHICKEN PIZZA", 520, "मसरुम चिकन पिज्जा"],
    ["MIX NON VEG PIZZA", 500, "मिक्स नन भेज पिज्जा"],
    ["CHICKEN TIKKA PIZZA", 550, "चिकन टिक्का पिज्जा"],
    ["MEAT LOVER PIZZA", 580, "मिट लभर पिज्जा"],
    ["EXTRA TOPPING (CHEESE/MUSHROOM/PANEER/SAUSAGE)", 150, "एक्स्ट्रा टपिङ (चिज/मसरुम/पनिर/ससेज)"],
  ]],
  ["Burger", "बर्गर", [
    ["VEG BURGER", 220, "भेज बर्गर"],
    ["CHICKEN BURGER", 250, "चिकन बर्गर"],
    ["GRILLED CHICKEN BURGER", 350, "ग्रिल्ड चिकन बर्गर"],
    ["SAZE'S SPECIAL BURGER (CHICKEN)", 370, "साजेज स्पेशल बर्गर (चिकन)"],
  ]],
  ["Rolls/Shawarma", "रोल्स/शवार्मा", [
    ["VEG KATTI ROLL", 200, "भेज कट्टी रोल"],
    ["CHICKEN KATTI ROLL", 260, "चिकन कट्टी रोल"],
    ["CHICKEN SHAWARMA", 290, "चिकन शवार्मा"],
    ["PANEER SHAWARMA", 320, "पनिर शवार्मा"],
  ]],
];

const flat = [];
let order = 0;
for (const [cat, catNe, items] of MENU) for (const [name, price, ne, desc] of items) flat.push({ cat, catNe, name, price, ne, desc: desc || null, order: ++order });

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const csvCell = (s) => (/[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);

const csv = ["Category,Name,Price,Nepali name,Description", ...flat.map((r) => [r.cat, r.name, r.price, r.ne, r.desc ?? ""].map(csvCell).join(","))].join("\n") + "\n";

const out = [];
out.push("-- Loads the printed menu for Saze Restro (5 card photos) into the live database.");
out.push("-- Paste this whole file into Supabase > SQL Editor and press Run, once.");
out.push("-- Safe to run again: it only adds categories and items that are not there yet, and changes nothing else.");
out.push(`-- Prices and names are exactly as printed on the card (${MENU.length} categories, ${flat.length} items).`);
out.push("-- A printed line with two or three prices is one item per price: sizes, half/full, milkshake/smoothie.");
out.push("");
out.push("-- 1. Categories");
out.push("insert into public.categories (place_id, name, name_ne, sort_order)");
out.push("select p.id, v.name, v.name_ne, v.sort_order");
out.push("from public.places p");
out.push("cross join (values");
out.push(MENU.map(([name, ne], i) => `  (${q(name)}, ${q(ne)}, ${i + 1})`).join(",\n"));
out.push(") as v(name, name_ne, sort_order)");
out.push(`where p.slug = ${q(PLACE)}`);
out.push("  and not exists (select 1 from public.categories x where x.place_id = p.id and lower(x.name) = lower(v.name));");
out.push("");
out.push("-- 2. Items (name, Nepali name and price exactly as on the card)");
out.push("insert into public.items (place_id, category_id, name, name_ne, description, price_npr, is_available, sort_order)");
out.push("select p.id, c.id, v.name, v.name_ne, v.description, v.price, true, v.sort_order");
out.push("from public.places p");
out.push("cross join (values");
out.push(
  flat
    .map((r) => `  (${q(r.cat)}, ${q(r.name)}, ${q(r.ne)}, ${r.desc === null ? "null::text" : q(r.desc)}, ${r.price}, ${r.order})`)
    .join(",\n")
);
out.push(") as v(category, name, name_ne, description, price, sort_order)");
out.push("left join public.categories c on c.place_id = p.id and lower(c.name) = lower(v.category)");
out.push(`where p.slug = ${q(PLACE)}`);
out.push("  and not exists (select 1 from public.items x where x.place_id = p.id and lower(x.name) = lower(v.name));");
out.push("");
out.push("-- 3. Check the result");
out.push("select pl.name as place, count(distinct c.id) as categories, count(distinct i.id) as items,");
out.push("       min(i.price_npr) as cheapest, max(i.price_npr) as dearest");
out.push("from public.places pl");
out.push("left join public.categories c on c.place_id = pl.id");
out.push("left join public.items i on i.place_id = pl.id");
out.push(`where pl.slug = ${q(PLACE)}`);
out.push("group by pl.name;");
out.push("");

const root = path.join(__dirname, "..");
fs.writeFileSync(path.join(root, "documents/menu-import/saze-restro.csv"), csv);
fs.writeFileSync(path.join(root, "supabase/migrations/0025_tiffin_by_saze_menu.sql"), out.join("\n"));
console.log(`categories ${MENU.length}, items ${flat.length}`);
