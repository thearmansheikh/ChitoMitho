// Fetches an openly licensed (CC0) photograph for a dish from Openverse and saves it as the original,
// ready for tools/menu-photos.cjs to shrink. Records where each photo came from in a credits file.
//
//   node tools/menu-photos-fetch.cjs --place=sam-cafe-restro --dish=chicken-biryani
//   node tools/menu-photos-fetch.cjs --place=sam-cafe-restro --all        (every dish still missing a photo)
//
// Only CC0 is accepted: public domain, usable commercially, no attribution required. Nothing is overwritten.
const fs = require("fs");
const path = require("path");

const PHOTO_EXT = [".jpg", ".jpeg", ".png", ".webp"];
// Dish names that a plain search gets wrong.
const QUERY = {
  "same-meat-lovers": "meat lovers pizza",
  "pork-mo-steam": "momo dumplings steamed",
  "chicken-momo-steam": "momo dumplings",
  "veg-steam-momo": "vegetable momo dumplings",
  "pork-momo-jhol": "momo jhol soup dumplings",
  "chicken-momo-jhol": "momo jhol soup dumplings",
  "veg-momo-jhol": "momo jhol dumplings",
  "lokaliko-makai": "grilled corn on the cob",
  "mustange-aaloo": "potato curry bowl",
  "mushroom-cholla": "mushroom curry",
  "mushroom-cholla ": "mushroom curry",
  "wai-wai-sadeko": "instant noodle snack",
  "chatpate": "chatpate street food",
  "papad-masala": "papadum",
  "pakauda": "pakora fritters",
  "pakauda-paneer": "paneer pakora",
  "chips-chilli": "chilli potato fries",
  "sukuti-fire": "dried meat chilli",
  "sukuti-sadeko": "dried meat salad",
  "pork-special": "pork chilli dish",
  "choila": "choila meat dish",
  "timur-chicken": "chicken timur nepali",
  "kodo-ko-roti": "millet flatbread roti",
  "fapar-ko-roti": "buckwheat flatbread",
  "muesli": "muesli bowl breakfast",
  "omelette": "omelette breakfast",
  "omelette-cheese": "cheese omelette",
  "egg-sunnyside": "fried egg sunny side up",
  "toast-jam": "toast with jam",
  "breakfast-set": "english breakfast plate",
  "breakfast-american": "american breakfast plate",
  "salad-garden": "garden salad plate",
  "salad-fruit": "fruit salad bowl",
  "bento-cake": "bento cake",
  "mini-cake": "small cake",
  "cupcake": "cupcake",
  "cupcake-extra": "decorated cupcake",
  "cake-white-forest": "white forest cake",
  "cake-black-forest": "black forest cake",
  "cake-red-velvet": "red velvet cake",
  "cake-kitkat": "chocolate bar cake",
  "cake-truffle": "chocolate truffle cake",
  "cake-blueberry": "blueberry cake",
  "cake-caramel": "caramel cake",
  "cake-butterscotch": "butterscotch cake",
  "cake-pineapple": "pineapple cake",
  "cake-strawberry": "strawberry cake",
  "cake-vanilla": "vanilla cake",
  "cake-chocolate": "chocolate cake",
  "cake-mocha": "mocha cake",
  "burger-club": "club sandwich burger",
};

const MORE_QUERIES = {"corn-paneer-wrap":"vegetable wrap","fish-finger-wrap":"fish wrap","crunchy-chicken-wrap":"chicken wrap","chicken-hakka-noodles":"chicken noodles","veg-hakka-noodles":"vegetable noodles","pork-hakka-noodles":"pork noodles","egg-hakka-noodles":"egg noodles","mixed-hakka-noodles":"noodles","garden-fresh-salad":"green salad","high-voltage-pork":"pork chops","timur-chicken":"chicken curry","chicken-sadeko":"chicken salad grilled","pork-sadeko":"pork dish","chicken-hot-wings":"chicken wings","pork-chilli":"chilli pork","sausage-fried":"fried sausages","sausage-chilli":"sausage dish","sukuti-sadeko":"dried meat","sukuti-fire":"dried meat chilli","veg-biryani":"vegetable biryani","pork-fried-rice":"fried rice","mixed-fried-rice":"fried rice","club-burger":"burger","margherita":"margherita pizza","funghi":"mushroom pizza","italian":"pizza","paneer-chilli":"paneer","mushroom-cholla":"mushroom dish","peanuts-sadeko":"peanuts snack","wai-wai-sadeko":"noodle snack","chatpate":"street food snack","paneer-pakauda":"paneer fritters","veg-pakauda":"vegetable fritters","french-fries":"french fries","chips-chilli":"potato chilli","plain-omelette":"omelette","sunny-side-up":"fried egg","muesli-bowl":"muesli","kodo-ko-roti":"roti flatbread","fapar-ko-roti":"flatbread","regular-breakfast":"breakfast plate","american-breakfast":"breakfast plate","lokaliko-makai":"corn on the cob","choco-vanilla":"chocolate cake","pineapple":"pineapple cake","black-forest":"black forest cake","white-forest":"cream cake","mocha":"mocha cake","chocolate-cake":"chocolate cake","white-chocolate-cake":"white chocolate cake","kitkat-cake":"chocolate cake slices","chocolate-truffle":"chocolate cake","blueberry-cake":"blueberry cake","mini-cake":"small cake","bento-cake":"cake box","red-velvet-without-cheese-cream":"red velvet cake","red-velvet-with-cheese-cream":"red velvet cake","bento-with-cupcake-normal":"cupcakes","bento-with-cupcake-extra-design":"decorated cupcake"};
// Search terms for the Tiffin by Saze card (their dish names are written in capitals; these read better to a photo search).
const SAZE_QUERY = {"dry-fry-papad":"papadum","peanut-sadheko":"peanut snack","veg-pakoda":"vegetable pakora","masala-papad":"papadum","crispy-corn":"fried corn","mustang-alu":"potato curry bowl","onion-pakoda":"onion bhaji","paneer-pakoda":"paneer pakora","paneer-chilly":"chilli paneer","paneer-tikka":"paneer tikka","tandoori-wings":"tandoori chicken","chicken-seekh-kebab":"seekh kebab","tandoori-chicken-half":"tandoori chicken","tandoori-chicken-full":"tandoori chicken","wings-fry-per-piece":"fried chicken wings","sausage-fry-3-pcs":"fried sausage","chicken-pakoda":"chicken pakora","chicken-sadheko":"chicken salad grilled","chicken-chilly":"chilli chicken","chicken-drumstick":"chicken drumstick","tumi-jr-chicken":"fried chicken","hot-spicy-wings-6-pcs":"spicy chicken wings","chicken-lolipop":"chicken lollipop","grilled-chicken":"grilled chicken","chicken-basket":"fried chicken","buffalo-wings":"buffalo wings","korean-wings-6-pcs":"korean fried chicken","chicken-tikka":"chicken tikka","fish-and-chips":"fish and chips","grilled-whole-fish":"grilled fish","veg-biriyani":"vegetable biryani","chicken-dum-biriyani":"chicken biryani","paneer-biriyani":"paneer biryani","sukhi-roti":"roti flatbread","tandoori-roti":"tandoori roti","rumali-roti":"rumali roti","plain-naan":"naan bread","butter-naan":"butter naan","garlic-naan":"garlic naan","butter-garlic-naan":"garlic naan","masala-kulcha":"kulcha bread","paneer-kulcha":"stuffed kulcha","dal-fry":"dal fry","mix-veg-curry":"vegetable curry","dal-makhani":"dal makhani","sahi-paneer":"shahi paneer","butter-paneer-masala":"paneer butter masala","kadhai-paneer":"kadai paneer","paneer-tikka-masala":"paneer tikka masala","chicken-masala":"chicken curry","butter-chicken-masala":"butter chicken","kadhai-chicken":"chicken curry","chicken-do-pyaza":"chicken curry","hyderabadi-green-chicken":"green chicken curry","chicken-tikka-masala":"chicken tikka masala","ristretto":"espresso coffee","espresso":"espresso","doppio":"espresso shot","americano":"americano coffee","lungo":"espresso coffee","cappuccino":"cappuccino","latte":"latte coffee","flat-white":"flat white coffee","macchiato":"macchiato","caramel-macchiato":"caramel macchiato","affogato":"affogato","mocha-madness":"mocha coffee","iced-americano":"iced coffee","iced-latte":"iced latte","iced-mocha":"iced mocha","iced-cappuccino":"iced coffee","flavoured-latte-vanilla-caramel-honey":"vanilla latte","oreo-kitkat-chocolate-caramel":"chocolate frappe","mint-kiwi-blueberry-strawberry-lime":"lemonade drink","virgin-mojito":"virgin mojito","virgin-kiwi-mojito":"kiwi mojito","virgin-strawberry-mojito":"strawberry mojito","oreo-kitkat-milkshake":"oreo milkshake","vanilla-chocolate-caramel-strawberry-milkshake":"chocolate milkshake","vanilla-chocolate-caramel-strawberry-smoothie":"fruit smoothie","coke-fanta-sprite-250ml":"cola glass","coke-fanta-sprite-1-5l":"cola bottle","coke-fanta-sprite-2-25l":"cola bottle","peach-lemon-iced-tea":"iced tea","lemon-soda-sprite":"lemonade soda","masala-coke":"cola drink","hot-lemon":"hot lemon tea","hot-lemon-w-honey":"honey lemon tea","hot-lemon-honey-ginger":"ginger lemon tea","peach-tea":"peach iced tea","lemon-tea":"lemon tea","hot-chocolate":"hot chocolate","plain-lassi":"lassi","sweet-lassi":"sweet lassi","banana-lassi":"banana lassi","chocolate-lassi":"lassi","vanilla-lassi":"lassi","strawberry-lassi":"strawberry lassi","summer-sunrise":"orange mocktail","blueberry-latte":"blueberry latte","saze-special-mocktail":"mocktail drink","wildcat-cooler":"fruit mocktail","veg-momo-steam":"momo dumplings steamed","chicken-momo-steam":"momo dumplings","veg-momo-fry":"fried momo dumplings","chicken-momo-fry":"fried momo","veg-momo-kothey":"momo dumplings","chicken-momo-kothey":"momo dumplings","veg-momo-jhol":"momo jhol dumplings","chicken-momo-jhol":"momo jhol soup dumplings","veg-momo-chilly":"chilli momo","chicken-momo-chilly":"chilli momo","veg-noodles":"vegetable noodles","egg-noodles":"egg noodles","chicken-keema-noodles":"chicken noodles","veg-sizzler":"sizzler platter","chicken-sizzler":"sizzling chicken","clear-veg-soup":"clear vegetable soup","mushroom-soup":"mushroom soup","hot-sour-soup-veg":"hot and sour soup","clear-chicken-soup":"clear chicken soup","cream-of-mushroom-soup":"cream of mushroom soup","hot-sour-soup-chicken":"hot and sour soup","cream-of-chicken-soup":"cream of chicken soup","plain-rice":"steamed rice","jeera-rice":"cumin rice","veg-fried-rice":"vegetable fried rice","egg-fried-rice":"egg fried rice","chicken-fried-rice":"chicken fried rice","mix-non-veg-fried-rice":"fried rice","veg-pizza":"vegetable pizza","margherita-pizza":"margherita pizza","mushroom-pizza":"mushroom pizza","cheese-pizza":"cheese pizza","chicken-pizza":"chicken pizza","sausage-pizza":"sausage pizza","paneer-pizza":"paneer pizza","mushroom-chicken-pizza":"chicken mushroom pizza","mix-non-veg-pizza":"meat pizza","chicken-tikka-pizza":"chicken tikka pizza","meat-lover-pizza":"meat lovers pizza","extra-topping-cheese-mushroom-paneer-sausage":"pizza toppings","veg-burger":"vegetable burger","chicken-burger":"chicken burger","grilled-chicken-burger":"grilled chicken burger","sazes-special-burger-chicken":"chicken burger","veg-katti-roll":"kathi roll","chicken-katti-roll":"chicken kathi roll","chicken-shawarma":"chicken shawarma","paneer-shawarma":"paneer shawarma","french-fries":"french fries"};
// The Saze slugs whose first search gave the wrong picture: they are only tried with the other words below.
const RETRY_ALT = new Set(["dry-fry-papad","french-fries","crispy-corn","mustang-alu","onion-pakoda","chicken-seekh-kebab","tandoori-wings","tandoori-chicken-half","sausage-fry-3-pcs","chicken-sadheko","hot-spicy-wings-6-pcs","grilled-chicken","tumi-jr-chicken","veg-biriyani","tandoori-roti","rumali-roti","butter-naan","butter-garlic-naan","dal-fry","mix-veg-curry","chicken-masala","kadhai-chicken","chicken-do-pyaza","hyderabadi-green-chicken","espresso","doppio","lungo","iced-latte","iced-cappuccino","flavoured-latte-vanilla-caramel-honey","vanilla-chocolate-caramel-strawberry-milkshake","coke-fanta-sprite-250ml","coke-fanta-sprite-1-5l","coke-fanta-sprite-2-25l","peach-lemon-iced-tea","masala-coke","hot-lemon-honey-ginger","lemon-tea","plain-lassi","chocolate-lassi","vanilla-lassi","saze-special-mocktail","chicken-momo-steam","veg-momo-fry","chicken-momo-fry","veg-momo-kothey","chicken-momo-kothey","chicken-momo-jhol","chicken-momo-chilly","veg-noodles","chicken-keema-noodles","mushroom-soup","hot-sour-soup-veg","egg-fried-rice","mix-non-veg-fried-rice","veg-pizza","cheese-pizza","chicken-pizza","mushroom-chicken-pizza","extra-topping-cheese-mushroom-paneer-sausage","chicken-burger","sazes-special-burger-chicken"]);
// Second tries for dishes the first search could not fill: other words a photo of the same dish might be titled with.
const ALT_QUERY = {"dry-fry-papad":["papadum","papad","crispy papad"],"crispy-corn":["fried corn","corn kernels","sweet corn snacks"],"mustang-alu":["potato curry","aloo curry"],"onion-pakoda":["onion pakora","onion fritters","pakora"],"paneer-pakoda":["paneer pakora","paneer fritters","pakora"],"paneer-chilly":["chilli paneer","paneer chilli"],"french-fries":["french fries","fries"],"tandoori-wings":["tandoori chicken","grilled chicken wings","chicken wings"],"chicken-seekh-kebab":["seekh kebab","kebab"],"sausage-fry-3-pcs":["fried sausage","sausages"],"chicken-pakoda":["chicken pakora","pakora"],"chicken-sadheko":["chicken salad","choila"],"tumi-jr-chicken":["fried chicken"],"hot-spicy-wings-6-pcs":["spicy chicken wings","chicken wings"],"grilled-chicken":["grilled chicken","roast chicken"],"buffalo-wings":["buffalo wings","chicken wings"],"veg-biriyani":["vegetable biryani","veg biryani"],"paneer-biriyani":["paneer biryani","biryani"],"tandoori-roti":["tandoori roti","roti"],"rumali-roti":["rumali roti","roti"],"butter-naan":["butter naan","naan"],"butter-garlic-naan":["garlic naan","naan"],"masala-kulcha":["kulcha","masala kulcha"],"paneer-kulcha":["paneer kulcha","kulcha"],"dal-fry":["dal fry","dal"],"mix-veg-curry":["vegetable curry","mixed vegetables"],"dal-makhani":["dal makhani","lentil curry"],"sahi-paneer":["shahi paneer","paneer curry"],"chicken-masala":["chicken curry","chicken masala"],"kadhai-chicken":["kadai chicken","chicken curry"],"chicken-do-pyaza":["chicken curry"],"hyderabadi-green-chicken":["green chicken curry","chicken curry"],"chicken-tikka-masala":["chicken tikka masala","chicken curry"],"espresso":["espresso","espresso cup","coffee cup"],"doppio":["espresso","double espresso"],"lungo":["espresso","coffee cup"],"macchiato":["macchiato","coffee cup"],"caramel-macchiato":["caramel coffee","macchiato"],"flat-white":["flat white","coffee cup"],"affogato":["affogato","ice cream coffee"],"mocha-madness":["mocha","chocolate coffee"],"iced-latte":["iced latte","iced coffee"],"iced-mocha":["iced mocha","iced coffee"],"iced-cappuccino":["iced coffee","cappuccino"],"flavoured-latte-vanilla-caramel-honey":["vanilla latte","latte"],"virgin-kiwi-mojito":["mojito","kiwi drink"],"virgin-strawberry-mojito":["mojito","strawberry drink"],"vanilla-chocolate-caramel-strawberry-milkshake":["milkshake","chocolate milkshake"],"coke-fanta-sprite-250ml":["cola glass","soft drink","soda glass"],"coke-fanta-sprite-1-5l":["cola bottle","soft drink bottle"],"coke-fanta-sprite-2-25l":["cola bottle","soft drink bottle"],"peach-lemon-iced-tea":["iced tea","peach tea"],"lemon-soda-sprite":["lemon soda","lemonade"],"masala-coke":["cola glass","cola drink"],"hot-lemon-honey-ginger":["ginger lemon tea","lemon tea"],"peach-tea":["peach tea","tea cup"],"lemon-tea":["lemon tea","tea cup"],"plain-lassi":["lassi","yogurt drink","mango lassi"],"sweet-lassi":["lassi","yogurt drink","mango lassi"],"banana-lassi":["lassi","banana smoothie"],"chocolate-lassi":["lassi","chocolate drink"],"vanilla-lassi":["lassi","yogurt drink"],"strawberry-lassi":["lassi","strawberry drink"],"blueberry-latte":["blueberry latte","latte"],"saze-special-mocktail":["mocktail","cocktail glass"],"veg-momo-fry":["fried momo","fried dumplings"],"veg-momo-kothey":["momo","dumplings"],"chicken-momo-steam":["steamed momo","momo"],"chicken-momo-fry":["fried momo","fried dumplings"],"chicken-momo-jhol":["jhol momo","momo soup"],"chicken-momo-kothey":["momo","dumplings"],"chicken-momo-chilly":["chilli momo","momo"],"veg-noodles":["vegetable noodles","noodles"],"chicken-keema-noodles":["chicken noodles","noodles"],"veg-sizzler":["sizzler","vegetable platter"],"mushroom-soup":["mushroom soup"],"hot-sour-soup-veg":["hot and sour soup","vegetable soup"],"egg-fried-rice":["egg fried rice","fried rice"],"jeera-rice":["cumin rice","jeera rice","rice"],"mix-non-veg-fried-rice":["fried rice","mixed fried rice"],"veg-pizza":["vegetable pizza","veggie pizza"],"cheese-pizza":["cheese pizza"],"chicken-pizza":["chicken pizza"],"mushroom-chicken-pizza":["chicken mushroom pizza","pizza"],"extra-topping-cheese-mushroom-paneer-sausage":["pizza toppings","cheese pizza"],"chicken-burger":["chicken burger"],"sazes-special-burger-chicken":["chicken burger","burger"],"veg-katti-roll":["kathi roll","veg roll"],"chicken-katti-roll":["chicken kathi roll","wrap roll"],"paneer-shawarma":["shawarma","paneer wrap"]};
const slugToWords = (s) => s.replace(/-/g, " ").trim();

