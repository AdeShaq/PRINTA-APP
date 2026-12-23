// Builds PRINTA's guidelines from brand.js. Each quiet page states one rule on the left and proves it on the right.
// ?all in the address shows every page in one scroll. render.mjs draws page n with --at n.
import { B } from "./brand.js";
import { scenes } from "./scenes.js";
import { qrSVG, halftone, qrParts } from "./qrart.js";
const [ink, blue, paper, canary] = B.colours.map((c) => c.hex), root = document.documentElement.style;
B.colours.forEach((c, i) => { root.setProperty("--c" + i, c.hex); root.setProperty("--on" + i, c.on); });

// The tile is ink. On ink it turns paper. The P is always Scan blue.
const logo = (tile = ink, p = blue, more = "") => `<svg viewBox="0 0 100 100" ${more}><path d="${B.tile}" fill="${tile}"/><path d="${B.p}" fill="${p}"/></svg>`;
const ground = { [ink]: [paper, blue, paper], [blue]: [ink, blue, "#FFFFFF"], [paper]: [ink, blue, ink], [canary]: [ink, blue, ink] };
const lock = (on = paper, size = 92) => { const [t, p, w] = ground[on]; return `<div class="lock" style="font-size:${size}px;color:${w}">${logo(t, p)}<span>${B.name}</span></div>`; };
const one = (fill, d = B.mark, more = "") => `<svg viewBox="0 0 100 100" ${more}><path d="${d}" fill="${fill}" fill-rule="evenodd"/></svg>`;
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rule = (title, ...text) => `<div class="rule"><h2>${title}</h2>${text.map((t) => `<p>${t}</p>`).join("")}</div>`;
const pages = [], page = (cls, html, after) => pages.push({ cls, html, after });
const photo = (n, words = "") => page("", `<canvas class="fill" width="1920" height="1080"></canvas>${words}`, (s) => scenes[n](s.querySelector("canvas")));
const label = (t, colour = ink) => `<div class="m" style="position:absolute;left:90px;bottom:64px;font-size:22px;color:${colour}">${t}</div>`;

