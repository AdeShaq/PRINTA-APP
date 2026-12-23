// The counter poster each shop prints: A4 at 300 dpi, drawn straight onto a canvas.
// Brand rules live in brand/brand.js: ink #0A1024, Scan blue #2563EB, canary #FFD23F,
// Space Grotesk for headlines, JetBrains Mono for codes. The QR uses error correction H
// so the PRINTA tile can sit in its centre and it still scans.
import QRCode from 'qrcode';
import type { Printer } from '../types';

const INK = '#0A1024', BLUE = '#2563EB', CANARY = '#FFD23F', WHITE = '#FFFFFF';
const TILE = 'M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z';
const P = 'M35 25H53.33C60.7 25 66.67 30.97 66.67 38.33C66.67 45.7 60.7 51.67 53.33 51.67H45V75H35Z';

// Layout is in units of a 1240 x 1754 sheet; the canvas is drawn at SCALE times that.
const SW = 1240, SH = 1754, SCALE = 2;
export const POSTER_SIZE = { width: SW * SCALE, height: SH * SCALE };

/** The link the QR opens: the shop's own page. Nothing else goes in it. */
export const shopLink = (origin: string, uid: string) => `${origin}/p/${encodeURIComponent(uid)}`;

/** The short code customers type, without the PRNTA- prefix. */
export const shortCode = (printerCode?: string) => (printerCode ? printerCode.split('-').pop() ?? '' : '');

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** Draws the branded QR: small rounded modules, rounded corner squares, the tile in the middle. */
export function drawBrandQR(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size, k = size / n, logo = Math.round(n * 0.27), lo = Math.floor((n - logo) / 2);
  const finder = (cx: number, cy: number) => (cx < 7 && cy < 7) || (cx >= n - 7 && cy < 7) || (cx < 7 && cy >= n - 7);
  const clear = (cx: number, cy: number) => cx >= lo - 1 && cx <= lo + logo && cy >= lo - 1 && cy <= lo + logo;
  let cells = '';
  for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++)
    if (qr.modules.get(cy, cx) && !finder(cx, cy) && !clear(cx, cy)) cells += rr(cx + 0.04, cy + 0.04, 0.92, 0.92, 0.3);
  const corners = [[0, 0], [n - 7, 0], [0, n - 7]].map(([fx, fy]) => rr(fx, fy, 7, 7, 1.9) + rr(fx + 1, fy + 1, 5, 5, 1.05) + rr(fx + 2, fy + 2, 3, 3, 0.7)).join('');
  g.save(); g.translate(x, y); g.scale(k, k);
  g.fillStyle = INK; g.fill(new Path2D(cells)); g.fill(new Path2D(corners), 'evenodd');
  g.translate(lo, lo); g.scale(logo / 100, logo / 100);
  g.fillStyle = INK; g.fill(new Path2D(TILE)); g.fillStyle = BLUE; g.fill(new Path2D(P));
  g.restore();
}

function logo(g: CanvasRenderingContext2D, x: number, y: number, size: number, tile: string, p: string, word: string) {
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100);
  g.fillStyle = tile; g.fill(new Path2D(TILE)); g.fillStyle = p; g.fill(new Path2D(P)); g.restore();
  text(g, 'PRINTA', x + size * 1.28, y + size * 0.74, size * 0.66, word, { weight: 600, track: -0.025 });
}

