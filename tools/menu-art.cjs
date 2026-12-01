// Draws the menu pictures for SAM Cafe & Restro and Sweet Treats, in the same style as tools/chicken-box-art.cjs:
// a soft gradient tile, a flat vector dish, a shadow underneath. 240x240 webp, about 5-9 KB each.
// Also writes the SQL that attaches them (supabase/data/sam-and-sweet-treats-photos.sql) and a contact sheet
// (documents/menu-art-preview.png) so the pictures can be looked at before anything goes live.
// Usage: node tools/menu-art.cjs
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const SAM_DIR = "public/images/menu/sam-cafe-restro/";
const ST_DIR = "public/images/menu/sweet-treats/";
const SQL_PATH = "supabase/data/sam-and-sweet-treats-photos.sql";
const SHEET = "documents/menu-art-preview.png";

/* ---------------------------------------------------------------- frame & shared props */
const frame = (bg1, bg2, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient><linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient></defs><rect width="240" height="240" fill="url(#bg)"/><circle cx="205" cy="35" r="60" fill="#fff" opacity=".2"/><circle cx="25" cy="212" r="46" fill="#fff" opacity=".16"/><ellipse cx="120" cy="206" rx="80" ry="10" fill="#000" opacity=".15"/>${inner}</svg>`;

const plate = `<ellipse cx="120" cy="158" rx="94" ry="40" fill="#fff" stroke="#C9D3DD" stroke-width="3"/><ellipse cx="120" cy="156" rx="72" ry="28" fill="#F4F7FA" stroke="#DCE4EC" stroke-width="2"/>`;
const bowl = (rim) => `<path d="M42 120 H198 q-6 62 -78 64 q-72 -2 -78 -64Z" fill="${rim}" stroke="#C9D3DD" stroke-width="3"/><ellipse cx="120" cy="120" rx="78" ry="16" fill="#fff" stroke="#C9D3DD" stroke-width="3"/><ellipse cx="120" cy="120" rx="64" ry="11" fill="#F1F5F9"/>`;
const steam = (y = 96) => `<path d="M96 ${y} q-8 -16 2 -30 M120 ${y} q-8 -18 2 -34 M144 ${y} q-8 -16 2 -30" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`;
const leaf = (x, y, r = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${r})"><path d="M0 0 q10 -12 22 -6 q-8 12 -22 6Z" fill="#4CB36B" stroke="#2F7A4A" stroke-width="1.6"/></g>`;
const chilli = (x, y, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0 q10 6 20 2 q-4 8 -12 7 q-8 -1 -8 -9Z" fill="#D62828" stroke="#A31C1C" stroke-width="1.6"/></g>`;
const peanut = (x, y, rot = 0, c = "#D9A05B") => `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse rx="8" ry="5.5" fill="${c}" stroke="#A9743A" stroke-width="1.4"/><path d="M-4 0 H4" stroke="#C08A4E" stroke-width="1.2"/></g>`;
const dots = (n, seed, cx = 120, cy = 150, spread = 46, colors = ["#59B34A", "#F08A24", "#D62828"]) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2.399 + seed) % 6.28, r = ((i * 29 + seed * 17) % spread) / spread;
    return `<circle cx="${(cx + Math.cos(a) * r * 54).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 26).toFixed(1)}" r="${2 + (i % 3) * 0.8}" fill="${colors[i % colors.length]}"/>`;
  }).join("");

/* ---------------------------------------------------------------- breakfast */
const roti = () => frame("#FFEFD2", "#E8B971", `${plate}${[0, 1, 2].map((i) => `<g transform="translate(${110 + i * 4} ${146 - i * 9})"><ellipse rx="56" ry="20" fill="#F0DCB4" stroke="#C9A264" stroke-width="3"/><ellipse cy="-3" rx="48" ry="15" fill="#F8EBCF"/><circle cx="-16" cy="-4" r="3" fill="#C9A264" opacity=".7"/><circle cx="12" cy="2" r="2.6" fill="#C9A264" opacity=".7"/><circle cx="30" cy="-6" r="2.2" fill="#C9A264" opacity=".7"/></g>`).join("")}<g transform="translate(176 128)"><ellipse rx="20" ry="8" fill="#fff" stroke="#C9D3DD" stroke-width="2"/><ellipse cy="-1" rx="14" ry="5" fill="#C8501F"/></g>`);