// 0 Cover: the tile, huge, cropped by two edges.
page("tan", `${logo(ink, blue, 'style="position:absolute;width:1500px;left:760px;top:-260px"')}<div style="position:absolute;left:84px;top:78px">${lock(blue, 84)}</div><div class="foot d" style="font-size:64px;bottom:120px;color:#fff">Brand guidelines</div><div class="foot m" style="color:#fff">${B.domain} · 2026</div>`);
// 1 The idea
page("ox", `<h1 style="position:absolute;left:84px;top:84px;width:1300px;font-size:168px">${B.idea}</h1><p style="position:absolute;left:90px;bottom:84px;width:640px;font-size:30px">${B.ideaMore}</p><div style="position:absolute;right:90px;bottom:84px;display:flex;gap:64px">${[one(paper, B.steps[0]), one(paper, B.steps[1]), logo(paper, blue)].map((m, i) => `<figure style="width:240px">${m}<figcaption class="m" style="margin-top:26px;font-size:22px">${B.stepNames[i]}</figcaption></figure>`).join("")}</div>`);
// 2 The logo on each ground
page("", rule("The logo", "The tile, the name, side by side. It is the same logo as in the app.", "The tile is ink. On an ink ground it turns paper. The P is always Scan blue.") + `<div class="show grid" style="grid-template:1fr 1fr/1fr 1fr">${B.colours.map((c) => `<div class="cell" style="background:${c.hex}">${lock(c.hex)}<span class="cap m" style="color:${c.on}">On ${c.name.toLowerCase()}</span></div>`).join("")}</div>`);
// 3 Space and smallest size
page("", rule("Room to breathe", "Keep a quarter of the tile clear on every side: the width of the P's stem, twice.", "Smallest: 16 px for the tile alone, the browser tab. 24 mm with the name, on a sticker.") + `<div class="show" style="background:#fff"><svg viewBox="0 0 1360 1080" class="fill" style="position:absolute"><g transform="translate(330 230) scale(5.4)"><path d="${B.tile}" fill="${ink}"/><path d="${B.p}" fill="${blue}"/><g fill="none" stroke="${blue}" stroke-width=".3"><path d="M-40 0H140M-40 100H140M0 -40V140M100 -40V140"/><rect x="-25" y="-25" width="150" height="150" stroke-dasharray="1.4 1.4"/><path d="M35 -25V0M45 -25V0" stroke="${ink}"/></g></g></svg><div style="position:absolute;right:70px;bottom:60px;display:flex;align-items:flex-end;gap:34px">${[16, 24, 32, 64].map((n) => `<div style="width:${n}px">${logo()}</div>`).join("")}</div></div>`);
// 4 What not to do
const bad = [
  ["Do not recolour the P", logo(ink, canary)],
  ["Do not square the corners", `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="${ink}"/><path d="${B.p}" fill="${blue}"/></svg>`],
  ["Do not outline it", `<svg viewBox="0 0 100 100"><path d="${B.mark}" fill="none" stroke="${ink}" stroke-width="2.5"/></svg>`],
  ["Do not stretch it", logo(ink, blue, 'style="transform:scale(1.45,.8)"')],
  ["Do not add glow", logo(ink, blue, `style="filter:drop-shadow(0 0 22px ${blue}) drop-shadow(0 0 8px ${blue})"`)],
  ["Do not turn it", logo(ink, blue, 'style="transform:rotate(-14deg)"')],
];
page("", rule("Leave it alone", "People already know this tile from the app and the counter. Every copy has to look like every other copy.") + `<div class="show grid" style="grid-template:1fr 1fr/repeat(3,1fr);gap:2px;background:${ink}">${bad.map(([t, m]) => `<div class="cell" style="background:${paper}"><div style="width:200px;margin-top:-50px">${m}</div><span class="cap">${t}</span></div>`).join("")}</div>`);
// 5 Colour
page("", `<div style="display:flex;height:100%">${B.colours.map((c, i) => { const r = ratio(c.hex, c.on); return `<div style="flex:${Math.max(c.share, 12)};background:${c.hex};color:${c.on};padding:78px 34px 64px;display:flex;flex-direction:column;justify-content:space-between"><div><div class="d" style="font-size:${i === 3 ? 40 : 60}px">${c.name}</div><p style="margin-top:22px;max-width:360px">${c.use}</p>${i < 3 ? `<p style="margin-top:18px;max-width:360px;opacity:.75;font-size:22px">From ${c.from.toLowerCase()}.</p>` : ""}</div><div><div class="d" style="font-size:${i === 3 ? 76 : 190}px;margin-left:-.04em">${c.share}</div><p class="m" style="margin-top:20px;font-size:22px">${c.hex}<br>Type ${r.toFixed(1)}:1</p></div></div>`; }).join("")}</div>`);
// 6 Type
page("ox", `<div class="d" style="position:absolute;left:78px;top:64px;font-size:250px;letter-spacing:-.05em;line-height:.92">Scan. Send.<br><span style="color:${blue}">Pick up.</span></div><div class="m" style="position:absolute;left:90px;top:575px;font-size:56px;color:${canary}">${B.type[1].sample}</div><div style="position:absolute;left:90px;right:90px;bottom:72px;display:grid;grid-template-columns:repeat(3,1fr);gap:60px">${B.type.map((t) => `<div><p style="font-size:36px;font-family:${t.font};font-weight:${t.weight};letter-spacing:${t.tracking}em">${t.name} ${t.weight}</p><p style="margin-top:14px;font-size:24px">${t.use}<br><span class="m" style="font-size:20px;opacity:.75">Tracking ${t.tracking}em · OFL licence</span></p></div>`).join("")}</div>`);
// 7 The scan: the logo is the code
page("", rule("The tile is the code", "On every counter, the QR corners are drawn as our tiles and the centre carries the P. Every module is a tiny tile, the same shape as the logo.", "This one is real and tested: it opens the shop-code page. Test every code with two phones before it goes to print.") + `<div class="show" style="background:${paper};display:grid;place-items:center">${qrSVG({ ground: "#FFFFFF", style: "width:780px;height:780px" })}</div>`);
// 8 Pattern: modules and tiles on one grid, one canary
const pat = () => { const n = 48, rows = 27, s = 40; let d = "", tiles = "", ps = "", c = ""; let k = 7;
  const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  const spots = [[3, 3], [17, 14], [31, 4], [41, 18], [8, 19], [26, 22], [44, 2]];
  const busy = (x, y) => spots.some(([a, b]) => x >= a - 1 && x <= a + 7 && y >= b - 1 && y <= b + 7);
  for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) { const r = rnd(); if (!busy(x, y) && r < 0.5) { const a = x * s + 2, b = y * s + 2, w = s - 4, q = 12; const p = `M${a + q} ${b}h${w - 2 * q}a${q} ${q} 0 0 1 ${q} ${q}v${w - 2 * q}a${q} ${q} 0 0 1 ${-q} ${q}h${-w + 2 * q}a${q} ${q} 0 0 1 ${-q} ${-q}v${-w + 2 * q}a${q} ${q} 0 0 1 ${q} ${-q}Z`; if (x === 37 && y === 12) c += p; else d += p; } else if (x === 37 && y === 12) { const a = x * s + 2, b = y * s + 2, q = 12; c += `M${a + q} ${b}h12a12 12 0 0 1 12 12v12a12 12 0 0 1 -12 12h-12a12 12 0 0 1 -12 -12v-12a12 12 0 0 1 12 -12Z`; } }
  spots.forEach(([a, b], i) => { tiles += `<g transform="translate(${a * s} ${b * s}) scale(${(7 * s) / 100})"><path d="${B.tile}" fill="${ink}"/><path d="${B.p}" fill="${i === 3 ? paper : blue}"/></g>`; });
  return `<svg class="fill" viewBox="0 0 1920 1080" style="position:absolute"><path d="${d}" fill="${ink}"/><path d="${c}" fill="${canary}"/>${tiles}</svg>`; };
