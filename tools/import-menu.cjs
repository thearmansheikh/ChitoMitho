// One-off: loads a menu CSV into a place through the admin API (the same path /admin/import uses).
// Signs in with the team's admin account, checks it really is an admin, then adds categories and items.
// Never prints the password or token. Nothing is deleted or overwritten.
// Usage: NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… SB_ADMIN_EMAIL=… SB_ADMIN_PASS=… node import.cjs <slug> <csv>
const fs = require("fs");
const path = require("path");
const { parseMenu } = require("./menuImport.js");

const URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const EMAIL = process.env.SB_ADMIN_EMAIL;
const PASS = process.env.SB_ADMIN_PASS;
const [slug, csvArg] = process.argv.slice(2);
if (!URL || !ANON || !EMAIL || !PASS || !slug || !csvArg) {
  console.error("missing input (needs URL, anon key, admin email+password, slug, csv path)");
  process.exit(1);
}
const norm = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();

async function call(pathName, { method = "GET", body, token = ANON, prefer } = {}) {
  const res = await fetch(`${URL}${pathName}`, {
    method,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${pathName} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

(async () => {
  // 1. Sign in as the team member.
  const auth = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email: EMAIL, password: PASS } });
  const token = auth.access_token;
  console.log("signed in:", auth.user.email);

  // 2. Prove the account is in the admins table (RLS shows only their own row).
  const me = await call("/rest/v1/admins?select=user_id", { token });
  if (!me.length) { console.error("STOP: this account is not an admin."); process.exit(2); }
  console.log("admin confirmed");

  // 3. The place.
  const places = await call(`/rest/v1/places?select=id,name&slug=eq.${encodeURIComponent(slug)}`);
  if (!places.length) { console.error("STOP: no place with slug", slug); process.exit(3); }
  const place = places[0];
  console.log("place:", place.name, place.id);

  // 4. What is already there.
  const existingCats = await call(`/rest/v1/categories?select=id,name,sort_order&place_id=eq.${place.id}`, { token });
  const existingItems = await call(`/rest/v1/items?select=id,name,price_npr&place_id=eq.${place.id}`, { token });
  console.log("before: categories =", existingCats.length, "items =", existingItems.length);

  // 5. Parse the CSV with the app's own importer.
  const parsed = parseMenu(fs.readFileSync(csvArg, "utf8"));
  const rows = parsed.rows.filter((r) => !r.error);
  if (rows.length !== parsed.rows.length) {
    console.error("STOP: the CSV has rows the parser rejected"); process.exit(4);
  }
  console.log("csv rows:", rows.length);

  // 6. Any item already on the place with a different price? Then stop rather than guess.
  const byName = new Map(existingItems.map((i) => [norm(i.name), i]));
  const clashes = rows.filter((r) => byName.has(norm(r.name)) && Number(byName.get(norm(r.name)).price_npr) !== r.price);
  if (clashes.length) {
    console.error("STOP: these exist with a different price:", clashes.map((c) => `${c.name} ${byName.get(norm(c.name)).price_npr}->${c.price}`).join(", "));
    process.exit(5);
  }

  // 7. Categories, in the order they appear in the CSV.
  const catId = new Map(existingCats.map((c) => [norm(c.name), c.id]));
  const wanted = [];
  for (const r of rows) if (r.category && !catId.has(norm(r.category)) && !wanted.includes(r.category)) wanted.push(r.category);
  if (wanted.length) {
    const created = await call("/rest/v1/categories", {
      method: "POST", token, prefer: "return=representation",
      body: wanted.map((name, i) => ({ place_id: place.id, name, sort_order: existingCats.length + i + 1 })),
    });
    created.forEach((c) => catId.set(norm(c.name), c.id));
    console.log("categories created:", created.map((c) => c.name).join(", "));
  } else console.log("categories created: none needed");

  // 8. Items, keeping the CSV order. Existing names are left untouched.
  const toInsert = rows.filter((r) => !byName.has(norm(r.name))).map((r, i) => ({
    place_id: place.id,
    category_id: catId.get(norm(r.category)) ?? null,
    name: r.name,
    name_ne: r.nameNe || null,
    description: r.description || null,
    price_npr: r.price,
    is_available: true,
    sort_order: existingItems.length + i + 1,
  }));
  if (toInsert.length) {
    for (let i = 0; i < toInsert.length; i += 50) {
      await call("/rest/v1/items", { method: "POST", token, prefer: "return=minimal", body: toInsert.slice(i, i + 50) });
    }
  }
  console.log("items inserted:", toInsert.length, "| skipped (already there):", rows.length - toInsert.length);

  // 9. Read back and compare against the CSV, so the report is evidence, not hope.
  const afterCats = await call(`/rest/v1/categories?select=id,name&place_id=eq.${place.id}`, { token });
  const afterItems = await call(`/rest/v1/items?select=name,price_npr,category_id,description&place_id=eq.${place.id}`, { token });
  const catName = new Map(afterCats.map((c) => [c.id, c.name]));
  const got = new Map(afterItems.map((i) => [norm(i.name), i]));
  const missing = rows.filter((r) => !got.has(norm(r.name)));
  const wrongPrice = rows.filter((r) => got.has(norm(r.name)) && Number(got.get(norm(r.name)).price_npr) !== r.price);
  const wrongCat = rows.filter((r) => {
    const g = got.get(norm(r.name));
    return g && r.category && catName.get(g.category_id) !== r.category;
  });
  console.log("\nAFTER: categories =", afterCats.length, "items =", afterItems.length);
  console.log("missing:", missing.length, missing.map((m) => m.name).join(", ") || "-");
  console.log("wrong price:", wrongPrice.length, wrongPrice.map((m) => m.name).join(", ") || "-");
  console.log("wrong category:", wrongCat.length, wrongCat.map((m) => m.name).join(", ") || "-");
  process.exit(missing.length + wrongPrice.length + wrongCat.length === 0 ? 0 : 6);
})().catch((e) => { console.error("FAILED:", e.message); process.exit(1); });