const muesli = () => frame("#F3E7D0", "#C9A875", `${bowl("#EAF1F8")}<g transform="translate(0 6)"><ellipse cx="120" cy="118" rx="62" ry="12" fill="#F0DFC0"/>${Array.from({ length: 22 }, (_, i) => { const a = i * 1.9, r = 8 + (i * 7) % 46; return `<rect x="${(120 + Math.cos(a) * r - 5).toFixed(0)}" y="${(116 + Math.sin(a) * r * 0.35 - 3).toFixed(0)}" width="10" height="6" rx="3" fill="${i % 3 ? "#D9A05B" : "#8B5A3C"}" transform="rotate(${(i * 37) % 60} ${(120 + Math.cos(a) * r).toFixed(0)} ${(116 + Math.sin(a) * r * 0.35).toFixed(0)})"/>`; }).join("")}${[72, 96, 148, 168].map((x, i) => `<circle cx="${x}" cy="${112 + (i % 2) * 6}" r="7" fill="${["#C8332F", "#6B3A1A", "#E8B866", "#C8332F"][i]}"/>`).join("")}</g>${leaf(168, 104, 1.1, 12)}`);

const omelette = (cheese) => frame("#FFF3D6", "#F5C46B", `${plate}<path d="M64 150 q-14 -34 24 -40 q40 -8 62 8 q26 18 22 32 q-4 14 -50 14 q-46 0 -58 -14Z" fill="#F6D98A" stroke="#D9AE4F" stroke-width="3"/><path d="M78 132 q26 -18 60 -6 q22 8 22 20 q-24 10 -58 8 q-30 -2 -24 -22Z" fill="#FCEBB8"/>${cheese ? `<path d="M92 128 q16 -8 30 -2 q14 6 24 2 q2 12 -18 14 q-24 2 -36 -14Z" fill="#FFC93C" stroke="#E0A800" stroke-width="2"/>` : ""}<g transform="translate(170 124)"><path d="M-14 0 A14 14 0 0 0 14 0Z" fill="#FFE14A" stroke="#E0B800" stroke-width="3" stroke-linejoin="round"/><ellipse cy="-1" rx="4" ry="2.6" fill="#F08A24"/></g>${leaf(66, 132, 1, -24)}`);

const sunnyside = () => frame("#FFF6DE", "#F7C96B", `${plate}<path d="M72 138 q6 -26 34 -30 q30 -4 46 10 q18 16 2 30 q-20 16 -52 12 q-26 -4 -30 -22Z" fill="#fff" stroke="#E4E9F0" stroke-width="3"/><circle cx="124" cy="132" r="18" fill="#FFC93C" stroke="#E0A800" stroke-width="3"/><circle cx="118" cy="126" r="4" fill="#FFE59A" opacity=".9"/><g transform="translate(72 152)"><rect x="-24" y="-5" width="48" height="11" rx="5" fill="#E8B766" stroke="#B9822F" stroke-width="2"/></g>`);

const pancake = () => frame("#FFEFD0", "#E3A85C", `${plate}${[0, 1, 2].map((i) => `<ellipse cx="${112 + i * 2}" cy="${156 - i * 15}" rx="54" ry="16" fill="${["#E0B060", "#E8BC70", "#F0C97F"][i]}" stroke="#B9822F" stroke-width="2.5"/>`).join("")}<path d="M70 116 q20 -12 40 -2 q22 10 44 2 q4 14 -14 16 q-30 4 -56 -2 q-14 -4 -14 -14Z" fill="#F6D98A" stroke="#D9AE4F" stroke-width="2.5"/><path d="M92 104 q10 -8 22 -2" stroke="#8B5A3C" stroke-width="3" stroke-linecap="round"/><circle cx="130" cy="140" r="4" fill="#8B5A3C" opacity=".7"/>`);

const toastJam = () => frame("#FFEBD2", "#E2A25C", `${plate}<g transform="translate(104 132) rotate(-8)"><path d="M-42 0 q0 -22 12 -26 q6 -14 20 -14 q14 0 20 14 q12 4 12 26 q0 16 -8 16 H-34 q-8 0 -8 -16Z" fill="#E8B766" stroke="#B9822F" stroke-width="3"/><path d="M-32 -4 q10 -6 22 -2 q12 4 22 0 q2 10 -6 14 q-16 6 -30 0 q-10 -4 -8 -12Z" fill="#D62828"/></g><g transform="translate(148 146) rotate(6)"><path d="M-40 0 q0 -20 11 -24 q6 -13 19 -13 q13 0 19 13 q11 4 11 24 q0 15 -7 15 H-33 q-7 0 -7 -15Z" fill="#EFC37E" stroke="#B9822F" stroke-width="3"/></g><path d="M64 122 q14 -10 26 -2" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`);

const breakfastSet = (american) => frame(american ? "#FFF0DC" : "#FFF6E4", american ? "#E8A461" : "#F0C078", `${plate}<path d="M72 140 q6 -24 32 -28 q28 -4 44 10 q16 14 2 28 q-20 14 -48 10 q-24 -4 -30 -20Z" fill="#fff" stroke="#E4E9F0" stroke-width="3"/><circle cx="118" cy="134" r="15" fill="#FFC93C" stroke="#E0A800" stroke-width="2.5"/><circle cx="142" cy="146" r="11" fill="#FFC93C" stroke="#E0A800" stroke-width="2.5"/><g transform="translate(60 112) rotate(-10)"><path d="M-34 0 q0 -18 10 -22 q5 -12 18 -12 q13 0 18 12 q10 4 10 22 q0 13 -7 13 H-27 q-7 0 -7 -13Z" fill="#E8B766" stroke="#B9822F" stroke-width="2.5"/></g>${american ? `<g transform="translate(168 112)"><rect x="-26" y="-7" width="52" height="13" rx="6" fill="#9A3F1F" stroke="#5E2410" stroke-width="2"/><rect x="-20" y="-4" width="30" height="3" rx="1.5" fill="#D2764A"/></g><g transform="translate(172 140)"><circle r="11" fill="#8B5A3C" stroke="#5E3A22" stroke-width="2"/><circle cx="-3" cy="-3" r="3" fill="#B98A63" opacity=".7"/></g>` : `<g transform="translate(170 116)"><ellipse rx="18" ry="7" fill="#fff" stroke="#C9D3DD" stroke-width="2"/><ellipse cy="-1" rx="13" ry="4.5" fill="#C8501F"/></g>`}${leaf(86, 152, 1, -10)}<g transform="translate(176 158)"><path d="M-14 0 A14 14 0 0 0 14 0Z" fill="#FFE14A" stroke="#59B34A" stroke-width="3" stroke-linejoin="round"/></g>`);

/* ---------------------------------------------------------------- snacks & small plates */
const corn = () => frame("#FFF0C8", "#F0B94E", `${plate}<g transform="translate(118 138) rotate(-14)"><rect x="-56" y="-20" width="112" height="40" rx="20" fill="#F5D06A" stroke="#C9992F" stroke-width="3"/><g fill="#FFE59A">${Array.from({ length: 26 }, (_, i) => `<circle cx="${-48 + (i % 13) * 8}" cy="${-9 + Math.floor(i / 13) * 16}" r="3.4"/>`).join("")}</g><path d="M-56 0 H-70" stroke="#C9992F" stroke-width="5" stroke-linecap="round"/></g>${chilli(160, 128, -12)}<g transform="translate(78 150)"><ellipse rx="16" ry="7" fill="#fff" stroke="#C9D3DD" stroke-width="2"/><ellipse cy="-1" rx="10" ry="3.6" fill="#C8501F"/></g>`);

const potato = () => frame("#FFEDD6", "#DE9F55", `${bowl("#F5E6CE")}<g transform="translate(0 2)">${[[100, 118], [128, 112], [146, 122], [112, 128], [134, 132]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="${11 + (i % 3) * 2}" fill="#F0C97F" stroke="#C99B4E" stroke-width="2.5"/><circle cx="-3" cy="-2" r="2.4" fill="#D9A75B" opacity=".8"/></g>`).join("")}${dots(9, 4, 122, 120, 30, ["#D62828", "#59B34A"])}</g>${steam(104)}`);

const paneerChilli = () => frame("#FFE9E2", "#E8836B", `${plate}<g transform="translate(0 2)">${[[96, 132], [128, 124], [150, 138], [112, 148]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 17})"><rect x="-16" y="-11" width="32" height="22" rx="5" fill="#F4C27A" stroke="#C8863A" stroke-width="2.5"/><rect x="-10" y="-5" width="20" height="10" rx="3" fill="#FADFAF" opacity=".7"/></g>`).join("")}${[[78, 142], [166, 128]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i ? 22 : -14})"><rect x="-18" y="-7" width="36" height="14" rx="5" fill="#4CA64C" stroke="#2F7A2A" stroke-width="2"/></g>`).join("")}${chilli(140, 150, 10)}${chilli(80, 126, -30)}</g>${leaf(172, 152, 1.2, 20)}`);

const mushroom = () => frame("#F3E9DC", "#B98E64", `${plate}<g transform="translate(0 2)">${[[98, 136, 1], [132, 128, 1.15], [156, 142, 0.9]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-24 0 q0 -20 24 -20 q24 0 24 20Z" fill="#8B5A3C" stroke="#5E3A22" stroke-width="2.5"/><rect x="-7" y="0" width="14" height="18" rx="4" fill="#EADCC8" stroke="#B99C7A" stroke-width="2"/><circle cx="-10" cy="-8" r="3" fill="#A97458"/><circle cx="8" cy="-11" r="2.4" fill="#A97458"/></g>`).join("")}${dots(8, 9, 120, 146, 34, ["#59B34A", "#D62828"])}</g>`);

const peanuts = () => frame("#FFF3DC", "#D9A85E", `${bowl("#F7EBD6")}<g transform="translate(0 2)">${Array.from({ length: 16 }, (_, i) => { const a = i * 1.7, r = 6 + (i * 11) % 44; return peanut(120 + Math.cos(a) * r, 120 + Math.sin(a) * r * 0.4, (i * 41) % 90); }).join("")}${chilli(150, 116, 16)}${leaf(92, 112, 1, -30)}</g>`);

const waiwai = () => frame("#FFEDD8", "#E8874A", `${plate}<g transform="translate(0 2)"><path d="M74 138 q20 -18 46 -10 q26 8 46 -2 q4 20 -22 26 q-26 6 -48 -2 q-20 -6 -22 -12Z" fill="#F7D06A" stroke="#C9992F" stroke-width="2.5"/><path d="M82 128 q18 10 38 4 q18 -6 36 2" fill="none" stroke="#E0B040" stroke-width="2" stroke-dasharray="4 4"/>${dots(10, 3, 120, 132, 36, ["#59B34A", "#D62828", "#F08A24"])}${chilli(158, 142, -14)}${leaf(84, 148, 1, 10)}</g>`);

const chatpate = () => frame("#FFF0DA", "#E09A50", `${plate}<g transform="translate(0 2)"><ellipse cx="118" cy="140" rx="52" ry="22" fill="#E8B766" stroke="#B9822F" stroke-width="2.5"/>${Array.from({ length: 18 }, (_, i) => { const a = i * 1.6, r = 6 + (i * 9) % 38; return `<circle cx="${(118 + Math.cos(a) * r).toFixed(0)}" cy="${(140 + Math.sin(a) * r * 0.4).toFixed(0)}" r="${2.6 + (i % 3)}" fill="${["#D62828", "#59B34A", "#F08A24", "#F7E1B0"][i % 4]}"/>`; }).join("")}<path d="M96 122 q22 -10 44 0" stroke="#C9992F" stroke-width="1.6" fill="none" stroke-dasharray="3 3"/></g>${chilli(166, 132, 12)}`);

const papad = () => frame("#FFF4DC", "#DCA65C", `${plate}${[[96, 134, -12], [132, 128, 8], [150, 146, -4]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><circle r="26" fill="#F5D79A" stroke="#C9A264" stroke-width="2.5"/><circle r="18" fill="#FBE9C2" opacity=".8"/><g fill="#8B5A3C">${[[-8, -6], [6, -2], [0, 8], [10, 10], [-10, 6]].map(([dx, dy]) => `<circle cx="${dx}" cy="${dy}" r="1.8"/>`).join("")}</g></g>`).join("")}${dots(6, 8, 120, 148, 30, ["#D62828", "#59B34A"])}`);

const pakauda = (paneer) => frame("#FFECC8", "#E0A23F", `${plate}${Array.from({ length: 7 }, (_, i) => { const a = i * 1.9, r = 12 + (i * 13) % 40; return `<circle cx="${(120 + Math.cos(a) * r).toFixed(0)}" cy="${(142 + Math.sin(a) * r * 0.42).toFixed(0)}" r="${11 + (i % 3) * 2}" fill="${paneer && i % 2 ? "#F4C27A" : "#E8A93F"}" stroke="#B9822F" stroke-width="2.5"/>`; }).join("")}${dots(10, 2, 120, 142, 42, ["#D62828", "#59B34A"])}${chilli(170, 130, 14)}`);

const fries = () => frame("#FFF3D2", "#EFA94F", `${plate}<g transform="translate(112 138)"><path d="M-40 6 H40 L30 30 H-30Z" fill="#D62828" stroke="#A31C1C" stroke-width="2.5"/><path d="M-34 4 H34" stroke="#fff" stroke-width="4" opacity=".8"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${-30 + i * 7}" y="${-40 + (i % 3) * 6}" width="7" height="48" rx="3.5" fill="#F5C24A" stroke="#D9A02F" stroke-width="1.6" transform="rotate(${(i % 5) * 3 - 6} ${-27 + i * 7} 0)"/>`).join("")}</g><g transform="translate(176 132)"><ellipse rx="18" ry="7" fill="#fff" stroke="#C9D3DD" stroke-width="2"/><ellipse cy="-1" rx="12" ry="4.5" fill="#D62828"/></g>`);

const chipsChilli = () => frame("#FFE7D8", "#DC7B4E", `${plate}<g transform="translate(0 2)"><path d="M64 140 q26 -22 56 -12 q30 10 56 -2 q6 22 -26 28 q-32 6 -58 -2 q-24 -6 -28 -12Z" fill="#F5C24A" stroke="#D9A02F" stroke-width="2.5"/>${chilli(112, 130, -16)}${chilli(146, 136, 12)}${dots(9, 5, 120, 138, 34, ["#D62828", "#59B34A", "#F08A24"])}</g>${leaf(70, 148, 1, 16)}`);

/* ---------------------------------------------------------------- wrapped, noodled, salted */
const wrapArt = (fill) => frame(fill === "chicken" ? "#FFE9C2" : fill === "veg" ? "#EAF7D8" : "#E4F4FF", fill === "chicken" ? "#FF9F6B" : fill === "veg" ? "#8FD06A" : "#6FB6E8", (() => {
  const c = { chicken: ["#A85A24", "#C9772F", "#59B34A", "#E8412F"], veg: ["#59B34A", "#E8412F", "#B07CC6", "#FFC93C"], fish: ["#F5E6C8", "#E8B766", "#59B34A", "#F08A24"] }[fill];
  const dots2 = Array.from({ length: 11 }, (_, i) => { const a = i * 2.2, r = 2 + (i % 4) * 5.5; return `<circle cx="${(180 + Math.cos(a) * r * 0.7).toFixed(1)}" cy="${(125 + Math.sin(a) * r * 1.1).toFixed(1)}" r="${5 + (i % 3)}" fill="${c[i % 4]}" stroke="#0003" stroke-width="1.2"/>`; }).join("");
  return `<g transform="rotate(-28 120 125)"><rect x="42" y="92" width="150" height="66" rx="30" fill="#F2D7A0" stroke="#C99B4E" stroke-width="3.5"/><path d="M42 130 H128 V150 q0 14 -14 14 H56 q-14 0 -14 -14Z" fill="#E8EDF2" stroke="#9FB0C2" stroke-width="3"/><path d="M62 134 v26 M84 134 v26 M106 134 v26" stroke="#9FB0C2" stroke-width="2" opacity=".7"/><rect x="42" y="92" width="150" height="66" rx="30" fill="url(#gl)"/><ellipse cx="180" cy="125" rx="26" ry="34" fill="#F2D7A0" stroke="#C99B4E" stroke-width="3.5"/><ellipse cx="180" cy="125" rx="19" ry="27" fill="#FFF3D6" stroke="#E4C98B" stroke-width="2"/>${dots2}</g>`;
})());

const noodles = (protein) => frame("#FFE9D6", "#E08A55", (() => {
  const c = { veg: "#59B34A", chicken: "#C9772F", pork: "#A85A24", egg: "#F5C24A", mixed: "#C9772F" }[protein];
  const strands = Array.from({ length: 13 }, (_, i) => `<path d="M${58 + i * 8} 148 q${i % 2 ? 18 : -18} -30 ${i % 2 ? 4 : -4} -52" fill="none" stroke="${i % 3 ? "#F5D07A" : "#E8B24A"}" stroke-width="${4 + (i % 2)}" stroke-linecap="round"/>`).join("");
  const bits = protein === "veg"
    ? dots(14, 6, 120, 120, 44, ["#59B34A", "#F08A24", "#4CA64C"])
    : Array.from({ length: 8 }, (_, i) => `<rect x="${72 + (i % 4) * 26}" y="${104 + Math.floor(i / 4) * 16}" width="22" height="12" rx="4" fill="${c}" stroke="#7A3E1D" stroke-width="1.6"/>`).join("") + (protein === "egg" || protein === "mixed" ? [[92, 96], [136, 112]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="8" fill="#FFE14A" stroke="#E0B800" stroke-width="2"/>`).join("") : "");
  return `<ellipse cx="120" cy="160" rx="86" ry="30" fill="#3A4C6E" stroke="#1D2940" stroke-width="3"/><ellipse cx="120" cy="152" rx="80" ry="26" fill="#F5E3C0"/><g transform="translate(0 -14)">${strands}</g><g transform="translate(0 -6)">${bits}</g><path d="M50 150 q10 -14 22 -2" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/><g transform="rotate(-18 168 96)"><rect x="152" y="40" width="6" height="60" rx="3" fill="#C9A06B"/><path d="M152 96 q-16 8 -14 18 q10 4 16 -6 q6 -10 -2 -12Z" fill="#C9A06B"/></g>`;
})());

const salad = (fruit) => frame(fruit ? "#FFF0F2" : "#EFFBE4", fruit ? "#F0A0A8" : "#9BD06A", `${bowl("#fff")}<g transform="translate(0 2)">${fruit
  ? [[104, 118], [128, 112], [148, 124], [116, 128]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="13" fill="${["#F2506A", "#FFC93C", "#8FD06A", "#B07CC6"][i]}" stroke="#A31C1C" stroke-width="2"/><circle cx="-4" cy="-4" r="3" fill="#fff" opacity=".5"/></g>`).join("")
  : [[96, 120], [124, 112], [148, 122], [110, 130], [136, 132]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 24})"><path d="M-16 0 q8 -12 16 0 q8 12 16 0 q-4 12 -16 12 q-12 0 -16 -12Z" fill="${["#4CA64C", "#6DBB3B", "#59B34A"][i % 3]}" stroke="#2F7A2A" stroke-width="2"/></g>`).join("")}${dots(8, 7, 122, 122, 30, ["#D62828", "#F08A24", "#59B34A"])}</g>${leaf(70, 104, 1.1, -20)}`);

const sadeko = (meat) => frame(meat === "sukuti" ? "#F6E3DC" : "#FFE9DA", meat === "sukuti" ? "#C98066" : "#E08A55", `${plate}<g transform="translate(0 2)">${Array.from({ length: 9 }, (_, i) => { const a = i * 1.8, r = 10 + (i * 13) % 36; const x = (120 + Math.cos(a) * r).toFixed(0), y = (140 + Math.sin(a) * r * 0.4).toFixed(0); return meat === "sukuti"
  ? `<rect x="${x - 12}" y="${y - 5}" width="24" height="10" rx="2.5" fill="#7A3E2A" stroke="#4B2416" stroke-width="1.6" transform="rotate(${(i * 47) % 80} ${x} ${y})"/>`
  : `<ellipse cx="${x}" cy="${y}" rx="12" ry="7" fill="${meat === "pork" ? "#C9772F" : "#B8662A"}" stroke="#7A3E1D" stroke-width="1.8" transform="rotate(${(i * 53) % 90} ${x} ${y})"/>`; }).join("")}${[[92, 126], [150, 134], [120, 152]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 30})"><circle r="7" fill="#F5E6C8" stroke="#C9A264" stroke-width="1.6"/><circle r="3" fill="#D9A05B"/></g>`).join("")}${dots(8, 11, 120, 144, 34, ["#D62828", "#59B34A"])}</g>`);

const choila = () => frame("#F7E5D6", "#C07F52", `${plate}<g transform="translate(0 2)">${Array.from({ length: 8 }, (_, i) => { const a = i * 1.9, r = 10 + (i * 11) % 34; return `<rect x="${(120 + Math.cos(a) * r - 13).toFixed(0)}" y="${(140 + Math.sin(a) * r * 0.4 - 6).toFixed(0)}" width="26" height="12" rx="4" fill="#9A4A22" stroke="#5E2410" stroke-width="1.8" transform="rotate(${(i * 41) % 80} ${(120 + Math.cos(a) * r).toFixed(0)} ${(140 + Math.sin(a) * r * 0.4).toFixed(0)})"/>`; }).join("")}${chilli(152, 128, 12)}${leaf(88, 130, 1, -24)}${dots(7, 13, 120, 146, 30, ["#D9A05B", "#59B34A"])}</g>`);

const chilliMeat = (meat) => frame("#FFE6DC", "#D96A4E", `${plate}<g transform="translate(0 2)">${[[98, 134], [130, 126], [152, 140], [116, 148]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 16})"><rect x="-17" y="-10" width="34" height="20" rx="6" fill="${meat === "pork" ? "#C9772F" : "#B8662A"}" stroke="#7A3E1D" stroke-width="2.2"/></g>`).join("")}${[[80, 142], [168, 130], [104, 116]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 26 - 10})"><rect x="-16" y="-6" width="32" height="12" rx="5" fill="#4CA64C" stroke="#2F7A2A" stroke-width="2"/></g>`).join("")}${chilli(140, 152, 8)}${chilli(92, 128, -30)}</g>`);

const wings = () => frame("#FFE7D2", "#D9764A", `${plate}<g transform="translate(0 2)">${[[100, 132, -14], [130, 124, 12], [150, 142, -6], [112, 150, 20]].map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-20 0 q6 -14 22 -10 q16 4 12 16 q-4 10 -18 8 q-14 -2 -16 -14Z" fill="#C0702A" stroke="#7A3E1D" stroke-width="2.2"/><path d="M-8 -6 q10 -4 18 2" stroke="#E0A060" stroke-width="2.4" stroke-linecap="round" opacity=".8"/></g>`).join("")}${dots(9, 15, 124, 140, 34, ["#D62828", "#F5E6C8"])}</g>`);

const sukutiFire = () => frame("#F8E0D4", "#C46A4A", `${plate}<g transform="translate(0 2)">${Array.from({ length: 7 }, (_, i) => `<rect x="${72 + (i % 4) * 24}" y="${120 + Math.floor(i / 4) * 18}" width="28" height="13" rx="3" fill="#7A3E2A" stroke="#4B2416" stroke-width="1.8" transform="rotate(${(i * 37) % 40 - 20} ${86 + (i % 4) * 24} ${126 + Math.floor(i / 4) * 18})"/>`).join("")}${chilli(150, 128, -12)}${chilli(100, 152, 20)}${dots(10, 17, 120, 140, 36, ["#D62828", "#F08A24"])}</g>`);

const porkSpecial = () => frame("#F6E4DA", "#B0715A", `${plate}<g transform="translate(0 2)">${[[100, 130], [132, 124], [150, 142], [114, 150]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 20})"><rect x="-20" y="-12" width="40" height="24" rx="8" fill="#A85A24" stroke="#6B3417" stroke-width="2.2"/><path d="M-10 -4 q10 6 20 0" stroke="#D08A50" stroke-width="2" fill="none"/></g>`).join("")}${dots(8, 19, 122, 142, 32, ["#D62828", "#59B34A", "#F5E6C8"])}</g>`);

const timurChicken = () => frame("#F3EEDC", "#A8A05E", `${plate}<g transform="translate(0 2)">${[[102, 132], [132, 126], [150, 144]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 22})"><ellipse rx="20" ry="12" fill="#C0702A" stroke="#7A3E1D" stroke-width="2.2"/></g>`).join("")}${Array.from({ length: 12 }, (_, i) => `<circle cx="${86 + (i * 13) % 70}" cy="${118 + (i * 7) % 36}" r="1.8" fill="#6B5E2A"/>`).join("")}${chilli(146, 128, 14)}${leaf(84, 146, 1, 12)}</g>`);

const sausage = (style) => frame("#FFE9D2", "#DF9A55", `${plate}<g transform="translate(0 2)">${[[92, 134, -16], [128, 128, 12], [110, 152, 4], [148, 146, -8]].map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-24" y="-9" width="48" height="18" rx="9" fill="${style === "boiled" ? "#B4674A" : "#9A3F1F"}" stroke="#5E2410" stroke-width="2"/><rect x="-18" y="-6" width="30" height="4" rx="2" fill="#D2764A" opacity=".8"/></g>`).join("")}${style === "chilli" ? chilli(150, 124, 10) + chilli(88, 148, -24) + dots(7, 21, 120, 140, 30, ["#D62828", "#4CA64C"]) : ""}</g>`);

/* ---------------------------------------------------------------- pizza, rice, momo, burger */
const pizza = (topping) => frame("#FFF0CE", "#EFA24C", `<g transform="translate(0 -6)"><circle cx="120" cy="132" r="84" fill="#F0C97F" stroke="#C9992F" stroke-width="4"/><circle cx="120" cy="132" r="70" fill="#F6D98A"/><circle cx="120" cy="132" r="62" fill="#E8B04A"/><circle cx="120" cy="132" r="54" fill="#FFC93C"/><g>${topping === "margherita"
  ? Array.from({ length: 9 }, (_, i) => { const a = i * 0.7, r = 10 + (i * 11) % 40; return `<circle cx="${(120 + Math.cos(a) * r).toFixed(0)}" cy="${(132 + Math.sin(a) * r).toFixed(0)}" r="8" fill="#D62828" stroke="#A31C1C" stroke-width="1.6"/>`; }).join("") + Array.from({ length: 7 }, (_, i) => `<ellipse cx="${90 + (i % 3) * 28}" cy="${104 + Math.floor(i / 3) * 26}" rx="7" ry="4" fill="#4CA64C" transform="rotate(${i * 33} ${90 + (i % 3) * 28} ${104 + Math.floor(i / 3) * 26})"/>`).join("")
  : topping === "funghi"
  ? Array.from({ length: 7 }, (_, i) => `<g transform="translate(${88 + (i % 3) * 26} ${108 + Math.floor(i / 3) * 22})"><path d="M-9 3 q0 -8 9 -8 q9 0 9 8Z" fill="#8B5A3C"/><rect x="-3" y="3" width="6" height="8" rx="2" fill="#EDE0CC"/></g>`).join("")
  : Array.from({ length: 8 }, (_, i) => `<ellipse cx="${88 + (i % 3) * 28}" cy="${106 + Math.floor(i / 3) * 22}" rx="11" ry="7" fill="#C0702A" stroke="#7A3E1D" stroke-width="1.6" transform="rotate(${i * 27} ${88 + (i % 3) * 28} ${106 + Math.floor(i / 3) * 22})"/>`).join("") + (topping === "meat" ? Array.from({ length: 6 }, (_, i) => `<rect x="${82 + (i % 3) * 30}" y="${100 + Math.floor(i / 3) * 30}" width="20" height="9" rx="4" fill="#9A3F1F" stroke="#5E2410" stroke-width="1.4" transform="rotate(${i * 31} ${92 + (i % 3) * 30} ${104 + Math.floor(i / 3) * 30})"/>`).join("") : "")}</g></g><path d="M120 216 l14 -30 -28 0Z" fill="#F0C97F"/>`);

const biryani = (veg) => frame("#FFF0D6", "#D9A24E", `<ellipse cx="120" cy="164" rx="88" ry="32" fill="#2B3A55" stroke="#1D2940" stroke-width="3"/><ellipse cx="120" cy="156" rx="80" ry="27" fill="#F3E7CE"/>${biryaniMound(veg)}<g transform="translate(60 118)"><ellipse rx="16" ry="7" fill="#fff" stroke="#C9D3DD" stroke-width="2"/><ellipse cy="-1" rx="10" ry="3.6" fill="#E8E0CC"/></g>`);
function biryaniMound(veg) {
  const rice = Array.from({ length: 40 }, (_, i) => {
    const a = i * 1.7, r = 4 + (i * 7) % 52;
    return `<rect x="${(120 + Math.cos(a) * r - 5).toFixed(0)}" y="${(128 + Math.sin(a) * r * 0.42 - 2).toFixed(0)}" width="11" height="4" rx="2" fill="${i % 4 === 0 ? "#E8B04A" : i % 3 === 0 ? "#F5E6C0" : "#FBF3DA"}" transform="rotate(${(i * 43) % 70 - 35} ${(120 + Math.cos(a) * r).toFixed(0)} ${(128 + Math.sin(a) * r * 0.42).toFixed(0)})"/>`;
  }).join("");
  const meat = veg
    ? [[100, 120], [136, 116], [148, 132], [112, 136]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-11" y="-7" width="22" height="14" rx="4" fill="#F4C27A" stroke="#C8863A" stroke-width="1.8"/></g>`).join("")
    : [[98, 122], [134, 118], [148, 134], [114, 138]].map(([x, y]) => `<g transform="translate(${x} ${y}) rotate(${(x % 30) - 15})"><ellipse rx="14" ry="9" fill="#B8662A" stroke="#7A3E1D" stroke-width="1.8"/></g>`).join("");
  return `<g transform="translate(0 6)">${rice}${meat}</g>${[[92, 108], [150, 112]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-4" y="-9" width="8" height="18" rx="3" fill="#8B5A3C"/><rect x="-4" y="-9" width="8" height="6" rx="3" fill="#C9A264"/></g>`).join("")}`;
}

const friedRice = (protein) => frame("#FFF2DA", "#DCA95A", `<ellipse cx="120" cy="166" rx="86" ry="30" fill="#fff" stroke="#C9D3DD" stroke-width="3"/><ellipse cx="120" cy="160" rx="74" ry="24" fill="#F6EBD6"/><g transform="translate(0 8)">${Array.from({ length: 46 }, (_, i) => { const a = i * 1.6, r = 4 + (i * 9) % 50; return `<rect x="${(120 + Math.cos(a) * r - 4).toFixed(0)}" y="${(134 + Math.sin(a) * r * 0.4 - 2).toFixed(0)}" width="9" height="3.6" rx="1.8" fill="${i % 3 ? "#F7EEDD" : "#EFE3C8"}" transform="rotate(${(i * 39) % 60 - 30} ${(120 + Math.cos(a) * r).toFixed(0)} ${(134 + Math.sin(a) * r * 0.4).toFixed(0)})"/>`; }).join("")}${protein === "veg"
  ? dots(12, 23, 120, 134, 40, ["#59B34A", "#F08A24", "#4CA64C"])
  : [[102, 128], [136, 124], [118, 140]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 24})"><rect x="-13" y="-8" width="26" height="16" rx="5" fill="${protein === "egg" ? "#FFE14A" : "#C0702A"}" stroke="${protein === "egg" ? "#E0B800" : "#7A3E1D"}" stroke-width="1.8"/></g>`).join("") + dots(7, 25, 120, 138, 34, ["#59B34A", "#F08A24"])}</g>${leaf(78, 148, 1, 20)}`);

const momoSteam = () => frame("#F0F6E8", "#9BC08A", `<ellipse cx="120" cy="150" rx="86" ry="38" fill="#C9A264" stroke="#8B6B35" stroke-width="3"/><ellipse cx="120" cy="146" rx="78" ry="31" fill="#E8D6AE"/><ellipse cx="120" cy="126" rx="78" ry="30" fill="#D9BE8A" stroke="#8B6B35" stroke-width="3"/><ellipse cx="120" cy="124" rx="70" ry="25" fill="#F1E3C0"/>${[[96, 118], [128, 112], [148, 124], [110, 132]].map(([x, y], i) => momo(x, y, 1, i % 2)).join("")}${steam(104)}`);

function momo(cx, cy, s, brown) {
  return `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M-20 8 q0 -22 20 -22 q20 0 20 22 q0 8 -20 8 q-20 0 -20 -8Z" fill="${brown ? "#E8D2A8" : "#F7EBD2"}" stroke="#C9A264" stroke-width="2"/><path d="M-10 -6 q4 8 10 0 q6 8 10 0" fill="none" stroke="#C9A264" stroke-width="1.6"/><ellipse cy="9" rx="20" ry="5" fill="#E4D2AC" opacity=".8"/></g>`;
}

const momoJhol = () => frame("#FFF0DC", "#D98A4E", `${bowl("#E8F0F8")}<g transform="translate(0 2)"><ellipse cx="120" cy="118" rx="62" ry="13" fill="#D9784A"/><ellipse cx="120" cy="118" rx="50" ry="9" fill="#C8623A" opacity=".8"/>${[[104, 112], [130, 108], [142, 122], [110, 126]].map(([x, y], i) => momo(x, y, 0.8, i % 2)).join("")}${[[88, 112], [154, 116]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#4CA64C"/>`).join("")}</g>${steam(96)}`);

const burger = () => frame("#FFE3B3", "#FFB866", `<path d="M44 176 q0 18 14 20 H182 q14 -2 14 -20Z" fill="#E8B766" stroke="#B9822F" stroke-width="3"/><path d="M44 150 H198 l-10 14 -14 -9 -16 12 -16 -11 -16 11 -16 -11 -16 12 -16 -10 -12 9Z" fill="#FFC93C" stroke="#D9A00F" stroke-width="2.5"/><rect x="44" y="122" width="152" height="24" rx="12" fill="#B8662A" stroke="#85471B" stroke-width="2.5"/><path d="M58 130 h26 M104 136 h30 M150 130 h26" stroke="#E0A060" stroke-width="3" stroke-linecap="round" opacity=".7"/><path d="M38 116 q12 -14 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 v10 H38Z" fill="#59B34A" stroke="#3D8A33" stroke-width="2.5"/><path d="M44 84 q-6 -30 14 -34 H182 q20 4 14 34Z" fill="#E8B766" stroke="#B9822F" stroke-width="3"/><path d="M44 86 q76 -8 152 0" fill="none" stroke="#F6D99B" stroke-width="5" opacity=".7"/><circle cx="86" cy="66" r="2" fill="#FBEBC6"/><circle cx="112" cy="62" r="2" fill="#FBEBC6"/><circle cx="140" cy="66" r="2" fill="#FBEBC6"/><circle cx="164" cy="64" r="2" fill="#FBEBC6"/>`);

/* ---------------------------------------------------------------- cakes */
const cake = ({ sponge, frost, top, label }) => frame(top[0], top[1], `<g transform="translate(0 6)"><ellipse cx="120" cy="188" rx="76" ry="12" fill="#000" opacity=".12"/><path d="M52 186 V132 q0 -14 68 -14 q68 0 68 14 v54 q0 8 -68 8 q-68 0 -68 -8Z" fill="${sponge}" stroke="#B98A63" stroke-width="3"/><path d="M52 150 q68 12 136 0 v10 q-68 12 -136 0Z" fill="#fff" opacity=".55"/><path d="M44 130 q0 -16 76 -16 q76 0 76 16 q0 16 -76 16 q-76 0 -76 -16Z" fill="${frost}" stroke="#00000022" stroke-width="2"/><ellipse cx="120" cy="128" rx="76" ry="16" fill="${frost}"/><ellipse cx="120" cy="124" rx="62" ry="12" fill="#fff" opacity=".25"/>${label === "kitkat" ? Array.from({ length: 11 }, (_, i) => `<rect x="${58 + i * 12}" y="98" width="8" height="34" rx="2" fill="#C8332F" stroke="#8B1F1C" stroke-width="1.4"/>`).join("") : label === "fruit" ? [[86, 112], [112, 106], [140, 112], [158, 120]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="9" fill="${["#F2506A", "#B07CC6", "#F08A24", "#C8332F"][i]}" stroke="#A31C1C" stroke-width="1.6"/></g>`).join("") : label === "choc" ? Array.from({ length: 9 }, (_, i) => `<rect x="${66 + (i % 5) * 22}" y="${104 + Math.floor(i / 5) * 16}" width="16" height="11" rx="3" fill="#5E3A22" stroke="#3E2314" stroke-width="1.4"/>`).join("") : Array.from({ length: 7 }, (_, i) => `<circle cx="${78 + i * 14}" cy="${112 + (i % 2) * 8}" r="6" fill="#fff" opacity=".85"/>`).join("")}${label === "candle" ? `<rect x="117" y="76" width="6" height="26" rx="3" fill="#F7E1B0"/><path d="M120 70 q6 -8 0 -14 q-6 6 0 14Z" fill="#FFC93C"/>` : ""}</g>`);

const bento = () => frame("#FFF0F4", "#F0A8C0", `<g transform="translate(0 6)"><ellipse cx="120" cy="190" rx="64" ry="11" fill="#000" opacity=".12"/><path d="M62 186 V138 q0 -12 58 -12 q58 0 58 12 v48 q0 8 -58 8 q-58 0 -58 -8Z" fill="#F7E7D2" stroke="#C9A264" stroke-width="3"/><ellipse cx="120" cy="134" rx="58" ry="13" fill="#FDF3E3" stroke="#C9A264" stroke-width="2.5"/><ellipse cx="120" cy="132" rx="46" ry="9" fill="#F2506A" opacity=".25"/>${[[98, 126], [126, 122], [146, 132]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="11" fill="${["#F2506A", "#B07CC6", "#FFC93C"][i]}" stroke="#A31C1C" stroke-width="1.6"/><circle cx="-3" cy="-3" r="3" fill="#fff" opacity=".6"/></g>`).join("")}<rect x="112" y="84" width="8" height="46" rx="4" fill="#C9A06B"/><path d="M120 82 q12 -12 20 -4 q-10 10 -20 4Z" fill="#F2506A" stroke="#A31C1C" stroke-width="1.6"/></g>`);

const miniCake = () => frame("#FFF3EE", "#F2B48E", `<g transform="translate(0 10)"><ellipse cx="120" cy="182" rx="54" ry="10" fill="#000" opacity=".12"/><path d="M76 180 V146 q0 -10 44 -10 q44 0 44 10 v34 q0 7 -44 7 q-44 0 -44 -7Z" fill="#F0C97F" stroke="#B98A63" stroke-width="3"/><ellipse cx="120" cy="142" rx="44" ry="11" fill="#FFF3D6" stroke="#C9A264" stroke-width="2.5"/><ellipse cx="120" cy="140" rx="33" ry="7" fill="#F2506A" opacity=".3"/>${[[104, 136], [132, 133]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" fill="${["#F2506A", "#FFC93C"][i]}" stroke="#A31C1C" stroke-width="1.4"/>`).join("")}</g>`);

const cupcake = (extra) => frame("#FFF0F6", "#F5A6C4", `<g transform="translate(0 8)"><ellipse cx="120" cy="188" rx="48" ry="10" fill="#000" opacity=".12"/><path d="M84 148 H156 L146 186 q-2 6 -26 6 q-24 0 -26 -6Z" fill="#F5D79A" stroke="#C9A264" stroke-width="3"/><path d="M96 156 l4 30 M120 156 v30 M144 156 l-4 30" stroke="#C9A264" stroke-width="2" opacity=".7"/><path d="M78 148 q-2 -30 42 -30 q44 0 42 30 q-6 10 -42 10 q-36 0 -42 -10Z" fill="#F7C2D4" stroke="#D98AA8" stroke-width="3"/><path d="M86 130 q14 -10 32 -4 q18 6 34 -2" fill="none" stroke="#fff" stroke-width="4" opacity=".6"/><circle cx="120" cy="108" r="9" fill="#C8332F" stroke="#8B1F1C" stroke-width="2"/><path d="M120 100 q4 -10 12 -12" stroke="#4CA64C" stroke-width="2.5" fill="none"/>${extra ? [[96, 140], [144, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#FFC93C"/>`).join("") : ""}</g>`);

/* ---------------------------------------------------------------- tiles */
const TILES = {
  "roti": roti(), "muesli": muesli(),
  "omelette": omelette(false), "omelette-cheese": omelette(true),
  "egg-sunnyside": sunnyside(), "pancake": pancake(), "toast-jam": toastJam(),
  "breakfast-set": breakfastSet(false), "breakfast-american": breakfastSet(true),
  "corn": corn(), "potato": potato(), "paneer-chilli": paneerChilli(), "mushroom": mushroom(),
  "peanuts": peanuts(), "waiwai": waiwai(), "chatpate": chatpate(), "papad": papad(),
  "pakauda": pakauda(false), "pakauda-paneer": pakauda(true),
  "fries": fries(), "chips-chilli": chipsChilli(),
  "wrap-paneer": wrapArt("veg"), "wrap-chicken": wrapArt("chicken"), "wrap-fish": wrapArt("fish"),
  "noodles-veg": noodles("veg"), "noodles-chicken": noodles("chicken"), "noodles-pork": noodles("pork"),
  "noodles-egg": noodles("egg"), "noodles-mixed": noodles("mixed"),
  "salad-garden": salad(false), "salad-fruit": salad(true),
  "sadeko-chicken": sadeko("chicken"), "sadeko-pork": sadeko("pork"), "sadeko-sukuti": sadeko("sukuti"),
  "choila": choila(), "chilli-chicken": chilliMeat("chicken"), "chilli-pork": chilliMeat("pork"),
  "wings": wings(), "sukuti-fire": sukutiFire(), "pork-special": porkSpecial(), "timur-chicken": timurChicken(),
  "sausage-fried": sausage("fried"), "sausage-chilli": sausage("chilli"), "sausage-boiled": sausage("boiled"),
  "pizza-margherita": pizza("margherita"), "pizza-funghi": pizza("funghi"),
  "pizza-chicken": pizza("chicken"), "pizza-meat": pizza("meat"),
  "biryani-chicken": biryani(false), "biryani-veg": biryani(true),
  "friedrice-chicken": friedRice("chicken"), "friedrice-veg": friedRice("veg"), "friedrice-egg": friedRice("egg"),
  "momo-steam": momoSteam(), "momo-jhol": momoJhol(),
  "burger-club": burger(),
  "cake-vanilla": cake({ sponge: "#F5E6C8", frost: "#FFF8EE", top: ["#FFF6E6", "#EBD2A8"], label: "plain" }),
  "cake-chocolate": cake({ sponge: "#7A4A2A", frost: "#5E3A22", top: ["#F2E3D2", "#C9A98A"], label: "choc" }),
  "cake-strawberry": cake({ sponge: "#F7D2C8", frost: "#F7A6B8", top: ["#FFE7EE", "#F0A0B8"], label: "fruit" }),
  "cake-pineapple": cake({ sponge: "#F7E7B8", frost: "#FFF3C4", top: ["#FFF8DC", "#EBD27A"], label: "plain" }),
  "cake-black-forest": cake({ sponge: "#5E3A22", frost: "#F2E3D2", top: ["#EFE0D2", "#B08A6A"], label: "choc" }),
  "cake-white-forest": cake({ sponge: "#F5E6C8", frost: "#FFFBF2", top: ["#FFFCF5", "#E8DCC8"], label: "fruit" }),
  "cake-butterscotch": cake({ sponge: "#E8C27A", frost: "#D9A24E", top: ["#FFEFD0", "#DCA95A"], label: "plain" }),
  "cake-mocha": cake({ sponge: "#8B5A3C", frost: "#A97458", top: ["#EFE0D2", "#C9A264"], label: "choc" }),
  "cake-red-velvet": cake({ sponge: "#9A2F3A", frost: "#FFFBF2", top: ["#FFEFF0", "#E8A0A8"], label: "fruit" }),
  "cake-kitkat": cake({ sponge: "#5E3A22", frost: "#7A4A2A", top: ["#F7E7D2", "#C94A4A"], label: "kitkat" }),
  "cake-truffle": cake({ sponge: "#3E2314", frost: "#4B2A18", top: ["#F0E0D2", "#9A6A4A"], label: "choc" }),
  "cake-blueberry": cake({ sponge: "#F5E6C8", frost: "#8E7BC6", top: ["#F2E9FF", "#A99BD9"], label: "fruit" }),
  "cake-caramel": cake({ sponge: "#E8C27A", frost: "#C9932F", top: ["#FFF0D2", "#D9A24E"], label: "plain" }),
  "bento-cake": bento(), "mini-cake": miniCake(), "cupcake": cupcake(false), "cupcake-extra": cupcake(true),
};

/* ---------------------------------------------------------------- which picture for which dish */
const SAM_DIR_FILE = (c, n) => {
  const s = n.toLowerCase();
  const has = (...w) => w.some((x) => s.includes(x));
  if (c === "Nepali Breakfast") return "roti";
  if (c === "English Breakfast") {
    if (has("muesli")) return "muesli";
    if (has("cheese")) return "omelette-cheese";
    if (has("omelette")) return "omelette";
    if (has("sunny")) return "egg-sunnyside";
    if (has("pancake")) return "pancake";
    if (has("butter jam")) return "toast-jam";
    if (has("american")) return "breakfast-american";
    if (has("regular")) return "breakfast-set";
  }
  if (c === "Veg. Appetizer") {
    if (has("makai")) return "corn";
    if (has("aaloo")) return "potato";
    if (has("paneer chilli")) return "paneer-chilli";
    if (has("mushroom")) return "mushroom";
    if (has("peanut")) return "peanuts";
    if (has("wai wai")) return "waiwai";
    if (has("chatpate")) return "chatpate";
    if (has("papad")) return "papad";
    if (has("paneer pakauda")) return "pakauda-paneer";
    if (has("pakauda")) return "pakauda";
    if (has("fries")) return "fries";
    if (has("chips")) return "chips-chilli";
  }
  if (c === "WRAP") return has("paneer") ? "wrap-paneer" : has("fish") ? "wrap-fish" : "wrap-chicken";
  if (c === "Hakka Noodles") {
    if (has("chicken")) return "noodles-chicken";
    if (has("pork")) return "noodles-pork";
    if (has("egg")) return "noodles-egg";
    if (has("mixed")) return "noodles-mixed";
    return "noodles-veg";
  }
  if (c === "Salad") return has("fruit") ? "salad-fruit" : "salad-garden";
  if (c === "Non-Veg Appetizer") {
    if (has("high voltage")) return "pork-special";
    if (has("timur")) return "timur-chicken";
    if (has("wings")) return "wings";
    if (has("choila")) return "choila";
    if (has("sukuti fire")) return "sukuti-fire";
    if (has("sukuti")) return "sadeko-sukuti";
    if (has("sadeko")) return has("pork") ? "sadeko-pork" : "sadeko-chicken";
    if (has("chilli")) return has("pork") ? "chilli-pork" : "chilli-chicken";
  }
  if (c === "Sausage") return has("chilli") ? "sausage-chilli" : has("boiled") ? "sausage-boiled" : "sausage-fried";
  if (c === "Pizza") {
    if (has("meat")) return "pizza-meat";
    if (has("funghi")) return "pizza-funghi";
    if (has("smoke")) return "pizza-chicken";
    return "pizza-margherita";
  }
  if (c === "Biryani") return has("veg") ? "biryani-veg" : "biryani-chicken";
  if (c === "Fried Rice") {
    if (has("veg")) return "friedrice-veg";
    if (has("egg")) return "friedrice-egg";
    return "friedrice-chicken";
  }
  if (c === "Mo: Mo") return has("jhol") ? "momo-jhol" : "momo-steam";
  if (c === "Burger") return "burger-club";
  return null;
};

const ST_FILE = (c, n) => {
  const s = n.toLowerCase();
  if (s.includes("bento with cupcake") && s.includes("extra")) return "cupcake-extra";
  if (s.includes("bento with cupcake")) return "cupcake";
  if (s.includes("bento")) return "bento-cake";
  if (s.includes("mini")) return "mini-cake";
  if (s.includes("kitkat")) return "cake-kitkat";
  if (s.includes("truffle")) return "cake-truffle";
  if (s.includes("blueberry")) return "cake-blueberry";
  if (s.includes("caramel")) return "cake-caramel";
  if (s.includes("red velvet")) return "cake-red-velvet";
  if (s.includes("black forest")) return "cake-black-forest";
  if (s.includes("white forest")) return "cake-white-forest";
  if (s.includes("butterscotch")) return "cake-butterscotch";
  if (s.includes("mocha")) return "cake-mocha";
  if (s.includes("white chocolate")) return "cake-white-forest";
  if (s.includes("strawberry")) return "cake-strawberry";
  if (s.includes("pineapple")) return "cake-pineapple";
  if (s.includes("vanilla") || s.includes("choco")) return s.includes("chocolate") || s.includes("choco") && !s.includes("vanilla") ? "cake-chocolate" : "cake-vanilla";
  if (s.includes("chocolate")) return "cake-chocolate";
  return "cake-vanilla";
};

/* ---------------------------------------------------------------- read the menu CSVs */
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

const PLACES = [
  { slug: "sam-cafe-restro", dir: SAM_DIR, csv: "documents/menu-import/sam-cafe-restro.csv", file: SAM_DIR_FILE },
  { slug: "sweet-treats", dir: ST_DIR, csv: "documents/menu-import/sweet-treats-dharan.csv", file: ST_FILE },
];

/** A malformed drawing would make sharp throw an unreadable XML error later, so check the tags first. */
function brokenTags(svg) {
  const stack = [];
  for (const t of svg.match(/<\/?[a-zA-Z][^>]*>/g) || []) {
    if (t.endsWith("/>") || /^<(br|img|hr|path|rect|circle|ellipse|line|polyline|polygon|stop|use)\b/.test(t)) continue;
    const name = t.match(/<\/?([a-zA-Z]+)/)[1];
    if (t.startsWith("</")) { if (stack.pop() !== name) return `stray </${name}>`; }
    else stack.push(name);
  }
  return stack.length ? `unclosed <${stack.join(">, <")}>` : null;
}

(async () => {
  const broken = Object.entries(TILES).filter(([, svg]) => brokenTags(svg));
  if (broken.length) {
    broken.forEach(([k, svg]) => console.error(`${k}: ${brokenTags(svg)}`));
    process.exit(1);
  }
  const used = new Set();
  let sql = `-- Attaches the drawn menu pictures (public/images/menu/sam-cafe-restro/ and .../sweet-treats/) to the
-- dishes imported from the printed cards. Safe to run again; it only fills items that have no picture yet.
`;
  const unmapped = [];
  for (const place of PLACES) {
    const rows = readCsv(place.csv);
    const pairs = [];
    for (const r of rows) {
      const f = place.file(r.category, r.name);
      if (!f || !TILES[f]) { unmapped.push(`${r.category} / ${r.name}`); continue; }
      used.add(f);
      pairs.push([r.name, f]);
    }
    sql += `update public.items i set image_url = '/images/menu/${place.slug}/' || v.file || '.webp'\nfrom public.places p, (values\n`;
    sql += pairs.map(([n, f]) => `  (${`'${n}'`}, '${f}')`).join(",\n");
    sql += `\n) as v(item, file)\nwhere p.slug = '${place.slug}' and i.place_id = p.id and i.name = v.item and i.image_url is null;\n`;
  }
  sql += `\n-- Check: how many dishes have a picture now\nselect p.name as place, count(*) filter (where i.image_url is not null) as with_picture,\n       count(*) as dishes\nfrom public.items i join public.places p on p.id = i.place_id\nwhere p.slug in ('sam-cafe-restro', 'sweet-treats')\ngroup by p.name order by p.name;\n`;

  if (unmapped.length) { console.error("UNMAPPED DISHES:", unmapped); process.exit(1); }

  // Draw the tiles the two menus actually use.
  for (const place of PLACES) {
    fs.mkdirSync(place.dir, { recursive: true });
    const rows = readCsv(place.csv);
    const files = [...new Set(rows.map((r) => place.file(r.category, r.name)))];
    for (const f of files) {
      await sharp(Buffer.from(TILES[f])).resize(240, 240).webp({ quality: 88 }).toFile(place.dir + f + ".webp");
    }
    console.log(`${place.slug}: ${files.length} pictures written (${rows.length} dishes)`);
  }

  fs.writeFileSync(SQL_PATH, sql);
  console.log("sql:", SQL_PATH);

  // Contact sheet so the pictures can be reviewed at a glance.
  const all = [...new Set([...PLACES.flatMap((p) => readCsv(p.csv).map((r) => p.file(r.category, r.name)))])];
  const thumbs = await Promise.all(all.map((f) => {
    const place = PLACES.find((p) => readCsv(p.csv).some((r) => p.file(r.category, r.name) === f));
    return sharp(place.dir + f + ".webp").resize(150, 150).toBuffer().then((b) => ({ b, f }));
  }));
  const cols = 8, cell = 150;
  const sheet = sharp({ create: { width: cols * cell, height: Math.ceil(thumbs.length / cols) * (cell + 22), channels: 3, background: "#eef2f7" } });
  const layers = [];
  thumbs.forEach((t, i) => layers.push({ input: t.b, left: (i % cols) * cell, top: Math.floor(i / cols) * (cell + 22) }));
  for (let i = 0; i < thumbs.length; i++) {
    const label = Buffer.from(`<svg width="${cell}" height="22"><text x="${cell / 2}" y="15" font-family="Segoe UI, Arial" font-size="11" fill="#334" text-anchor="middle">${thumbs[i].f}</text></svg>`);
    layers.push({ input: label, left: (i % cols) * cell, top: Math.floor(i / cols) * (cell + 22) + cell });
  }
  await sheet.composite(layers).png().toFile(SHEET);
  console.log("contact sheet:", SHEET, `(${thumbs.length} pictures)`);
})();
