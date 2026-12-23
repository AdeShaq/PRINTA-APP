// PRINTA's campaign objects, built from the kit's slabs. Every object is centred on its own origin, face towards +z.
import { T, paint, mesh, slab, roundRect, print } from "./art.js";
import { drawQR } from "./qrart.js";

// Object tones, picked by hand; the hue moves as it darkens.
export const M = {
  blue: paint(["#6FA0FF", "#2563EB", "#1534A8"]),
  ink: paint(["#33416E", "#18223F", "#070B1C"], { glint: 0.2, turn: 0.2 }),
  paper: paint(["#FFFFFF", "#E8ECF1", "#A7B3C9"], { glint: 0.25 }),
  canary: paint(["#FFF0A0", "#FFD23F", "#D9860F"]),
  tilePaper: paint(["#FFFFFF", "#DCE2EC", "#8592AE"], { glint: 0.5, turn: 0.55 }),
  slate: paint(["#B9C6E0", "#7C8DB5", "#3B4A78"], { glint: 0.4 }),
};

// Every texture drawn with text is redrawn once the fonts have loaded.
export const textures = [];
export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"), t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 8;
  t.redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  t.redraw(); textures.push(t); return t;
}
// A flat printed face: artwork on a plane, lit like paper.
export function face(w, h, tex, tones = ["#FFFFFF", "#F2F4F8", "#B5C0D3"]) { return mesh(new T.PlaneGeometry(w, h), paint(tones, { map: tex, glint: 0, rim: 0, turn: 0.15 })); }
const txt = (g, s, x, y, size, colour, { f = "Display", w = 600, align = "left", track = -0.03 } = {}) => { g.font = `${w} ${size}px ${f}`; g.letterSpacing = track * size + "px"; g.fillStyle = colour; g.textAlign = align; g.textBaseline = "alphabetic"; g.fillText(s, x, y); };