page("tan", pat() + label("Pattern: small tiles and big tiles on one 40 px grid. One small tile is canary.", "#fff"));
// 9 Window: the tile holds a halftone picture
page("", `<canvas class="fill" width="1920" height="1080" style="clip-path:url(#win)"></canvas><svg width="0" height="0" style="position:absolute"><clipPath id="win"><path transform="translate(700 -180) scale(14)" d="${B.tile}"/></clipPath></svg>` + rule("A window", "The tile can hold a picture, printed as dots: our blue on ink, one canary patch.", "Crop it by two page edges. Once per layout, never small."), (s) => { const cv = s.querySelector("canvas"), g = cv.getContext("2d"); g.fillStyle = ink; g.fillRect(0, 0, 1920, 1080); halftone(g, 1920, 1080, 26, blue, (x, y) => Math.max(0, Math.min(1, 1.25 - Math.hypot(x - 0.62, y - 0.38) * 1.9 + 0.12 * Math.sin(x * 19) * Math.cos(y * 13)))); halftone(g, 1920, 1080, 26, canary, (x, y) => (Math.hypot(x - 0.83, y - 0.78) < 0.07 ? 0.85 : 0)); });
// 10 Voice
page("", rule("How we talk", B.voiceRule) + `<div class="show" style="padding:88px 90px 0 0"><table><tr><td style="border-top:0;padding-top:0"></td><td style="border-top:0;padding-top:0">Like this</td><td style="border-top:0;padding-top:0">Not this</td></tr>${B.voice.map(([w, y, n]) => `<tr><td style="width:220px;font-size:24px">${w}</td><td class="d" style="font-size:42px;line-height:1.12;width:660px">${y}</td><td style="opacity:.6">${n}</td></tr>`).join("")}</table></div>`);
// 11 Who we talk to: one line each
page("ox", `<div style="position:absolute;inset:84px 90px;display:grid;grid-template-columns:1fr 1fr;gap:70px 90px">${B.lines.map((l, i) => `<div><p class="m" style="font-size:22px;color:${i === 2 ? canary : blue};margin-bottom:20px">${l.for}</p><div class="d" style="font-size:72px;line-height:1">${l.head.replace(/\n/g, "<br>")}</div><p style="margin-top:20px;font-size:26px;opacity:.8">${l.sub}</p></div>`).join("")}</div>`);
// 12 to 17: the brand out in the world, one shoot
for (let i = 0; i < scenes.length; i++) photo(i);
// Last: the poster line
page("ox", `${logo(paper, blue, 'style="position:absolute;width:1300px;left:-380px;top:200px"')}<div class="d" style="position:absolute;right:90px;top:84px;font-size:120px;text-align:right">${B.poster.join("<br>")}</div><div class="m" style="position:absolute;right:90px;bottom:78px;font-size:28px">${B.domain}</div>`);

const all = location.search.includes("all"); if (all) document.body.className = "all";
const nodes = pages.map((p) => { const s = document.createElement("section"); s.className = p.cls; s.innerHTML = p.html; document.body.append(s); return s; }), done = new Set();
const draw = (n) => { if (!done.has(n)) { done.add(n); pages[n].after?.(nodes[n]); } nodes.forEach((s, i) => s.classList.toggle("on", i === n)); };
window.ready = Promise.all(["600 40px Display", "400 40px Text", "500 40px Text", "500 40px Mono", "700 40px Mono"].map((f) => document.fonts.load(f))).then(() => { if (all) nodes.forEach((_, i) => draw(i)); });
window.renderAt = (n) => draw(Math.min(pages.length - 1, Math.floor(n)));
window.FILM = { duration: pages.length, fps: 1 };