type TextOpts = { weight?: number; family?: 'display' | 'mono'; track?: number; align?: CanvasTextAlign };
function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, colour: string, o: TextOpts = {}) {
  const family = o.family === 'mono' ? '"JetBrains Mono", ui-monospace, monospace' : '"Space Grotesk", system-ui, sans-serif';
  g.font = `${o.weight ?? 400} ${size}px ${family}`;
  if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(o.track ?? 0) * size}px`;
  g.fillStyle = colour; g.textAlign = o.align ?? 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
}

/** Splits text into lines that fit `width` at the font currently set on `g`. */
function wrap(g: CanvasRenderingContext2D, s: string, width: number) {
  const lines: string[] = []; let line = '';
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const loadImage = (src: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image(); img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = src;
});

/** Draws the poster for one shop. Fonts are awaited so the canvas never falls back to a system face. */
export async function drawPoster(printer: Printer, origin: string): Promise<HTMLCanvasElement> {
  await Promise.all(['600 100px "Space Grotesk"', '400 40px "Space Grotesk"', '500 40px "Space Grotesk"', '500 40px "JetBrains Mono"']
    .map((f) => document.fonts?.load(f).catch(() => undefined)));
  const photo = await loadImage('/poster-photo.jpg');
  const c = document.createElement('canvas'); c.width = POSTER_SIZE.width; c.height = POSTER_SIZE.height;
  const g = c.getContext('2d')!; g.scale(SCALE, SCALE);

  // Ground: the photograph, or plain blue if it could not load.
  g.fillStyle = BLUE; g.fillRect(0, 0, SW, SH);
  if (photo) { const s = Math.max(SW / photo.width, SH / photo.height); g.drawImage(photo, (SW - photo.width * s) / 2, 0, photo.width * s, photo.height * s); }
  const side = g.createLinearGradient(0, 0, SW, 0);
  side.addColorStop(0, 'rgba(14,52,190,.88)'); side.addColorStop(0.45, 'rgba(14,52,190,.55)'); side.addColorStop(0.72, 'rgba(14,52,190,0)');
  g.fillStyle = side; g.fillRect(0, 0, SW, SH);
  const foot = g.createLinearGradient(0, SH, 0, SH * 0.55);
  foot.addColorStop(0, 'rgba(8,24,100,.6)'); foot.addColorStop(1, 'rgba(8,24,100,0)');
  g.fillStyle = foot; g.fillRect(0, 0, SW, SH);

  // Headline and the shop's name.
  logo(g, 96, 96, 66, WHITE, BLUE, WHITE);
  ['Scan.', 'Send.', 'Pick up.'].forEach((l, i) => text(g, l, 88, 380 + i * 156, 172, i === 2 ? CANARY : WHITE, { weight: 600, track: -0.05 }));
  text(g, 'Print from your phone at', 96, 800, 36, 'rgba(255,255,255,.92)');
  g.font = '600 64px "Space Grotesk", system-ui, sans-serif';
  const name = wrap(g, printer.fullName || 'this shop', 760).slice(0, 2);
  name.forEach((l, i) => text(g, l, 94, 880 + i * 70, 64, WHITE, { weight: 600, track: -0.03 }));

  // The card: QR on the left, code and steps on the right.
  const cardY = 1098, cardH = 560;
  g.save(); g.shadowColor = 'rgba(4,12,60,.45)'; g.shadowBlur = 80; g.shadowOffsetY = 40;
  g.fillStyle = WHITE; g.fill(new Path2D(rr(96, cardY, SW - 192, cardH, 44))); g.restore();
  drawBrandQR(g, shopLink(origin, printer.uid), 140, cardY + 44, 472);

  const rx = 668, code = shortCode(printer.printerCode);
  text(g, "OR TYPE THIS SHOP'S CODE", rx, cardY + 72, 21, 'rgba(10,16,36,.6)', { family: 'mono', weight: 500, track: 0.06 });
  if (code) {
    g.font = '500 58px "JetBrains Mono", ui-monospace, monospace';
    const w = g.measureText(code).width + 48;
    g.fillStyle = CANARY; g.fill(new Path2D(rr(rx, cardY + 96, w, 86, 14)));
    text(g, code, rx + 24, cardY + 160, 58, INK, { family: 'mono', weight: 500 });
  }
  ['1 · Scan the code', '2 · Send your file', '3 · Pay by transfer', '4 · Collect here'].forEach((s, i) =>
    text(g, s, rx, cardY + 250 + i * 46, 30, INK, { weight: 500 }));
  if (printer.bankName && printer.accountNumber) {
    text(g, 'PAY TO', rx, cardY + 470, 19, 'rgba(10,16,36,.6)', { family: 'mono', weight: 500, track: 0.06 });
    text(g, `${printer.bankName} · ${printer.accountNumber}`, rx, cardY + 504, 26, INK, { family: 'mono', weight: 500 });
  }
  text(g, 'printa-app.vercel.app/code', SW / 2, SH - 40, 22, 'rgba(255,255,255,.85)', { family: 'mono', weight: 500, align: 'center' });
  return c;
}