// Photos seen and rejected: a pizza is not "Sausage Boiled", a rice thali is not "Nepali Salad".
// Listed here so no later run quietly puts them back.
const REJECTED = new Set(["sausage-boiled", "nepali-salad", "vanilla", "chocolate-vanilla", "strawberry", "butterscotch", "cake-truffle", "italian", "french-fries", "crispy-corn", "mustang-alu", "paneer-pakoda", "tandoori-wings", "chicken-seekh-kebab", "sausage-fry-3-pcs", "chicken-sadheko", "grilled-chicken", "veg-biriyani", "paneer-biriyani", "masala-kulcha", "dal-fry", "mix-veg-curry", "dal-makhani", "chicken-masala", "kadhai-chicken", "chicken-do-pyaza", "hyderabadi-green-chicken", "espresso", "flat-white", "affogato", "mocha-madness", "coke-fanta-sprite-250ml", "peach-lemon-iced-tea", "masala-coke", "lemon-tea", "banana-lassi", "chocolate-lassi", "veg-momo-kothey", "chicken-momo-chilly", "veg-noodles", "chicken-keema-noodles", "veg-sizzler", "mushroom-soup", "jeera-rice", "egg-fried-rice", "veg-pizza", "cheese-pizza", "extra-topping-cheese-mushroom-paneer-sausage"]);
const rawDir = (place) => `public/images/raw/${place}`;
const CREDITS = "documents/menu-photo-credits.csv";

function readCsv(p) {
  return fs.readFileSync(p, "utf8").trim().split(/\r?\n/).slice(1).map((line) => {
    const cells = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) { const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { cells.push(cur); cur = ""; } else cur += ch; }
    cells.push(cur);
    return { category: cells[0], name: cells[1] };
  });
}
const slugOf = (s) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const PLACES = { "sam-cafe-restro": "documents/menu-import/sam-cafe-restro.csv", "sweet-treats": "documents/menu-import/sweet-treats-dharan.csv", "tiffin-by-saze": "documents/menu-import/tiffin-by-saze.csv" };

// WordPress Photo Directory: every photo there is CC0, and its API has no 10-a-day search cap.
// (Openverse allows 10 anonymous searches a day; Wikimedia Commons search was refusing requests.)
const strip = (x) => String(x || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")
  .replace(/&hellip;/g, "…").replace(/&amp;/g, "&").replace(/&#8217;/g, "’").replace(/&#8211;/g, "–").trim();

async function search(term) {
  const url = "https://wordpress.org/photos/wp-json/wp/v2/photos?search=" + encodeURIComponent(term) + "&per_page=50&_embed=author";
  const res = await fetch(url, { headers: { "User-Agent": "chitto-mitho-menu/1.0 (menu photos)" } });
  if (!res.ok) throw new Error("search failed " + res.status);
  const json = await res.json();
  return (Array.isArray(json) ? json : []).map((p) => {
    const thumb = p["photo-thumbnail-url"] || "";
    return {
      width: 1200, height: 900, provider: "wordpress",
      creator: (p._embedded && p._embedded.author && p._embedded.author[0] && p._embedded.author[0].name) || "",
      title: strip(p.title && p.title.rendered),
      license: "cc0",
      url: thumb.replace(/-d+xd+(?=.w+$)/, ""),
      thumbnail: thumb,
      foreign_landing_url: p.link || "",
      mediaId: p.featured_media,
      tags: [{ name: strip(p.content && p.content.rendered) }],
    };
  }).filter((r) => r.creator && r.title && r.url);
}

/** Ask for the 1024 px copy: the originals are phone-sized and can be 10 MB each. */
async function sizedUrl(cand) {
  if (!cand.mediaId) return cand.url;
  try {
    const r = await fetch("https://wordpress.org/photos/wp-json/wp/v2/media/" + cand.mediaId, { headers: { "User-Agent": "chitto-mitho-menu/1.0 (menu photos)" } });
    if (!r.ok) return cand.url;
    const m = await r.json();
    const sz = (m.media_details && m.media_details.sizes) || {};
    return (sz.large && sz.large.source_url) || (sz.medium_large && sz.medium_large.source_url) || m.source_url || cand.url;
  } catch { return cand.url; }
}

/** Source pages already used for this place, so two dishes never end up with the same picture. */
function usedLandingUrls(place) {
  if (!fs.existsSync(CREDITS)) return new Set();
  const out = new Set();
  for (const l of fs.readFileSync(CREDITS, "utf8").trim().split(/\r?\n/).slice(1)) {
    const c = []; let cur = "", q = false;
    for (let i = 0; i < l.length; i++) { const ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { c.push(cur); cur = ""; } else cur += ch; }
    c.push(cur);
    if (c[0] === place) out.add(c[6]);
  }
  return out;
}

async function grab(slug, place) {
  if (REJECTED.has(slug)) { console.log(`${slug}: marked as rejected, left empty`); return "none"; }
  const dir = rawDir(place);
  fs.mkdirSync(dir, { recursive: true });
  const existing = PHOTO_EXT.map((e) => path.join(dir, slug + e)).find((p) => fs.existsSync(p));
  if (existing) { console.log(`${slug}: already has a photo, skipped`); return "skipped"; }

  const first = QUERY[slug] || SAZE_QUERY[slug] || MORE_QUERIES[slug] || slugToWords(slug);
  const terms = RETRY_ALT.has(slug) ? (ALT_QUERY[slug] || []) : [first, ...(ALT_QUERY[slug] || [])];
  const used = usedLandingUrls(place);
  // Stopped words like "with" and "steam" would match anything, so they are ignored in the accuracy check.
  const STOP = new Set(["with", "without", "and", "the", "of", "extra", "normal", "design", "steam", "jhol", "fresh"]);

  let res = null, pick = null, termUsed = null, viaThumb = false;
  for (const term of terms) {
    let results = [];
    try { results = await search(term); } catch (e) { console.log(`${slug}: search failed for "${term}" (${e.message})`); break; }
    // Accuracy guard: the photo own title or description must name something in the dish.
    const words = term.toLowerCase().split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    // Whole words only: "lassi" must not match "classical".
    const titleWords = (r) => (r.title || "").toLowerCase().split(/[^a-z]+/);
    const pool = results.filter((r) => !used.has(r.foreign_landing_url) && titleWords(r).some((w) => words.includes(w)));
    if (!pool.length) continue;
    const pick0 = pool.sort((a, b) => {
      const score = (r) => (r.width > r.height ? 2 : 0) + Math.min(2, Math.round(r.width / 1600));
      return score(b) - score(a);
    });
    for (const cand of pick0.slice(0, 4)) {
      for (let attempt = 0; attempt < 3 && !res; attempt++) {
        try {
          const direct = await sizedUrl(cand);
          const r = await fetch(direct, { headers: { "User-Agent": "chitto-mitho-menu/1.0 (menu photos)" } });
          if (r.ok) { res = r; pick = cand; break; }
          if (r.status !== 429 && r.status >= 400 && r.status < 500) break;
        } catch { /* network wobble: pause and retry */ }
        await new Promise((r2) => setTimeout(r2, 2500 * (attempt + 1)));
      }
      if (res) break;
      try {
        const t = await fetch(cand.thumbnail, { headers: { "User-Agent": "chitto-mitho-menu/1.0 (menu photos)" } });
        if (t.ok) { res = t; pick = cand; viaThumb = true; break; }
      } catch { /* keep looking */ }
    }
    if (res) { termUsed = term; break; }
  }

  if (!res) { console.log(`${slug}: nothing suitable — left empty`); return "none"; }
  const type = (res.headers.get("content-type") || "").split(";")[0];
  if (!/^image\//.test(type)) { console.log(`${slug}: not an image (${type})`); return "failed"; }
  const buf = Buffer.from(await res.arrayBuffer());
  const ext = type === "image/png" ? ".png" : type === "image/webp" ? ".webp" : ".jpg";
  fs.writeFileSync(path.join(dir, slug + ext), buf);
  const credits = fs.existsSync(CREDITS) ? fs.readFileSync(CREDITS, "utf8") : "place,dish,searched for,photo title,creator,licence,source page\n";
  fs.writeFileSync(CREDITS, credits + [place, slug, termUsed, pick.title, pick.creator, pick.license, pick.foreign_landing_url]
    .map((c) => (/[",]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",") + "\r\n");
  if (viaThumb) console.log(`${slug}: using resized copy`);
  console.log(`${slug}: ${Math.round(buf.length / 1024)} KB from ${pick.provider} — "${pick.title}" by ${pick.creator} (${pick.license}) [${termUsed}]`);
  return "ok";
}

(async () => {
  const place = (process.argv.find((a) => a.startsWith("--place=")) || "").slice(8);
  const dish = (process.argv.find((a) => a.startsWith("--dish=")) || "").slice(7);
  if (!PLACES[place]) { console.error("use --place=sam-cafe-restro, --place=sweet-treats or --place=tiffin-by-saze"); process.exit(1); }

  if (dish) { await grab(dish, place); return; }

  const dishes = readCsv(PLACES[place]).map((d) => slugOf(d.name));
  const dir = rawDir(place);
  const have = new Set(fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => path.basename(f, path.extname(f))) : []);
  const missing = dishes.filter((d) => !have.has(d));
  console.log(`${place}: ${dishes.length} dishes, ${dishes.length - missing.length} already have a photo, fetching ${missing.length}`);
  let ok = 0, none = 0;
  for (const d of missing) {
    let r = "failed";
    try { r = await grab(d, place); } catch (e) { console.log(`${d}: error ${e.message}`); }
    if (r === "ok") ok++; else if (r === "none") none++;
    await new Promise((r2) => setTimeout(r2, 2500)); // be kind to the public API (151 dishes in one run)
  }
  console.log(`fetched ${ok}, nothing suitable ${none}`);
})();
