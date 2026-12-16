// Unit tests for the admin order helpers: dates in Nepal time, totals, search and the CSV export.
// Run: npm run test:unit
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const out = path.join(root, ".unit-tmp-admin");
fs.rmSync(out, { recursive: true, force: true });
spawnSync(process.execPath, [
  path.join(root, "node_modules/typescript/bin/tsc"), path.join(root, "src/lib/ordersAdmin.ts"),
  "--outDir", out, "--module", "commonjs", "--target", "es2022", "--skipLibCheck", "--esModuleInterop", "--moduleResolution", "node",
], { cwd: root, encoding: "utf8" });

const found = ["ordersAdmin.js", "src/lib/ordersAdmin.js"].map((p) => path.join(out, p)).find((p) => fs.existsSync(p));
if (!found) { console.error("Could not compile src/lib/ordersAdmin.ts"); process.exit(2); }
const a = require(found);

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`));
};

// ---- Nepal-time dates
eq("date and time read in Nepal time", a.nptDateTime("2026-12-16T10:27:00Z"), { date: "16 Dec 2026", time: "4:12 pm" });
eq("midnight is 12 am", a.nptDateTime("2026-12-16T18:15:00Z").time, "12:00 am"); // 00:00 on the 17th in Nepal
eq("Nepal day key rolls over at 18:15 UTC", [a.nptDayKey("2026-12-16T18:10:00Z"), a.nptDayKey("2026-12-16T18:20:00Z")], ["2026-12-16", "2026-12-17"]);
eq("hour in Nepal time", [a.nptHour("2026-12-16T10:27:00Z"), a.nptHour("2026-12-16T18:30:00Z")], [16, 0]);
eq("hour labels", [a.hourLabel(0), a.hourLabel(9), a.hourLabel(12), a.hourLabel(18)], ["12am", "9am", "12pm", "6pm"]);

// ---- time ago
const now = new Date("2026-12-16T10:00:00Z");
eq("under a minute", a.timeAgo("2026-12-16T09:59:40Z", now), "just now");
eq("12 minutes", a.timeAgo("2026-12-16T09:48:00Z", now), "12 min ago");
eq("3 hours", a.timeAgo("2026-12-16T07:00:00Z", now), "3 h ago");
eq("2 days", a.timeAgo("2026-12-14T10:00:00Z", now), "2 d ago");
eq("a week or more shows the date", a.timeAgo("2026-12-01T10:00:00Z", now), "1 Dec 2026");

// ---- totals, counts, phones
eq("total adds the delivery charge", a.orderTotal({ items_subtotal: 560, delivery_charge: 80 }), 640);
eq("total with no charge yet", a.orderTotal({ items_subtotal: 560, delivery_charge: null }), 560);
eq("item count sums quantities", a.itemCount({ items: [{ qty: 2 }, { qty: 1 }, { qty: 3 }] }), 6);
eq("a mobile number gets a space", a.displayPhone("+9779812345678"), "+977 9812345678");
eq("a landline is shown whole", a.displayPhone("+97725520123"), "+97725520123");
eq("customer WhatsApp link strips the plus", a.customerWhatsApp("+9779812345678"), "https://api.whatsapp.com/send?phone=9779812345678");

// ---- search
const order = { ref: "CM-1612-AB7K", customer_name: "Ram Sharma", customer_phone: "+9779812345678" };
eq("search by ref, any case", a.matchesSearch(order, "cm-1612"), true);
eq("search by name", a.matchesSearch(order, "sharma"), true);
eq("search by phone, with or without +977", [a.matchesSearch(order, "98123"), a.matchesSearch(order, "+977 9812")], [true, true]);
eq("an empty search matches everything", a.matchesSearch(order, "  "), true);
eq("a different name does not match", a.matchesSearch(order, "Gita"), false);

// ---- CSV
const csv = a.ordersCsv([
  {
    ref: "CM-1612-AB7K", created_at: "2026-12-16T10:27:00Z", status: "new", order_type: "food", customer_name: "Ram, Sharma",
    customer_phone: "+9779812345678", area: "Dharan – Bhanu Chowk", address: "House 12", items: [{ qty: 2, name: "Chicken Momo", options: ["Large"] }, { qty: 1, name: "Coke" }],
    items_subtotal: 560, delivery_charge: 80, payment: "cod", notes: 'ring the "bell"', source: "website", internal_note: null,
  },
  {
    ref: "CM-1612-CD9P", created_at: "2026-12-15T05:00:00Z", status: "cancelled", order_type: "parcel", customer_name: "=cmd|calc",
    customer_phone: "+9779800000000", area: "Itahari", address: null, items: [], items_subtotal: 0, delivery_charge: null,
    payment: null, notes: null, source: "manual", internal_note: "customer changed mind",
  },
]);
const lines = csv.split("\r\n");
eq("one header plus one line per order", lines.length, 3);
eq("header names the money columns", lines[0].includes("Items subtotal (NPR),Delivery charge (NPR),Total (NPR)"), true);
// The export is oldest first, so the food order is the last line.
eq("a comma in a name is quoted", lines[2].includes('"Ram, Sharma"'), true);
eq("quotes in a note are doubled", lines[2].includes('"ring the ""bell"""'), true);
eq("total is subtotal plus delivery", lines[2].includes(",560,80,640,"), true);
eq("options and quantities are written together", lines[2].includes("2× Chicken Momo (Large); 1× Coke"), true);
eq("a formula-looking name is defused", lines[1].includes("'=cmd|calc"), true);
eq("an empty charge is an empty cell", lines[1].includes(",0,,0,"), true);
eq("the row is in Nepal time", [lines[2].includes("16 Dec 2026"), lines[2].includes("4:12 pm")], [true, true]);
eq("oldest order comes first in the file", [lines[1].startsWith("CM-1612-CD9P"), lines[2].startsWith("CM-1612-AB7K")], [true, true]);

fs.rmSync(out, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
