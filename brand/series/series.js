// PRINTA print-native series. Each design builds one sheet in the DOM; renderAt(n) shows design n.
// window.FORMAT picks the set: post 1080x1350, story 1080x1920, print 1240x1754 (A4, rendered at 2x for 300 dpi).
import { qrSVG } from "./qrart.js";

const INK = "#0A1024", BLUE = "#2563EB", PAPER = "#ECEEF0", CANARY = "#FFD23F", WHITE = "#FFFFFF";
const FORMATS = { post: [1080, 1350], story: [1080, 1920], print: [1240, 1754] };
const [W, H] = FORMATS[window.FORMAT || "post"];

// ---------- surfaces ----------
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function surface(w, h, { tone = PAPER, seed = 3, grain = 10, fibres = 2200, speck = 0, mottle = 0.035, edge = 0, fa = 0.35 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = tone; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h, rad = (0.2 + r() * 0.5) * w, gr = g.createRadialGradient(x, y, 0, x, y, rad); const d = r() > 0.5; gr.addColorStop(0, d ? `rgba(0,10,40,${mottle})` : `rgba(255,255,255,${mottle * 1.5})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * grain; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(img, 0, 0);
  g.lineCap = "round"; for (let i = 0; i < fibres; i++) { const x = r() * w, y = r() * h, a = r() * Math.PI, l = 4 + r() * 16; g.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${fa})` : "rgba(20,30,60,.07)"; g.lineWidth = 0.6 + r() * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < speck; i++) { g.fillStyle = `rgba(10,16,36,${0.25 + r() * 0.6})`; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 1.8, 0, 7); g.fill(); }
  if (edge) { const gr = g.createLinearGradient(0, 0, w * 0.12, 0); gr.addColorStop(0, `rgba(10,16,36,${edge})`); gr.addColorStop(1, "rgba(10,16,36,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gb = g.createLinearGradient(0, h, 0, h * 0.9); gb.addColorStop(0, `rgba(10,16,36,${edge * 0.6})`); gb.addColorStop(1, "rgba(10,16,36,0)"); g.fillStyle = gb; g.fillRect(0, 0, w, h); }
  return c.toDataURL("image/png");
}
// Painted wall: blue with roller texture.
function wall(w, h, seed = 9) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = BLUE; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const y = r() * h, hh = 60 + r() * 220; g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.025)" : "rgba(0,10,60,.05)"; g.fillRect(0, y, w, hh); }
  const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}
// Text printed as halftone dots, dot size fading along x.
function halftoneText(text, size, colour, { cell = 13, fade = [1, 0.55] } = {}) {
  const m = document.createElement("canvas").getContext("2d"); m.font = `600 ${size}px Display`; m.letterSpacing = -0.05 * size + "px";
  const w = Math.ceil(m.measureText(text).width + size * 0.1), h = Math.ceil(size * 1.05);
  const src = document.createElement("canvas"); src.width = w; src.height = h; const s = src.getContext("2d"); s.font = m.font; s.letterSpacing = m.letterSpacing; s.fillStyle = "#000"; s.textBaseline = "alphabetic"; s.fillText(text, 0, size * 0.86);
  const a = s.getImageData(0, 0, w, h).data, out = document.createElement("canvas"); out.width = w; out.height = h; const o = out.getContext("2d"); o.fillStyle = colour;
  for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
    let sum = 0, n = 0; for (let j = 0; j < cell; j += 2) for (let i = 0; i < cell; i += 2) { const px = x + i, py = y + j; if (px < w && py < h) { sum += a[(py * w + px) * 4 + 3]; n++; } }
    const cov = sum / n / 255, f = fade[0] + (fade[1] - fade[0]) * (x / w), rad = Math.sqrt(cov) * cell * 0.7 * f;
    if (rad > 0.6) { o.beginPath(); o.arc(x + cell / 2, y + cell / 2, rad, 0, 7); o.fill(); }
  }
  return out;
}
// Width of a line of display type, for fitting.
function fit(text, width, { weight = 600, track = -0.05, max = 600 } = {}) { const m = document.createElement("canvas").getContext("2d"); m.font = `${weight} 100px Display`; m.letterSpacing = track * 100 + "px"; return Math.min(max, Math.floor((width / m.measureText(text).width) * 100)); }

