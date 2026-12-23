// The scan device: a real QR code drawn PRINTA's way. Modules are tiny tiles, the three corners are
// rounded like our tile, and the centre carries the tile with the P. Error correction H keeps it scannable.
import { B } from "./brand.js";
import { QR } from "./qr.js";

const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
// One module: a tiny tile, inset so neighbours read as separate squares. Round dots failed the scan test.
const cell = (x, y) => rr(x + 0.04, y + 0.04, 0.92, 0.92, 0.3);

export function qrParts(code = QR) {
  const n = code.length, logo = (n - 9) / 2;
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const clear = (x, y) => x >= logo - 1 && x <= logo + 9 && y >= logo - 1 && y <= logo + 9;
  let dots = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code[y][x] === "1" && !finder(x, y) && !clear(x, y)) dots += cell(x, y);
  const finders = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => rr(x, y, 7, 7, 1.9) + rr(x + 1, y + 1, 5, 5, 1.05) + rr(x + 2, y + 2, 3, 3, 0.7)).join("");
  return { n, dots, finders, logo };
}

// SVG string. ground: behind the code; ink: dots and corners.
export function qrSVG({ ground = "#FFFFFF", ink = B.colours[0].hex, tile = ink, p = B.colours[1].hex, quiet = 3, style = "" } = {}) {
  const { n, dots, finders, logo } = qrParts();
  return `<svg viewBox="${-quiet} ${-quiet} ${n + quiet * 2} ${n + quiet * 2}" style="${style}"><rect x="${-quiet}" y="${-quiet}" width="${n + quiet * 2}" height="${n + quiet * 2}" rx="${quiet}" fill="${ground}"/><path d="${dots}" fill="${ink}"/><path d="${finders}" fill="${ink}" fill-rule="evenodd"/><g transform="translate(${logo} ${logo}) scale(0.09)"><path d="${B.tile}" fill="${tile}"/><path d="${B.p}" fill="${p}"/></g></svg>`;
}

// The same on a canvas, for mockup artwork. size includes the quiet zone.
export function drawQR(g, x, y, size, { ground = "#FFFFFF", ink = B.colours[0].hex, tile = ink, p = B.colours[1].hex, quiet = 3 } = {}) {
  const { n, dots, finders, logo } = qrParts(), k = size / (n + quiet * 2);
  g.save(); g.translate(x, y); g.scale(k, k); g.translate(quiet, quiet);
  g.fillStyle = ground; g.fill(new Path2D(rr(-quiet, -quiet, n + quiet * 2, n + quiet * 2, quiet)));
  g.fillStyle = ink; g.fill(new Path2D(dots)); g.fill(new Path2D(finders), "evenodd");
  g.translate(logo, logo); g.scale(0.09, 0.09); g.fillStyle = tile; g.fill(new Path2D(B.tile)); g.fillStyle = p; g.fill(new Path2D(B.p));
  g.restore();
}

// The logo in two colours on a canvas.
export function drawLogo(g, x, y, size, tile, p) { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.fillStyle = tile; g.fill(new Path2D(B.tile)); g.fillStyle = p; g.fill(new Path2D(B.p)); g.restore(); }

// Halftone: dots on one grid, sized by a field function f(x, y) in 0..1.
export function halftone(g, w, h, step, colour, f) { g.fillStyle = colour; for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) { const r = f(x / w, y / h) * step * 0.5; if (r > 0.4) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } } }
