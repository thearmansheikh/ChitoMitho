// Unit tests for the order alert text (Telegram / email). No browser, no network.
// Run: npm run test:unit
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const out = path.join(root, ".unit-tmp-notify");
fs.rmSync(out, { recursive: true, force: true });
spawnSync(process.execPath, [
  path.join(root, "node_modules/typescript/bin/tsc"), path.join(root, "src/lib/notify.ts"),
  "--outDir", out, "--module", "commonjs", "--target", "es2022", "--skipLibCheck", "--esModuleInterop", "--allowJs",
], { cwd: root, encoding: "utf8" });

const found = ["notify.js", "src/lib/notify.js"].map((p) => path.join(out, p)).find((p) => fs.existsSync(p));
if (!found) { console.error("Could not compile src/lib/notify.ts"); process.exit(2); }
// siteUrl.mjs is plain JS that tsc does not copy; the test only checks the wording, so a stand-in is enough.
fs.writeFileSync(path.join(out, "siteUrl.mjs"), "export function resolveSiteUrl() { return 'http://localhost:3000'; }" + String.fromCharCode(10));
const n = require(found);

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`));
};

const order = {
  id: "11111111-2222-4333-8444-555555555555", ref: "CM-1612-AB7K", order_type: "food",
  customer_name: "Ram Sharma", customer_phone: "+9779812345678", area: "Dharan – Bhanu Chowk",
  address: "Bhanu Chowk, house 12", notes: "ring the\nbell", items: [{ name: "Chicken Momo", qty: 2 }, { name: "Coke", qty: 1 }], items_subtotal: 560,
};
const text = n.alertText(order, "https://www.chittomitho.com");

eq("subject line names the ref", text.split("\n")[0], "🛵 New order CM-1612-AB7K");
eq("area and type on the second line", text.split("\n")[1], "Area: Dharan – Bhanu Chowk  |  Type: Food");
eq("name and phone together", text.split("\n")[2], "Name: Ram Sharma  +9779812345678");
eq("items in the 2× Name form", text.split("\n")[3], "Items: 2× Chicken Momo, 1× Coke");
eq("subtotal in rupees", text.includes("Subtotal: Rs. 560"), true);
eq("one flattened note line", text.includes("Note: ring the bell"), true);
eq("link to the admin order page", text.includes("Open: https://www.chittomitho.com/admin/orders/11111111-2222-4333-8444-555555555555"), true);

const parcel = { ...order, order_type: "parcel", items: [], items_subtotal: 0, notes: "Pickup: Bhanu Chowk\nDrop: BPKIHS", address: null };
const pText = n.alertText(parcel, "https://www.chittomitho.com");
eq("a parcel shows its first detail line as the item", pText.split("\n")[3], "Items: Pickup: Bhanu Chowk");
eq("a parcel has no subtotal line", pText.includes("Subtotal"), false);
eq("a parcel has no address line", pText.includes("Address:"), false);
eq("parcel type is spelled out", pText.includes("Type: Parcel"), true);
eq("an empty alert still has a link", n.alertText({ ...parcel, notes: "" }).includes("/admin/orders/"), true);

// Nothing configured: the notifier resolves quietly and sends nothing.
n.notifyNewOrder(order).then(() => {
  eq("with no env vars notifyNewOrder resolves without throwing", true, true);
  fs.rmSync(out, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
});