// ---------- shared furniture ----------
const el = (tag, css = "", html = "") => { const e = tag === "svg" ? document.createElementNS("http://www.w3.org/2000/svg", "svg") : document.createElement(tag); e.style.cssText = css; e.innerHTML = html; return e; };
const TILE = "M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z", P = "M35 25H53.33C60.7 25 66.67 30.97 66.67 38.33C66.67 45.7 60.7 51.67 53.33 51.67H45V75H35Z";
const logo = (tile, p, word, size = 54) => `<span style="display:flex;align-items:center;gap:${size * 0.28}px"><svg viewBox="0 0 100 100" style="width:${size}px;height:${size}px"><path d="${TILE}" fill="${tile}"/><path d="${P}" fill="${p}"/></svg><b style="font:600 ${size * 0.66}px/1 Display;letter-spacing:-.025em;color:${word}">PRINTA</b></span>`;
function furniture(sheet, { ink = INK, onBlue = false, slug = "", cta = "" } = {}) {
  const c = onBlue ? "rgba(255,255,255,.75)" : "rgba(10,16,36,.7)";
  const mark = (x, y, sx, sy) => `<path d="M${x} ${y + sy * 26}V${y + sy * 62}M${x + sx * 26} ${y}H${x + sx * 62}" stroke="${c}" stroke-width="2"/>`;
  sheet.append(el("svg", `position:absolute;inset:0;width:${W}px;height:${H}px;pointer-events:none`));
  sheet.lastChild.setAttribute("viewBox", `0 0 ${W} ${H}`);
  sheet.lastChild.innerHTML = mark(40, 40, 1, 1) + mark(W - 40, 40, -1, 1) + mark(40, H - 40, 1, -1) + mark(W - 40, H - 40, -1, -1)
    + `<g transform="translate(${W / 2} 40)" stroke="${c}" stroke-width="2" fill="none"><circle r="13"/><path d="M-22 0H22M0 -22V22"/></g>`;
  sheet.append(el("div", `position:absolute;left:84px;right:84px;bottom:46px;display:flex;justify-content:space-between;font:500 22px Mono;color:${c};letter-spacing:.02em`, `<span>${slug}</span><span>${cta}</span>`));
}
const sheetEl = (bg) => el("section", `position:absolute;inset:0;width:${W}px;height:${H}px;overflow:hidden;background:${bg} center/cover`);

