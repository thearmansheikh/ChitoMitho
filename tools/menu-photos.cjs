// Turns real dish photos into menu pictures, the same way the Chicken Box photos were made.
//
//   1. Put the original photos (from a phone is fine, JPG/PNG/WebP, up to 15 MB) in:
//        public/images/raw/sam-cafe-restro/     and     public/images/raw/sweet-treats/
//      Name each file after its dish, in small letters with dashes: "Plain Omelette" -> plain-omelette.jpg
//      Run `node tools/menu-photos.cjs --shotlist` to get the exact list of names to shoot.
//   2. node tools/menu-photos.cjs
//      It shrinks each photo to at most 800 px WebP in public/images/menu/<place>/ and writes the SQL
//      that attaches them to the dishes.
//   3. Commit + push (Vercel publishes the pictures), then run the SQL in Supabase.
//
// The originals stay on this PC: public/images/raw/* is git-ignored, only the shrunk copies are published.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const MAX_EDGE = 800; // same limit as the admin uploader (src/lib/image.ts)
const QUALITY = 82;
const PHOTO_EXT = [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"];

const PLACES = [
  { slug: "sam-cafe-restro", name: "SAM Cafe & Restro", csv: "documents/menu-import/sam-cafe-restro.csv" },
  { slug: "sweet-treats", name: "Sweet Treats Dharan", csv: "documents/menu-import/sweet-treats-dharan.csv" },
  { slug: "tiffin-by-saze", name: "Tiffin by Saze", csv: "documents/menu-import/tiffin-by-saze.csv" },
];

/** "Pork Mo: Mo (Steam)" -> "pork-mo-mo-steam" */
const slugOf = (s) =>
  s.toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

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

const rawDir = (slug) => `public/images/raw/${slug}`;
const outDir = (slug) => `public/images/menu/${slug}`;

function shotlist() {
  const header = ["place", "category", "dish", "name the photo", "where to put it"];
  const rowsOf = (list) => {
    const out = [header];
    for (const p of list) for (const r of readCsv(p.csv)) out.push([p.name, r.category, r.name, slugOf(r.name), rawDir(p.slug)]);
    return out;
  };
  const toCsv = (rows) => rows.map((r) => r.map((c) => (/[",]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n") + "\r\n";
  fs.mkdirSync("documents", { recursive: true });
  const all = rowsOf(PLACES);
  fs.writeFileSync("documents/menu-photo-shotlist.csv", toCsv(all));
  console.log(`shot list: documents/menu-photo-shotlist.csv (${all.length - 1} dishes)`);
  // One file per place too, so a single restaurant's list can be printed or sent on its own.
  for (const p of PLACES) {
    const one = rowsOf([p]);
    fs.writeFileSync(`documents/menu-photo-shotlist-${p.slug}.csv`, toCsv(one));
    console.log(`  ${p.name}: documents/menu-photo-shotlist-${p.slug}.csv (${one.length - 1} dishes)`);
  }
  const have = PLACES.map((p) => `${p.name}: ${fs.existsSync(rawDir(p.slug)) ? fs.readdirSync(rawDir(p.slug)).filter((f) => PHOTO_EXT.includes(path.extname(f).toLowerCase())).length : 0} photos waiting`);
  console.log(have.join(" | "));
}

(async () => {
  if (process.argv.includes("--shotlist")) return shotlist();

  let totalDone = 0, totalMissing = 0;
  for (const place of PLACES) {
    const dishes = readCsv(place.csv);
    const bySlug = new Map(dishes.map((d) => [slugOf(d.name), d]));
    const src = rawDir(place.slug);
    const dst = outDir(place.slug);
    const files = fs.existsSync(src) ? fs.readdirSync(src).filter((f) => PHOTO_EXT.includes(path.extname(f).toLowerCase())) : [];

    if (files.length === 0) {
      console.log(`\n${place.name}: no photos yet in ${src}/`);
      console.log(`  ${dishes.length} dishes waiting. Run with --shotlist to get the file names to use.`);
      totalMissing += dishes.length;
      continue;
    }

    fs.mkdirSync(dst, { recursive: true });
    const done = [], unused = [], failed = [];
    for (const f of files) {
      const key = slugOf(path.basename(f, path.extname(f)));
      const dish = bySlug.get(key);
      if (!dish) { unused.push(f); continue; }
      const out = `${dst}/${key}.webp`;
      try {
        const info = await sharp(path.join(src, f)).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(out);
        done.push({ dish: dish.name, key, w: info.width, h: info.height, kb: Math.round(info.size / 1024) });
      } catch (e) {
        failed.push(`${f} (${e.message})`);
      }
    }

    const missing = dishes.filter((d) => !done.some((x) => x.dish === d.name));
    totalDone += done.length;
    totalMissing += missing.length;

    console.log(`\n${place.name}: ${done.length}/${dishes.length} dishes have a photo`);
    const kb = done.reduce((n, x) => n + x.kb, 0);
    if (done.length) console.log(`  written to ${dst}/  (${kb} KB total, largest ${Math.max(...done.map((x) => x.kb))} KB)`);
    if (failed.length) console.log(`  could not read: ${failed.join(", ")}`);
    if (unused.length) console.log(`  files matching no dish (check the name): ${unused.join(", ")}`);
    if (missing.length) console.log(`  still needed: ${missing.map((m) => slugOf(m.name)).join(", ")}`);

    // SQL: fill only the dishes that have no picture yet.
    const sqlPath = `supabase/data/${place.slug}-photos.sql`;
    const sql = `-- Attaches the real dish photos in public/images/menu/${place.slug}/ to the menu.
-- Safe to run again; it only fills items that have no picture yet.
update public.items i set image_url = '/images/menu/${place.slug}/' || v.file || '.webp'
from public.places p, (values
${done.map((d) => `  ('${d.dish.replace(/'/g, "''")}', '${d.key}')`).join(",\n")}
) as v(item, file)
where p.slug = '${place.slug}' and i.place_id = p.id and i.name = v.item and i.image_url is null;

select p.name as place, count(*) filter (where i.image_url is not null) as with_photo, count(*) as dishes
from public.items i join public.places p on p.id = i.place_id
where p.slug = '${place.slug}' group by p.name;
`;
    if (done.length) { fs.writeFileSync(sqlPath, sql); console.log(`  sql: ${sqlPath}`); }
  }

  console.log(`\ntotal: ${totalDone} dishes photographed, ${totalMissing} still to go`);
  if (totalMissing) console.log("next: run `node tools/menu-photos.cjs --shotlist` for the exact photo names still needed");
})();
