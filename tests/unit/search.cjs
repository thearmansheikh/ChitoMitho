// Unit tests for menu search: what each typed word finds, in what order, and what is never kept.
// No browser, no network.  Run: npm run test:unit
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "cm-unit-search-"));
spawnSync(process.execPath, [path.join(root, "node_modules/typescript/bin/tsc"), path.join(root, "src/lib/search.ts"), "--outDir", out, "--module", "commonjs", "--target", "es2022", "--skipLibCheck"], { cwd: root, encoding: "utf8" });
const found = [path.join(out, "src/lib/search.js"), path.join(out, "search.js")].find((p) => fs.existsSync(p));
if (!found) { console.error("Could not compile src/lib/search.ts"); process.exit(2); }
const { prepareSearch, searchPrepared, hasMatches, looksPersonal, normalise, stem, withinOne } = require(found);

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (cond ? "" : "  -> " + extra)); };

// Real menu names from the live database (a sample across all four places that sell).
const ITEMS = [
  { name: "Chocolate Cake", nameNe: "चकलेट केक", place: "Sweet Treats", placeNe: "स्विट ट्रिट्स" },
  { name: "Bento Cake", nameNe: "बेन्टो केक", place: "Sweet Treats", placeNe: "स्विट ट्रिट्स" },
  { name: "KitKat Cake", nameNe: "किटक्याट केक", place: "Sweet Treats", placeNe: "स्विट ट्रिट्स" },
  { name: "Pancake", nameNe: "प्यानकेक", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "VEG MOMO - KOTHEY", nameNe: "भेज म:म - कोथे", place: "Saze Restro", placeNe: "साजे रेस्ट्रो" },
  { name: "CHICKEN MOMO - STEAM", nameNe: "चिकन म:म - स्टिम", place: "Saze Restro", placeNe: "साजे रेस्ट्रो" },
  { name: "Pork Mo Steam", nameNe: "पोर्क म:म स्टिम", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "Chicken Momo steam", nameNe: "चिकन म:म स्टिम", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "PANEER BIRIYANI", nameNe: "पनिर बिर्यानी", place: "Saze Restro", placeNe: "साजे रेस्ट्रो" },
  { name: "Veg Biryani", nameNe: "भेज बिर्यानी", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "Chicken Pizza", nameNe: "चिकन पिज्जा", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "CHICKEN PIZZA", nameNe: "चिकन पिज्जा", place: "Saze Restro", placeNe: "साजे रेस्ट्रो" },
  { name: "Chicken Zinger Burger", nameNe: "चिकन जिंगर बर्गर", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "Veg Hakka Noodles", nameNe: "भेज हक्का नुडल्स", place: "SAM Cafe Restro", placeNe: "सेम क्याफे" },
  { name: "Combo 1", nameNe: "कम्बो १", place: "The Chicken Box", placeNe: "द चिकन बक्स" },
];

const fields = (i) => ({ name: i.name, nameNe: i.nameNe, place: i.place, placeNe: i.placeNe });
const prepared = prepareSearch(ITEMS, fields);
const names = (q) => searchPrepared(prepared, q).map((x) => x.name);