// SVG filters: rough toner edges, and a rubber stamp's broken ink.
document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute"><defs>
<filter id="toner" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6"/><feGaussianBlur stdDeviation=".35"/></filter>
<filter id="stamp" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 1.95" result="holes"/><feComposite in="SourceGraphic" in2="holes" operator="in" result="ink"/><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="2" result="w"/><feDisplacementMap in="ink" in2="w" scale="7"/></filter>
<filter id="stamp2" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="23" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4.2 2.2" result="holes"/><feComposite in="SourceGraphic" in2="holes" operator="in"/></filter>
</defs></svg>`);
const slugText = (n) => `PRINTA · K7P-29Q · ${n}`;

// ---------- the designs ----------
const D = {};
// 1. Three words, three print processes.
D.process = (s, { tall = false } = {}) => {
  const paper = surface(W, H, { seed: 5 }); s.style.backgroundImage = `url(${paper})`;
  s.append(el("div", "position:absolute;left:84px;top:84px", logo(INK, BLUE, INK)));
  const top = tall ? 330 : 200, gap = tall ? 380 : 300, wide = W - 168;
  const sz = Math.min(fit("Scan.", wide), fit("Send.", wide), tall ? 330 : 280);
  s.append(el("div", `position:absolute;left:78px;top:${top}px;font:600 ${sz}px/.86 Display;letter-spacing:-.05em;color:${INK};filter:url(#toner)`, "Scan."));
  s.append(el("div", `position:absolute;left:${78 - 9}px;top:${top + gap + 6}px;font:600 ${sz}px/.86 Display;letter-spacing:-.05em;color:${CANARY}`, "Send."));
  s.append(el("div", `position:absolute;left:78px;top:${top + gap}px;font:600 ${sz}px/.86 Display;letter-spacing:-.05em;color:${BLUE}`, "Send."));
  const ht = halftoneText("Pick up.", Math.min(fit("Pick up.", wide), sz), INK, { cell: 10 }); ht.style.cssText = `position:absolute;left:78px;top:${top + gap * 2 - 4}px`; s.append(ht);
  ["01 · solid ink", "02 · overprint", "03 · halftone"].forEach((t, i) => s.append(el("div", `position:absolute;right:84px;top:${top + gap * i - 30}px;font:500 24px Mono;color:rgba(10,16,36,.6)`, t)));
  s.append(el("p", `position:absolute;left:84px;top:${top + gap * 3 + 10}px;margin:0;width:620px;font:400 36px/1.25 Text;color:${INK}`, "Send your file from your phone. Pay, then collect it at the counter."));
  furniture(s, { slug: slugText("1/5"), cta: "Scan the code at your shop" });
};
// 2. The notice taped up in the business centre.
D.notice = (s, { flat = false } = {}) => {
  if (!flat) s.style.backgroundImage = `url(${wall(W, H)})`;
  const nw = flat ? W : 760, nh = flat ? H : Math.round(760 * 1.414);
  const n = el("div", flat ? `position:absolute;inset:0` : `position:absolute;left:${(W - nw) / 2}px;top:${(H - nh) / 2 + 46}px;width:${nw}px;height:${nh}px;transform:rotate(-2.2deg);box-shadow:0 2px 3px rgba(0,8,50,.25),0 24px 50px rgba(0,8,50,.35)`);
  n.style.background = `url(${surface(nw, nh, { tone: "#F1F1EE", seed: 21, grain: 22, speck: flat ? 60 : 420, edge: flat ? 0.05 : 0.22, fibres: 900 })}) center/cover`;
  const k = nw / 800, pad = 64 * k;
  n.append(el("div", `position:absolute;left:${pad}px;right:${pad}px;top:${pad * 1.1}px;filter:url(#toner);color:${INK}`,
    `<div style="font:600 ${150 * k}px/.9 Display;letter-spacing:-.04em;border-bottom:${10 * k}px solid ${INK};padding-bottom:${18 * k}px">NOTICE</div>
     <div style="font:600 ${70 * k}px/1 Display;letter-spacing:-.03em;margin-top:${44 * k}px">We no longer collect files on WhatsApp.</div>
     <div style="font:500 ${38 * k}px/1.3 Text;margin-top:${36 * k}px">No more “send am to my WhatsApp”. Scan the code below, send your file, pay, and we print it.</div>`));
  const lift = flat ? 300 : 0;
  if (flat) n.append(el("div", `position:absolute;left:0;right:0;bottom:92px;height:290px;display:flex;border-top:3px dashed rgba(10,16,36,.55);border-bottom:3px dashed rgba(10,16,36,.55)`, Array.from({ length: 9 }, (_, i) => `<div style="flex:1;min-width:0;overflow:hidden;border-left:${i ? "3px dashed rgba(10,16,36,.45)" : "0"};display:flex;align-items:center;justify-content:center"><div style="transform:rotate(-90deg);white-space:nowrap;font:500 20px/1.3 Mono;color:${INK};text-align:center;filter:url(#toner)"><b style="font:700 30px Mono">K7P-29Q</b><br>printa-app.vercel.app</div></div>`).join("")));
  n.append(el("div", `position:absolute;left:${pad}px;bottom:${pad * 1.1 + lift}px;display:flex;align-items:flex-end;gap:${30 * k}px;filter:url(#toner)`,
    `<div style="width:${250 * k}px;height:${250 * k}px">${qrSVG({ ground: "transparent", quiet: 0 })}</div><div style="font:500 ${30 * k}px/1.35 Mono;color:${INK}">Shop code<br><b style="font-size:${56 * k}px">K7P-29Q</b><br><span style="font-size:${26 * k}px">— Management</span></div>`));
  n.append(el("div", `position:absolute;right:${pad}px;top:${560 * k}px;font:600 ${30 * k}px Display;color:${BLUE};transform:rotate(-6deg);border:${4 * k}px solid ${BLUE};border-radius:${10 * k}px;padding:${8 * k}px ${16 * k}px;filter:url(#stamp2);mix-blend-mode:multiply`, "PRINTA"));
  if (!flat) { n.append(el("div", `position:absolute;left:-40px;top:-26px;width:190px;height:58px;background:rgba(246,238,214,.72);transform:rotate(-24deg);box-shadow:0 1px 2px rgba(0,0,0,.12)`)); n.append(el("div", `position:absolute;right:-44px;top:-22px;width:190px;height:58px;background:rgba(246,238,214,.72);transform:rotate(28deg);box-shadow:0 1px 2px rgba(0,0,0,.12)`)); }
  s.append(n);
  if (!flat) { s.append(el("div", "position:absolute;left:84px;top:84px", logo(INK, BLUE, WHITE))); furniture(s, { onBlue: true, slug: slugText("2/5"), cta: "Seen this at your shop? Scan it" }); }
  else furniture(s, { slug: slugText("NOTICE · A4"), cta: "printa-app.vercel.app" });
};
// 3. The stamp.
D.stamp = (s) => {
  s.style.backgroundImage = `url(${surface(W, H, { seed: 31 })})`;
  s.append(el("div", "position:absolute;left:84px;top:84px", logo(INK, BLUE, INK)));
  s.append(el("div", `position:absolute;left:78px;top:200px;font:600 250px/.86 Display;letter-spacing:-.05em;color:${INK};filter:url(#toner)`, "No pay,"));
  const st = (op, rot, x, y, f) => el("div", `position:absolute;left:${x}px;top:${y}px;transform:rotate(${rot}deg);opacity:${op};mix-blend-mode:multiply;filter:url(#${f})`,
    `<div style="border:16px solid #1D4ED8;border-radius:42px;padding:12px"><div style="border:6px solid #1D4ED8;border-radius:26px;padding:22px 44px 30px;font:600 230px/.9 Display;letter-spacing:-.03em;color:#1D4ED8;white-space:nowrap">no print.</div></div>`);
  s.append(st(0.2, -5, 110, 560, "stamp2")); s.append(st(0.96, -9, 50, 500, "stamp"));
  s.append(el("p", `position:absolute;left:84px;top:1000px;margin:0;width:640px;font:400 36px/1.25 Text;color:${INK}`, "Every job waits in the shop's queue until the shop confirms your transfer."));
  s.append(el("div", `position:absolute;left:84px;top:1160px;font:500 24px/1.6 Mono;color:rgba(10,16,36,.62)`, "TRANSFER ₦2,400 · JOB K7P-29Q · 48 PAGES"));
  furniture(s, { slug: slugText("3/5"), cta: "Pay in the app, then we print" });
};
// 4. The project cover.
D.project = (s, { tall = false } = {}) => {
  const card = surface(W, H, { tone: "#2A62E0", seed: 41, grain: 12, fibres: 1400, mottle: 0.05, fa: 0.09 }); s.style.backgroundImage = `url(${card})`;
  const spine = el("div", `position:absolute;left:0;top:0;bottom:0;width:120px;background:linear-gradient(90deg,rgba(0,8,50,.35),rgba(0,8,50,0))`); s.append(spine);
  const rows = Math.floor((H - 120) / 44), coil = Array.from({ length: rows }, (_, i) => `<g transform="translate(0 ${80 + i * 44})"><ellipse cx="60" cy="0" rx="13" ry="9" fill="#0B1540"/><path d="M14 -6C30 -24 66 -22 70 -2" stroke="#0A1024" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M16 -8C30 -22 60 -20 66 -6" stroke="#59637F" stroke-width="3" fill="none" stroke-linecap="round"/></g>`).join("");
  s.append(el("svg", `position:absolute;left:0;top:0;width:120px;height:${H}px`)); s.lastChild.setAttribute("viewBox", `0 0 120 ${H}`); s.lastChild.innerHTML = coil;
  const T = (t, css) => `<div style="${css}">${t}</div>`, w = "rgba(255,255,255,.86)";
  s.append(el("div", `position:absolute;left:150px;right:70px;top:${tall ? 300 : 120}px;text-align:center;color:${WHITE};font-family:Text`,
    T("FINAL YEAR · PROJECT SEASON", `font:500 24px Mono;letter-spacing:.12em;color:${w}`)
    + T("SEND IT ONCE:", `font:600 ${tall ? 156 : 140}px/.92 Display;letter-spacing:-.04em;margin-top:${tall ? 70 : 54}px`)
    + T("A STUDY OF FINAL YEAR PRINTING<br>WITHOUT THE QUEUE", `font:500 34px/1.3 Text;letter-spacing:.04em;margin-top:30px`)
    + T("BY", `font:500 26px Text;letter-spacing:.2em;margin-top:${tall ? 80 : 56}px;color:${w}`)
    + T("YOU", `font:600 64px Display;letter-spacing:.06em;margin-top:14px`)
    + T("UPLOADED AT 11:48PM FROM YOUR PHONE,<br>IN PARTIAL FULFILMENT OF YOUR PEACE OF MIND", `font:500 26px/1.45 Text;letter-spacing:.05em;margin-top:${tall ? 80 : 56}px;color:${w}`)
    + T("DECEMBER 2026", `font:500 26px Mono;letter-spacing:.14em;margin-top:${tall ? 60 : 40}px;color:${w}`)));
  s.append(el("div", `position:absolute;right:${tall ? 90 : 76}px;bottom:${tall ? 300 : 150}px;width:270px;padding:26px 28px 30px;background:${CANARY};transform:rotate(-5deg);box-shadow:0 2px 2px rgba(0,8,50,.2),0 18px 34px rgba(0,8,50,.3);font:500 28px/1.25 Text;color:${INK}`, `Upload tonight.<br><b style="font:600 64px/1.05 Display;letter-spacing:-.03em">Collect<br>9am.</b>`));
  s.append(el("div", "position:absolute;left:150px;top:84px;display:none"));
  furniture(s, { onBlue: true, slug: slugText(tall ? "STORY" : "4/5"), cta: "Bound copies, no queue" });
  s.append(el("div", `position:absolute;left:150px;bottom:${tall ? 300 : 120}px`, logo(INK, BLUE, WHITE, 46)));
};
// 5. The equation for shop owners.
D.queue = (s) => {
  s.style.backgroundImage = `url(${surface(W, H, { seed: 51 })})`;
  s.append(el("div", "position:absolute;left:84px;top:84px", logo(INK, BLUE, INK)));
  s.append(el("div", `position:absolute;left:84px;top:200px;font:500 26px Mono;color:rgba(10,16,36,.62)`, "FOR PRINT SHOPS"));
  const items = ["Chats", "Screenshots", "“Which one?”", "“I don pay o”"];
  items.forEach((t, i) => {
    s.append(el("div", `position:absolute;left:84px;top:${260 + i * 132}px;font:600 118px/1 Display;letter-spacing:-.045em;color:rgba(10,16,36,.4);filter:url(#toner)`, `${i ? "+ " : ""}${t}`));
    s.append(el("div", `position:absolute;left:72px;top:${318 + i * 132}px;height:22px;width:${[420, 760, 800, 880][i]}px;background:${BLUE};transform:rotate(${[-1.5, 1, -0.8, 1.4][i]}deg);mix-blend-mode:multiply;filter:url(#stamp2);border-radius:4px`));
  });
  s.append(el("div", `position:absolute;left:84px;top:790px;font:600 210px/.88 Display;letter-spacing:-.05em;color:${INK}`, `= One<br><span style="color:${BLUE}">queue.</span>`));
  s.append(el("p", `position:absolute;left:84px;top:1205px;margin:0;width:760px;font:400 32px/1.25 Text;color:${INK}`, "Every job in one list, with its payment beside it."));
  furniture(s, { slug: slugText("5/5"), cta: "Shop owners: get the poster" });
};
// Print: the counter poster as a printer's test page.
D.testpage = (s) => {
  s.style.backgroundImage = `url(${surface(W, H, { tone: "#F3F4F6", seed: 61, grain: 7, fibres: 1200 })})`;
  s.append(el("div", "position:absolute;left:96px;top:96px", logo(INK, BLUE, INK, 64)));
  s.append(el("div", `position:absolute;right:96px;top:108px;font:500 24px/1.5 Mono;color:rgba(10,16,36,.62);text-align:right`, "TEST PAGE · A4 · 300 DPI<br>PRINT FROM YOUR PHONE"));
  const sw = [[INK, "INK"], [BLUE, "SCAN BLUE"], ["#E8ECF1", "PAPER"], [CANARY, "CANARY"]];
  s.append(el("div", `position:absolute;left:96px;right:96px;top:220px;display:flex;height:64px;border:2px solid ${INK}`, sw.map(([c, t]) => `<div style="flex:1;background:${c};position:relative"><span style="position:absolute;left:12px;bottom:-34px;font:500 20px Mono;color:rgba(10,16,36,.7)">${t}</span></div>`).join("")));
  s.append(el("div", `position:absolute;left:90px;top:350px;font:600 196px/.86 Display;letter-spacing:-.05em;color:${INK}`, `Scan. Send.<br><span style="color:${BLUE}">Pick up.</span>`));
  s.append(el("div", `position:absolute;left:96px;top:760px;width:600px;height:600px;box-sizing:border-box;background:#fff;border:3px solid ${INK};padding:24px`, qrSVG({ ground: "#FFFFFF", quiet: 2 })));
  s.append(el("div", `position:absolute;left:96px;top:740px;font:500 20px Mono;color:rgba(10,16,36,.7);transform:translateY(-100%)`, "FIG. 1 · SCAN WITH YOUR CAMERA"));
  s.append(el("div", `position:absolute;left:744px;right:96px;top:760px;font:400 32px/1.3 Text;color:${INK}`,
    `<div style="font:500 22px Mono;color:rgba(10,16,36,.62);margin-bottom:12px">OR TYPE THE SHOP CODE</div><div style="display:inline-block;background:${CANARY};font:700 58px Mono;padding:10px 22px;border-radius:12px">K7P-29Q</div>
     <ol style="margin:44px 0 0;padding:0;list-style:none;font:500 32px/1.3 Text">${["Scan the code.", "Send your file.", "Pay by transfer.", "Collect at the counter."].map((t, i) => `<li style="display:flex;gap:16px;padding:16px 0;border-top:2px solid rgba(10,16,36,.18)"><span style="font:700 26px Mono;color:${BLUE};padding-top:4px">0${i + 1}</span>${t}</li>`).join("")}</ol>`));
  const wedge = Array.from({ length: 11 }, (_, i) => `<div style="flex:1;background:rgba(10,16,36,${i / 10})"></div>`).join("");
  s.append(el("div", `position:absolute;left:96px;right:96px;top:1440px;display:flex;height:34px;border:2px solid ${INK}`, wedge));
  s.append(el("div", `position:absolute;left:96px;right:96px;top:1484px;display:flex;justify-content:space-between;font:500 18px Mono;color:rgba(10,16,36,.6)`, Array.from({ length: 11 }, (_, i) => `<span>${i * 10}</span>`).join("")));
  furniture(s, { slug: slugText("COUNTER POSTER · A4"), cta: "printa-app.vercel.app" });
};
// ---------- the sets ----------
const SETS = {
  post: [D.process, D.notice, D.stamp, D.project, D.queue],
  story: [(s) => D.process(s, { tall: true }), (s) => D.project(s, { tall: true })],
  print: [D.testpage, (s) => D.notice(s, { flat: true })],
};
const set = SETS[window.FORMAT || "post"], sheets = [];
window.ready = Promise.all(["600 100px Display", "400 40px Text", "500 40px Text", "500 40px Mono", "700 40px Mono"].map((f) => document.fonts.load(f))).then(() => {
  const root = document.querySelector("#root"); root.style.cssText = `position:relative;width:${W}px;height:${H}px;zoom:${innerWidth / W}`;
  set.forEach((d) => { const s = sheetEl(PAPER); d(s); s.style.visibility = "hidden"; root.append(s); sheets.push(s); });
});
window.renderAt = (t) => { const n = Math.max(0, Math.min(sheets.length - 1, Math.round(t >= 100 ? t - 100 : t))); sheets.forEach((s, i) => (s.style.visibility = i === n ? "visible" : "hidden")); };
window.FILM = { duration: set.length, fps: 1 };
