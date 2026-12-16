// Unit tests for the order save rules: phone numbers, references, validation and pricing. No browser, no network.
// Run: npm run test:unit
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
// Inside the project so the compiled files can require("zod") from node_modules.
const out = path.join(root, ".unit-tmp");
fs.rmSync(out, { recursive: true, force: true });
spawnSync(process.execPath, [
  path.join(root, "node_modules/typescript/bin/tsc"),
  path.join(root, "src/lib/phone.ts"), path.join(root, "src/lib/orderRef.ts"), path.join(root, "src/lib/orderValidation.ts"),
  "--outDir", out, "--module", "commonjs", "--target", "es2022", "--skipLibCheck", "--esModuleInterop", "--moduleResolution", "node",
], { cwd: root, encoding: "utf8" });

const pick = (name) => {
  const p = [path.join(out, name), path.join(out, "src/lib", name)].find((x) => fs.existsSync(x));
  if (!p) { console.error("Could not compile " + name); process.exit(2); }
  return require(p);
};
const phone = pick("phone.js");
const ref = pick("orderRef.js");
const val = pick("orderValidation.js");

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`));
};

// ---- phone numbers
for (const n of ["9805338257", "+977 9805338257", "977-9805338257", "+977-980-5338257", "(98) 0533 8257", "00977 9812345678"]) {
  const r = phone.normalizeNepalPhone(n);
  eq(`phone "${n}" is a mobile`, r.ok && r.isMobile, true);
}
eq("phone 9805338257 becomes +9779805338257", phone.normalizeNepalPhone("9805338257").e164, "+9779805338257");
eq("phone 9779805338257 becomes +9779805338257", phone.normalizeNepalPhone("9779805338257").e164, "+9779805338257");
eq("Dharan landline 025-520123 is allowed and flagged", phone.normalizeNepalPhone("025-520123"), { ok: true, e164: "+97725520123", isMobile: false });
eq("Biratnagar landline 021-522222 is allowed and flagged", phone.normalizeNepalPhone("021-522222"), { ok: true, e164: "+97721522222", isMobile: false });
for (const bad of ["", "   ", "12345", "980533825", "98053382571", "8805338257", "+91 9812345678", "+1 415 555 0100", "abc"]) {
  eq(`phone "${bad}" is refused`, phone.normalizeNepalPhone(bad).ok, false);
}
eq("empty phone says it is empty", phone.normalizeNepalPhone("  ").reason, "empty");

// ---- references and ids
const refRe = /^CM-\d{4}-[A-Z0-9]{4}$/;
for (let i = 0; i < 200; i++) if (!refRe.test(ref.newOrderRef())) { eq("reference shape", ref.newOrderRef(), "CM-DDMM-XXXX"); break; }
eq("references are CM-DDMM-XXXX", refRe.test(ref.newOrderRef()), true);
eq("date part is DDMM in Nepal time (16 Dec)", ref.orderDatePart(new Date("2026-12-16T09:00:00Z")), "1612");
eq("date part rolls over at Nepal midnight, not UTC (19:00 UTC = 00:45 next day)", ref.orderDatePart(new Date("2026-12-16T19:00:00Z")), "1712");
eq("YYYY-MM-DD 31 Jan is 3101", ref.orderDatePart(new Date("2027-01-31T12:00:00Z")), "3101");
eq("no confusing letters in the tail", [...new Set(Array.from({ length: 500 }, () => ref.newOrderRef().slice(-4)).join(""))].filter((c) => /[ILO01]/.test(c)), []);
{
  const ids = new Set(Array.from({ length: 200 }, () => ref.newOrderId()));
  eq("ids are unique", ids.size, 200);
  eq("ids are uuid v4", [...ids].every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)), true);
}

// ---- subtotal
eq("subtotal 2 x 250 + 1 x 100.50", val.subtotalOf([{ qty: 2, unit_price: 250 }, { qty: 1, unit_price: 100.5 }]), 600.5);
eq("subtotal has no floating-point dust", val.subtotalOf([{ qty: 3, unit_price: 0.1 }]), 0.3);
eq("subtotal of nothing is 0", val.subtotalOf([]), 0);

// ---- server pricing against the live menu
const menuRow = {
  id: "a", price_npr: 250, options: [
    { name: "Size", choices: [{ name: "Regular", price: 0 }, { name: "Large", price: 50 }] },
    { name: "Extra", choices: [{ name: "Cheese", price: 30 }] },
  ],
};
eq("a plain item takes the menu price", val.serverUnitPrice({ unit_price: 1 }, menuRow), { unit_price: 250, price_checked: true });
eq("an item with a choice adds the choice price", val.serverUnitPrice({ unit_price: 1, options: ["Large"] }, menuRow), { unit_price: 300, price_checked: true });
eq("two choices add both", val.serverUnitPrice({ unit_price: 1, options: ["Large", "Cheese"] }, menuRow), { unit_price: 330, price_checked: true });
eq("a choice the menu does not know keeps the customer's figure, unchecked", val.serverUnitPrice({ unit_price: 280, options: ["Mystery"] }, menuRow), { unit_price: 280, price_checked: false });
eq("an item that is not in the menu keeps the customer's figure, unchecked", val.serverUnitPrice({ unit_price: 99 }, undefined), { unit_price: 99, price_checked: false });
eq("a broken menu price is not trusted", val.serverUnitPrice({ unit_price: 99 }, { id: "a", price_npr: "abc" }), { unit_price: 99, price_checked: false });
{
  const snap = val.priceAndSnapshot(
    [{ id: "a", name: "Momo", qty: 2, unit_price: 1, shop: "SAM", options: ["Large"], note: "no onion" }, { id: "x", name: "Old item", qty: 1, unit_price: 40 }],
    [menuRow],
  );
  eq("snapshot keeps the order of the items", snap.map((i) => i.name), ["Momo", "Old item"]);
  eq("snapshot carries the checked price and the note", [snap[0].unit_price, snap[0].price_checked, snap[0].note], [300, true, "no onion"]);
  eq("snapshot flags an unchecked price", [snap[1].unit_price, snap[1].price_checked], [40, false]);
  eq("subtotal from the snapshot uses the checked price", val.subtotalOf(snap), 640);
}

// ---- the request itself
const good = {
  id: ref.newOrderId(), ref: "CM-1612-AB7K", order_type: "food",
  customer_name: "  Ram Sharma ", customer_phone: "9805338257", area: "Dharan – Bhanu Chowk",
  address: "Bhanu Chowk, house 12", notes: "ring the bell", payment: "cod",
  items: [{ id: "a", name: "Momo", qty: 2, unit_price: 250 }], language: "ne", device: "mobile", website: "",
};
eq("a good order passes", val.orderSchema.safeParse(good).success, true);
eq("strings are trimmed", val.orderSchema.parse(good).customer_name, "Ram Sharma");
for (const [name, change] of [
  ["a bad id", { id: "not-a-uuid" }],
  ["a bad reference", { ref: "CM-1-2" }],
  ["an unknown order type", { order_type: "drone" }],
  ["a one-letter name", { customer_name: "R" }],
  ["a name too long", { customer_name: "x".repeat(81) }],
  ["a phone too short", { customer_phone: "123" }],
  ["qty 0", { items: [{ id: "a", name: "Momo", qty: 0, unit_price: 250 }] }],
  ["qty 51", { items: [{ id: "a", name: "Momo", qty: 51, unit_price: 250 }] }],
  ["51 items", { items: Array.from({ length: 51 }, (_, i) => ({ id: "i" + i, name: "Momo", qty: 1, unit_price: 250 })) }],
  ["a negative price", { items: [{ id: "a", name: "Momo", qty: 1, unit_price: -5 }] }],
  ["a filled honeypot", { website: "http://spam.example" }],
  ["unknown language", { language: "fr" }],
  ["address over 300", { address: "x".repeat(301) }],
  ["notes over 500", { notes: "x".repeat(501) }],
]) {
  eq(`${name} is refused`, val.orderSchema.safeParse({ ...good, ...change }).success, false);
}
eq("a parcel order with no items passes", val.orderSchema.safeParse({ ...good, order_type: "parcel", items: [] }).success, true);
eq("an order without the optional honeypot passes", val.orderSchema.safeParse((() => { const g = { ...good }; delete g.website; return g; })()).success, true);

fs.rmSync(out, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