// The P from the logo, in a box of `size`, y up, centred.
export function pShape(size) {
  const k = size / 100, f = (x, y) => [(x - 50) * k, (50 - y) * k], s = new T.Shape();
  s.moveTo(...f(35, 25)); s.lineTo(...f(53.33, 25)); s.absarc(...f(53.33, 38.33), 13.33 * k, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(...f(45, 51.67)); s.lineTo(...f(45, 75)); s.lineTo(...f(35, 75)); s.lineTo(...f(35, 25)); return s;
}

// 1. The tile: the logo as a solid block, the P standing proud of it.
export function tile(size = 640, { body = M.ink, p = M.blue } = {}) {
  const g = new T.Group(), d = size * 0.24;
  mesh(slab(roundRect(size, size, size * 0.23), d, size * 0.035), body, g);
  mesh(slab(pShape(size), size * 0.11, size * 0.012), p, g).position.z = d / 2 + size * 0.04;
  return g;
}
// A QR module: a tiny tile.
export function module(size = 60, m = M.ink) { const g = new T.Group(); mesh(slab(roundRect(size, size, size * 0.3), size * 0.9, size * 0.08), m, g); return g; }

// 2. A chat bubble holding a file or a message. mine: sent (blue) or received (paper).
export function bubble(lines, { w = 520, h = 150, mine = false, file = false } = {}) {
  const g = new T.Group(), r = 46, m = mine ? M.blue : M.paper;
  mesh(slab(roundRect(w, h, r), 44, 12), m, g);
  const tail = new T.Shape(); const sx = mine ? 1 : -1; tail.moveTo(sx * (w / 2 - 70), -h / 2 + 20); tail.lineTo(sx * (w / 2 + 18), -h / 2 - 26); tail.lineTo(sx * (w / 2 - 10), -h / 2 + 46);
  mesh(slab(tail, 40, 6), m, g);
  const tex = canvasTex(w * 2, h * 2, (c, W, H) => {
    const ink = mine ? "#FFFFFF" : "#0A1024", sub = mine ? "#DCE6FF" : "#5B6785";
    if (file) { c.fillStyle = mine ? "#1D4ED8" : "#D5DCE8"; c.beginPath(); c.roundRect(40, H / 2 - 70, 112, 140, 18); c.fill(); txt(c, "PDF", 96, H / 2 + 14, 34, mine ? "#FFFFFF" : "#0A1024", { f: "Mono", w: 700, align: "center", track: 0 }); }
    const x = file ? 184 : 44;
    txt(c, lines[0], x, lines[1] ? H / 2 - 6 : H / 2 + 24, 60, ink, { f: "Text", w: 500, track: -0.01 });
    if (lines[1]) txt(c, lines[1], x, H / 2 + 58, 38, sub, { f: "Mono", w: 500, track: 0 });
  });
  const f = face(w - 24, h - 24, tex, mine ? ["#6FA0FF", "#2563EB", "#1534A8"] : ["#FFFFFF", "#E8ECF1", "#A7B3C9"]); f.position.z = 23; g.add(f);
  return g;
}

// 3. The rubber stamp: blue handle, ink block, canary pad, PAID cut in reverse.
export function stamp(scale = 1) {
  const g = new T.Group();
  mesh(slab(roundRect(340, 96, 22), 230, 12), M.ink, g);
  const pad = mesh(slab(roundRect(316, 26, 8), 206, 4), M.canary, g); pad.position.y = -58;
  const prof = [[0, 40], [46, 40], [40, 60], [32, 120], [36, 150], [58, 168], [74, 200], [78, 236], [66, 272], [40, 292], [0, 298]].map(([r, y]) => new T.Vector2(r, y));
  mesh(new T.LatheGeometry(prof, 72), paint(["#6FA0FF", "#2563EB", "#1534A8"], { side: T.DoubleSide }), g);
  g.scale.setScalar(scale); return g;
}

// 4. The shop's printer, paper coming out of the front slot.
export function printer(scale = 1) {
  const g = new T.Group();
  mesh(slab(roundRect(780, 300, 46), 520, 18), M.paper, g);
  const top = mesh(slab(roundRect(720, 40, 18), 460, 8), M.ink, g); top.position.set(0, 160, -10);
  const slot = mesh(slab(roundRect(560, 30, 12), 30, 4), M.ink, g); slot.position.set(-40, 40, 252);
  const panel = mesh(slab(roundRect(150, 84, 20), 26, 6), M.blue, g); panel.position.set(270, 80, 258);
  const led = mesh(slab(roundRect(34, 34, 10), 20, 4), M.canary, g); led.position.set(270, -40, 258);
  const tray = mesh(slab(roundRect(600, 18, 6), 300, 4), M.slate, g); tray.position.set(-40, -96, 340);
  g.scale.setScalar(scale); return g;
}

// 5. The final-year project: a thick bound stack, blue cover, spiral, a canary note on top.
export function project(scale = 1) {
  const g = new T.Group(), w = 560, h = 780;
  mesh(slab(roundRect(w, h, 10), 90, 4), M.paper, g);
  const back = mesh(slab(roundRect(w + 16, h + 16, 16), 12, 4), M.ink, g); back.position.z = -50;
  const cover = mesh(slab(roundRect(w + 16, h + 16, 16), 12, 4), M.blue, g); cover.position.z = 52;
  const tex = canvasTex(1100, 1500, (c, W, H) => {
    txt(c, "FINAL YEAR PROJECT", 90, 210, 54, "#DCE6FF", { f: "Mono", w: 500, track: 0.04 });
    txt(c, "Effects of", 84, 420, 120, "#FFFFFF"); txt(c, "Campus", 84, 540, 120, "#FFFFFF"); txt(c, "Printing", 84, 660, 120, "#FFFFFF");
    c.fillStyle = "#FFFFFF"; c.globalAlpha = 0.35; for (let i = 0; i < 5; i++) c.fillRect(90, 820 + i * 56, i === 4 ? 420 : 860, 14); c.globalAlpha = 1;
    txt(c, "Chapters 1–5 · 3 copies", 90, H - 150, 46, "#DCE6FF", { f: "Mono", w: 500, track: 0 });
  });
  const f = face(w - 40, h - 40, tex, ["#6FA0FF", "#2563EB", "#1534A8"]); f.position.z = 59; g.add(f);
  for (let i = 0; i < 17; i++) { const r = mesh(new T.TorusGeometry(30, 7, 14, 40), M.slate, g); r.rotation.y = Math.PI / 2; r.position.set(-w / 2 + 14, -h / 2 + 50 + i * 42, 0); }
  const note = new T.Group(); mesh(slab(roundRect(230, 230, 6), 6, 2), M.canary, note);
  const nt = canvasTex(460, 460, (c, W, H) => { txt(c, "Collect", 40, 150, 64, "#0A1024", { f: "Text", w: 500, track: -0.01 }); txt(c, "9am", 34, 330, 170, "#0A1024"); });
  const nf = face(214, 214, nt, ["#FFF0A0", "#FFD23F", "#D9860F"]); nf.position.z = 4; note.add(nf);
  note.position.set(160, -230, 66); note.rotation.z = -0.12; g.add(note);
  g.scale.setScalar(scale); return g;
}

// 6. The customer's phone, mid-order.
export function phone(scale = 1) {
  const g = new T.Group(), w = 400, h = 830;
  mesh(slab(roundRect(w, h, 70), 48, 12), M.ink, g);
  const tex = canvasTex(720, 1500, (c, W, H) => {
    c.fillStyle = "#0A1024"; c.fillRect(0, 0, W, H);
    txt(c, "Sending to shop", 60, 210, 40, "#9AA6C4", { f: "Text", w: 400, track: 0 });
    txt(c, "K7P-29Q", 56, 300, 92, "#FFFFFF", { f: "Mono", w: 700, track: 0 });
    c.fillStyle = "#1B2647"; c.beginPath(); c.roundRect(44, 360, W - 88, 220, 32); c.fill();
    c.fillStyle = "#E8ECF1"; c.beginPath(); c.roundRect(80, 400, 110, 140, 14); c.fill(); txt(c, "PDF", 135, 485, 32, "#0A1024", { f: "Mono", w: 700, align: "center", track: 0 });
    txt(c, "Final_Ch3.pdf", 220, 455, 40, "#FFFFFF", { f: "Text", w: 500, track: 0 }); txt(c, "48 pages", 220, 510, 34, "#9AA6C4", { f: "Text", w: 400, track: 0 });
    [["Size", "A4"], ["Copies", "2"], ["Binding", "Spiral"]].forEach(([a, b], i) => { txt(c, a, 60, 700 + i * 96, 40, "#9AA6C4", { f: "Text", w: 400, track: 0 }); txt(c, b, W - 60, 700 + i * 96, 40, "#FFFFFF", { f: "Text", w: 500, align: "right", track: 0 }); });
    txt(c, "₦2,400", W - 60, 1080, 76, "#FFFFFF", { f: "Mono", w: 700, align: "right", track: 0 });
    c.fillStyle = "#2563EB"; c.beginPath(); c.roundRect(44, H - 260, W - 88, 130, 65); c.fill(); txt(c, "Pay by transfer", W / 2, H - 178, 46, "#FFFFFF", { align: "center", track: -0.02 });
  });
  const f = face(w - 30, h - 30, tex, ["#3A4A7A", "#1A2547", "#080D22"]); f.position.z = 25; g.add(f);
  g.scale.setScalar(scale); return g;
}

// The job ticket that runs through every post: rows read across the strip, like a receipt.
export const ticket = print((c, n) => {
  c.fillStyle = "#FFFFFF"; c.fillRect(0, 0, n, n);
  const rows = [["K7P-29Q", "", "#0A1024"], ["Ch3.pdf", "48pp", "#41506F"], ["A4 · B/W", "×2", "#41506F"], ["PAID", "₦2,400", "#2563EB"]];
  c.textBaseline = "middle";
  rows.forEach(([a, b, col], i) => { c.save(); c.translate((n * (i + 0.5)) / rows.length, n / 2); c.rotate(-Math.PI / 2); c.fillStyle = col; c.font = `${i === 0 || i === 3 ? 700 : 500} ${n * 0.075}px Mono`; c.textAlign = "left"; c.fillText(a, -n * 0.38, 0); c.textAlign = "right"; c.fillText(b, n * 0.38, 0); c.globalAlpha = 0.18; c.fillStyle = "#0A1024"; c.fillRect(-n * 0.38, n * 0.1, n * 0.76, 3); c.restore(); });
});
export const ticketPaint = () => paint(["#FFFFFF", "#F4F6FA", "#B5C0D3"], { glint: 0, turn: 0.1, cut: [0.42, 0.02], map: ticket, back: ["#6FA0FF", "#2563EB", "#1534A8"] });
export { drawQR };

// 7. A transfer slip with the PAID imprint the stamp just left.
export function slip(scale = 1) {
  const g = new T.Group(), w = 470, h = 620;
  mesh(slab(roundRect(w, h, 12), 8, 2), M.paper, g);
  const tex = canvasTex(940, 1240, (c, W, H) => {
    txt(c, "TRANSFER", 70, 130, 48, "#5B6785", { f: "Mono", w: 500, track: 0.04 });
    txt(c, "₦2,400", 64, 290, 150, "#0A1024", { f: "Mono", w: 700, track: -0.02 });
    [["To", "Your print shop"], ["For", "K7P-29Q · 48pp"], ["Time", "2:14pm"]].forEach(([a, b], i) => { txt(c, a, 70, 430 + i * 80, 40, "#5B6785", { f: "Mono", w: 500, track: 0 }); txt(c, b, W - 70, 430 + i * 80, 40, "#0A1024", { f: "Mono", w: 500, align: "right", track: 0 }); });
    c.save(); c.translate(W / 2, 900); c.rotate(-0.16); c.strokeStyle = "#2563EB"; c.lineWidth = 16; c.globalAlpha = 0.92; c.beginPath(); c.roundRect(-330, -130, 660, 260, 40); c.stroke();
    c.lineWidth = 6; c.beginPath(); c.roundRect(-302, -102, 604, 204, 28); c.stroke(); txt(c, "PAID", 0, 62, 190, "#2563EB", { align: "center", track: 0.06 }); c.restore();
  });
  const f = face(w - 16, h - 16, tex); f.position.z = 4.5; g.add(f);
  g.scale.setScalar(scale); return g;
}
