// Builds one picture showing every fetched dish photo with the dish name and the photo's own title,
// so a human can spot the wrong ones in a single glance. Written to documents/menu-photo-review.png
// Usage: node tools/menu-photo-sheet.cjs [sam-cafe-restro|sweet-treats]
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const place = process.argv[2] || "sam-cafe-restro";
const rawDir = `public/images/raw/${place}`;
const CREDITS = "documents/menu-photo-credits.csv";
const OUT = `documents/menu-photo-review-${place}.png`;
const CELL = 200, LABEL = 38, COLS = 5;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cut = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + "…" : String(s));

(async () => {
  const rows = fs.existsSync(CREDITS)
    ? fs.readFileSync(CREDITS, "utf8").trim().split(/\r?\n/).slice(1).map((l) => {
        const c = []; let cur = "", q = false;
        for (let i = 0; i < l.length; i++) { const ch = l[i];
          if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
          else if (ch === '"') q = true; else if (ch === ",") { c.push(cur); cur = ""; } else cur += ch; }
        c.push(cur);
        return { place: c[0], dish: c[1], term: c[2], title: c[3], creator: c[4], licence: c[5], page: c[6] };
      }).filter((r) => r.place === place)
    : [];

  const files = fs.existsSync(rawDir) ? fs.readdirSync(rawDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)) : [];
  const tiles = [];
  for (const f of files) {
    const slug = path.basename(f, path.extname(f));
    const row = rows.find((r) => r.dish === slug);
    tiles.push({ slug, file: path.join(rawDir, f), title: row ? row.title : "(no record)", creator: row ? row.creator : "" });
  }
  if (!tiles.length) { console.log(`no photos in ${rawDir}`); return; }

  const layers = [];
  const height = Math.ceil(tiles.length / COLS) * (CELL + LABEL);
  for (const [i, t] of tiles.entries()) {
    const left = (i % COLS) * CELL, top = Math.floor(i / COLS) * (CELL + LABEL);
    const thumb = await sharp(t.file).resize(CELL, CELL, { fit: "cover" }).png().toBuffer();
    layers.push({ input: thumb, left, top });
    const label = `<svg width="${CELL}" height="${LABEL}"><rect width="${CELL}" height="${LABEL}" fill="#0f172a"/><text x="8" y="15" font-family="Segoe UI, Arial" font-size="12" font-weight="600" fill="#fff">${esc(cut(t.slug, 26))}</text><text x="8" y="31" font-family="Segoe UI, Arial" font-size="10" fill="#9fb0c2">${esc(cut(t.title, 34))}</text></svg>`;
    layers.push({ input: Buffer.from(label), left, top: top + CELL });
  }
  await sharp({ create: { width: COLS * CELL, height, channels: 3, background: "#eef2f7" } }).composite(layers).png().toFile(OUT);
  console.log(`${tiles.length} photos -> ${OUT}`);
})();