// ---- the searches named in the plan ----
{
  const r = names("cake");
  ok("'cake' finds the real cakes", ["Bento Cake", "Chocolate Cake", "KitKat Cake"].every((n) => r.includes(n)), JSON.stringify(r));
  ok("'cake' puts every real cake above Pancake", r[r.length - 1] === "Pancake" && r.indexOf("Bento Cake") < r.indexOf("Pancake"), JSON.stringify(r));
  ok("'cake' does not list momo or pizza", !r.some((n) => /momo|pizza|biryani|burger/i.test(n)), JSON.stringify(r));
}
{
  const r = names("momos");
  ok("'momos' finds momo items", r.length >= 4, JSON.stringify(r));
  ok("'momos' finds 'Pork Mo Steam'", r.includes("Pork Mo Steam"), JSON.stringify(r));
  ok("'momos' and 'momo' give the same items", JSON.stringify(names("momo")) === JSON.stringify(names("momos")), JSON.stringify([names("momo"), names("momos")]));
}
{
  const r = names("मोमो");
  ok("'मोमो' (Nepali) finds the Nepali-named momo items", r.includes("VEG MOMO - KOTHEY") && r.includes("Pork Mo Steam"), JSON.stringify(r));
}
{
  const r = names("chocolate cake");
  ok("'chocolate cake' finds Chocolate Cake first", r[0] === "Chocolate Cake", JSON.stringify(r));
  ok("'chocolate cake' does not bring up unrelated cakes", !r.includes("Pancake"), JSON.stringify(r));
}
{
  const r = names("biriyani");
  ok("'biriyani' (the other spelling) finds every biryani", r.includes("PANEER BIRIYANI") && r.includes("Veg Biryani"), JSON.stringify(r));
}
{
  const r = names("chicken pizza");
  ok("'chicken pizza' finds both Chicken Pizzas", r.filter((n) => /chicken pizza/i.test(n)).length === 2, JSON.stringify(r));
  ok("'chicken pizza' does not list Veg Biryani", !r.some((n) => /biryani/i.test(n)), JSON.stringify(r));
}
{
  const r = names("burgur");
  ok("'burgur' (one letter wrong) finds the burger", r.includes("Chicken Zinger Burger"), JSON.stringify(r));
}
{
  ok("a word that does not exist finds nothing", names("zzzzqqq").length === 0, JSON.stringify(names("zzzzqqq")));
  ok("hasMatches agrees when there is nothing", hasMatches(prepared, "zzzzqqq") === false);
  ok("hasMatches agrees when there is something", hasMatches(prepared, "cake") === true);
}
// ---- the other rules ----
{
  ok("capitals and punctuation do not matter", JSON.stringify(names("CHICKEN,  pizza!")) === JSON.stringify(names("chicken pizza")));
  ok("the words can come in any order", names("pizza chicken").includes("Chicken Pizza"));
  ok("a shop name finds its dishes", names("sweet treats").includes("Bento Cake"), JSON.stringify(names("sweet treats")));
  ok("a Nepali name is found from the English keyboard too", names("chicken momo steam").includes("Chicken Momo steam"));
  ok("'choc' finds chocolate without a typo", names("choc").includes("Chocolate Cake"), JSON.stringify(names("choc")));
  ok("'noodle' finds chowmein-style noodles", names("noodle").includes("Veg Hakka Noodles"));
  ok("'chowmein' finds the noodles (synonym)", names("chowmein").includes("Veg Hakka Noodles"), JSON.stringify(names("chowmein")));
  ok("'alu' family: a search for 'aloo' does not crash with no items", Array.isArray(names("aloo")));
}
// ---- pieces ----
{
  ok("normalise: punctuation to spaces, lower case", normalise("VEG  MOMO - Steam!") === "veg momo steam", normalise("VEG  MOMO - Steam!"));
  ok("normalise keeps Nepali as it is", normalise("भेज म:म") === "भेज म म", normalise("भेज म:म"));
  ok("stem: momos -> momo, cakes -> cake, fries -> fry", stem("momos") === "momo" && stem("cakes") === "cake" && stem("fries") === "fry");
  ok("stem leaves short words and lassi alone", stem("alu") === "alu" && stem("lassi") === "lassi");
  ok("withinOne: burgur ~ burger", withinOne("burgur", "burger") === true);
  ok("withinOne: burger ~ biryani is too far", withinOne("burger", "biryani") === false);
}
// ---- what is never kept ----
{
  ok("a 10-digit phone number is dropped", looksPersonal("9812345678") === true);
  ok("a phone with spaces is still dropped", looksPersonal("+977 98 1234 5678") === true);
  ok("an email is dropped", looksPersonal("someone@example.com") === true);
  ok("an ordinary failed search is kept", looksPersonal("sushi") === false);
  ok("a short dish with a number is kept", looksPersonal("Combo 1") === false);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
