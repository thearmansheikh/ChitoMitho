// Unit tests for phone numbers: Nepal numbers (customer, recipient) and international ones (gift sender abroad).
// No browser, no network.  Run: npm run test:unit
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "cm-unit-phone-"));
spawnSync(process.execPath, [path.join(root, "node_modules/typescript/bin/tsc"), path.join(root, "src/lib/phone.ts"), "--outDir", out, "--module", "commonjs", "--target", "es2022", "--skipLibCheck"], { cwd: root, encoding: "utf8" });
const found = [path.join(out, "src/lib/phone.js"), path.join(out, "phone.js")].find((p) => fs.existsSync(p));
if (!found) { console.error("Could not compile src/lib/phone.ts"); process.exit(2); }
const { normalizeNepalPhone, normalizeIntlPhone } = require(found);

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`));
};

// ---- Nepal numbers ----
eq("Nepal mobile, plain", normalizeNepalPhone("9812345678"), { ok: true, e164: "+9779812345678", isMobile: true });
eq("Nepal mobile with +977 and spaces", normalizeNepalPhone("+977 98-1234-5678"), { ok: true, e164: "+9779812345678", isMobile: true });
eq("Nepal landline (Dharan 025)", normalizeNepalPhone("025-520123"), { ok: true, e164: "+97725520123", isMobile: false });
eq("India's number is not a Nepal mobile", normalizeNepalPhone("+91 98765 43210"), { ok: false, reason: "invalid" });
eq("empty is empty", normalizeNepalPhone("   "), { ok: false, reason: "empty" });
eq("too short is not a number", normalizeNepalPhone("981234"), { ok: false, reason: "invalid" });

// ---- numbers from abroad (gift sender) ----
eq("UK number with +", normalizeIntlPhone("+44 7700 900123"), { ok: true, e164: "+447700900123" });
eq("UAE number with 00", normalizeIntlPhone("00971 50 123 4567"), { ok: true, e164: "+971501234567" });
eq("Australia number with +", normalizeIntlPhone("+61 412 345 678"), { ok: true, e164: "+61412345678" });
eq("Qatar number, digits only", normalizeIntlPhone("97433123456"), { ok: true, e164: "+97433123456" });
eq("Nepal number from abroad still works", normalizeIntlPhone("+977 9812345678"), { ok: true, e164: "+9779812345678" });
eq("a local number with no country code is refused", normalizeIntlPhone("07700 900123"), { ok: false, reason: "invalid" });
eq("too short (6 digits) is refused", normalizeIntlPhone("+123456"), { ok: false, reason: "invalid" });
eq("too long (16 digits) is refused", normalizeIntlPhone("+1234567890123456"), { ok: false, reason: "invalid" });
eq("letters become nothing: empty is empty", normalizeIntlPhone("not a number"), { ok: false, reason: "empty" });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
