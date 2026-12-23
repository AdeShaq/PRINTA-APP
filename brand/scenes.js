// PRINTA out in the world. One shoot: same sun, same window, brand colours as backdrops. Units are centimetres.
import { B } from "./brand.js";
import { shoot, art, sheet, mug, solid, markShapes, stuff } from "./mockup.js";
import { drawQR, drawLogo, halftone } from "./qrart.js";
const [ink, blue, paper, canary] = B.colours.map((c) => c.hex);
const font = { Display: [600, -0.04], Text: [400, -0.01], Mono: [500, 0] };
const text = (g, s, x, y, size, colour, { f = "Display", align = "left", lh = 1.02, weight } = {}) => { const [w, t] = font[f]; g.font = `${weight ?? w} ${size}px ${f}`; g.letterSpacing = t * size + "px"; g.fillStyle = colour; g.textAlign = align; g.textBaseline = "alphabetic"; s.split("\n").forEach((l, i) => g.fillText(l, x, y + i * size * lh)); };
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
const pill = (g, x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const lockup = (g, x, y, size, tile, p, word) => { drawLogo(g, x, y, size, tile, p); text(g, B.name, x + size * 1.26, y + size * 0.74, size * 0.7, word, { weight: 600 }); };

// The A4 counter poster: the one object every shop gets.
const counter = () => art(1680, 2376, (g, w, h) => {
  fill(g, w, h, blue);
  lockup(g, 120, 120, 120, ink, blue, "#fff");
  text(g, "Scan. Send.\nPick up.", 112, 470, 205, "#fff", { lh: 0.98 });
  box(g, 120, 860, w - 240, 1080, 64, "#fff");
  drawQR(g, w / 2 - 400, 900, 800, { ground: "#fff" });
  text(g, "Or type this shop's code", w / 2, 1830, 54, ink, { f: "Text", align: "center" });
  pill(g, w / 2 - 330, 1990, 660, 150, canary); text(g, B.shopCode, w / 2, 2093, 92, ink, { f: "Mono", align: "center" });
  text(g, "Pay by transfer in the app.\nCollect at the counter.", w / 2, 2245, 46, "#fff", { f: "Text", align: "center", lh: 1.3 });
});
// Round sticker for the door and the till.
const roundSticker = (bg, tile, p, word) => art(1024, 1024, (g, w, h) => { fill(g, w, h, bg); drawLogo(g, w / 2 - 230, 190, 460, tile, p); text(g, "Scan to print here", w / 2, 820, 72, word, { align: "center" }); });
// Square sticker: the tile itself.
const tileSticker = art(1024, 1024, (g, w, h) => { fill(g, w, h, ink); g.fillStyle = blue; g.save(); g.scale(w / 100, h / 100); g.fill(new Path2D(B.p)); g.restore(); });
// The pickup pass a remote customer shows at the counter.
const pass = () => art(960, 1680, (g, w, h) => {
  fill(g, w, h, paper);
  lockup(g, 70, 70, 76, ink, blue, ink);
  text(g, "PICKUP PASS", 70, 280, 40, ink, { f: "Mono" });
  text(g, B.shopCode, 66, 420, 128, ink, { f: "Mono", weight: 700 });
  g.fillStyle = ink; g.fillRect(70, 480, w - 140, 4);
  [["Final_Project_Ch3.pdf", ""], ["48 pages · A4 · B/W", ""], ["Copies", "2"], ["Binding", "Spiral"], ["Ready", "2:40pm"]].forEach(([a, b], i) => { text(g, a, 70, 570 + i * 72, 38, ink, { f: "Mono" }); text(g, b, w - 70, 570 + i * 72, 38, ink, { f: "Mono", align: "right" }); });
  pill(g, 70, 960, w - 140, 120, canary); text(g, "PAID  ₦2,400", w / 2, 1040, 54, ink, { f: "Mono", weight: 700, align: "center" });
  drawQR(g, w / 2 - 230, 1120, 460, { ground: paper });
  halftone(g, w, h, 22, blue, (x, y) => Math.max(0, (y - 0.93) * 12));
});
// The customer's phone, mid-order.
const screen = () => art(1080, 2280, (g, w, h) => {
  fill(g, w, h, ink);
  text(g, "9:41", 80, 90, 40, paper, { f: "Text", weight: 500 });
  lockup(g, 80, 170, 84, paper, blue, paper);
  text(g, "Sending to shop", 80, 420, 44, "#9aa6c4", { f: "Text" });
  text(g, B.shopCode, 76, 520, 104, paper, { f: "Mono", weight: 700 });
  box(g, 60, 600, w - 120, 300, 36, "#1b2647");
  box(g, 100, 650, 150, 190, 18, paper); text(g, "PDF", 175, 765, 40, ink, { f: "Mono", align: "center" });
  text(g, "Final_Project_Ch3.pdf", 290, 715, 44, paper, { f: "Text", weight: 500 }); text(g, "48 pages · 2.1 MB", 290, 785, 38, "#9aa6c4", { f: "Text" });
  [["Size", "A4"], ["Colour", "Black & white"], ["Copies", "2"], ["Binding", "Spiral"]].forEach(([a, b], i) => { text(g, a, 80, 1030 + i * 110, 44, "#9aa6c4", { f: "Text" }); text(g, b, w - 80, 1030 + i * 110, 44, paper, { f: "Text", weight: 500, align: "right" }); g.fillStyle = "#1b2647"; g.fillRect(80, 1065 + i * 110, w - 160, 3); });
  text(g, "Total", 80, 1560, 48, paper, { f: "Text" }); text(g, "₦2,400", w - 80, 1560, 72, paper, { f: "Mono", weight: 700, align: "right" });
  box(g, 60, 1900, w - 120, 170, 85, blue); text(g, "Pay ₦2,400 by transfer", w / 2, 2005, 56, "#fff", { align: "center" });
});
// Campus wall posters, one line each, 59 x 84.
const wall = (i, bg, head, sub, tile, p) => art(1770, 2520, (g, w, h) => {
  fill(g, w, h, bg); const l = B.lines[i];
  if (i === 1) halftone(g, w, h, 54, "#1b2647", (x, y) => Math.max(0, (x + y - 1.1) * 1.4));
  lockup(g, 130, 130, 130, tile, p, head);
  g.font = "600 214px Display"; g.letterSpacing = "-8.5px"; const fit = Math.min(214, Math.floor((214 * (w - 260)) / Math.max(...l.head.split("\n").map((t) => g.measureText(t).width))));
  text(g, l.head, 120, 620, fit, head, { lh: 0.96 });
  text(g, l.sub, 130, 620 + fit * 0.96 * l.head.split("\n").length + 90, 64, sub, { f: "Text" });
  pill(g, 130, h - 330, 900, 150, canary); text(g, "Scan the code at the counter", 580, h - 235, 54, ink, { align: "center" });
  text(g, B.domain, 130, h - 100, 50, sub, { f: "Mono" });
});
const lay = (o, x, y, z, turn = 0) => { o.rotation.set(-Math.PI / 2, 0, turn); o.position.set(x, y, z); return o; };

export const scenes = [
  // 0 The counter: poster up, passes and a sticker on the desk
  (c) => shoot(c, { ground: paper, eye: [-8, 20, 80], look: [4, 15, 2], lens: 27, wall: -2, curve: 0.2 }, (s) => { const p = sheet(21, 29.7, counter(), { r: 0.05, thick: 0.05 }); p.position.set(1, 15.9, -1.9); s.add(p); for (let i = 0; i < 6; i++) s.add(lay(sheet(8, 14, i === 5 ? pass() : null, { edge: paper, r: 0.1 }), 18 + Math.sin(i * 5) * 0.06, 0.05 + i * 0.05, 8 + Math.cos(i * 3) * 0.06, -0.35)); s.add(lay(sheet(8, 8, roundSticker(canary, ink, blue, ink), { r: 3.99, thick: 0.03, edge: canary }), -15, 0.04, 9, 0.4)); }),
  // 1 Stickers, scattered
  (c) => shoot(c, { ground: blue, eye: [-5, 30, 22], look: [0.5, 0, 0.5], lens: 27, wall: -60 }, (s) => { const items = [[-9, -4, 0.3, 0], [3, -6, -0.2, 1], [11, 2, 0.5, 2], [-4, 6, -0.6, 3], [8, 10, 0.1, 0], [-13, 9, 0.9, 2], [0, 15, 0.3, 1]]; items.forEach(([x, z, t, k], i) => { const st = k === 0 ? sheet(8, 8, roundSticker(ink, paper, blue, paper), { r: 3.99, thick: 0.04, edge: ink }) : k === 1 ? sheet(7, 7, tileSticker, { r: 1.6, thick: 0.04, edge: ink }) : k === 2 ? sheet(8, 8, roundSticker(canary, ink, blue, ink), { r: 3.99, thick: 0.04, edge: canary }) : sheet(8, 8, roundSticker(paper, ink, blue, ink), { r: 3.99, thick: 0.04, edge: paper }); s.add(lay(st, x, 0.04 + i * 0.01, z, t)); }); }),
  // 2 Phone and the pickup pass it makes
  (c) => shoot(c, { ground: ink, eye: [4, 40, 21], look: [0, 0, 0.5], lens: 25, wall: -60, power: 3.8 }, (s) => { s.add(lay(sheet(7.2, 15.2, screen(), { r: 1.0, thick: 0.8, edge: "#141b2e", kind: "coated" }), -5, 0.4, 0, 0.12)); s.add(lay(sheet(8, 14, pass(), { r: 0.1, edge: paper }), 5.5, 0.05, 1, -0.18)); }),
  // 3 Campus wall
  (c) => shoot(c, { ground: "#C9C4BC", eye: [-34, 48, 300], look: [2, 49, 0], lens: 28, wall: -1.2, curve: 0.2, power: 3.4 }, (s) => { [[-64, wall(1, ink, paper, "#9aa6c4", paper, blue)], [0, wall(0, blue, "#fff", "#dbe6ff", ink, blue)], [64, wall(3, paper, ink, "#475569", ink, blue)]].forEach(([x, a]) => { const p = sheet(59, 84, a, { r: 0.05, thick: 0.03 }); p.position.set(x, 50, -1.1); s.add(p); }); }),
  // 4 The shop sign: ink tile, blue P standing proud
  (c) => shoot(c, { ground: paper, eye: [15, 4, 40], look: [2.6, 10.4, 0], lens: 27, wall: -3, curve: 0.2, sun: [-18, 20, 13], power: 3.6 }, (s) => { const t = solid(markShapes(B.tile), 17, 2.2, stuff("lacquer", ink)); t.position.set(0, 11, -2.6); s.add(t); const p = solid(markShapes(B.p), 17, 3.0, stuff("lacquer", blue)); p.position.set(0, 11, -2.6); s.add(p); }),
  // 5 Merch: the counter mug and a canary sticker
  (c) => shoot(c, { ground: ink, eye: [6, 15, 44], look: [0.6, 4.6, 0], lens: 23, power: 3.8 }, (s) => { const m = mug(3.9, 8.6, art(2048, 900, (g, w, h) => { fill(g, w, h, paper); drawLogo(g, w * 0.5 - h * 0.3, h * 0.12, h * 0.6, ink, blue); text(g, "Paid. You're next.", w * 0.5, h * 0.9, 70, ink, { align: "center" }); }), { colour: paper, drink: "#3a2416" }); m.rotation.y = 2.95; m.position.set(-4, 0, 1.6); s.add(m); s.add(lay(sheet(8, 8, roundSticker(canary, ink, blue, ink), { r: 3.99, thick: 0.04, edge: canary }), 5.5, 0.04, 4.5, 0.3)); s.add(lay(sheet(8, 14, pass(), { r: 0.1, edge: paper }), 7, 0.05, -3, -0.5)); }),
];
// Shared with the social and print pages.
export { text, fill, pill, box, lockup, counter, pass, screen, roundSticker };
