// PRINTA photo series: generated photography and renders, type set live on top.
// window.FORMAT: post 1080x1350, story 1080x1920, print 1240x1754 (A4, rendered at 2x).
import { qrSVG } from "./qrart.js";

const INK = "#0A1024", BLUE = "#2563EB", SKY = "#7FA6FF", CANARY = "#FFD23F", WHITE = "#FFFFFF", DEEP = "#1D4ED8";
const FORMATS = { post: [1080, 1350], story: [1080, 1920], print: [1240, 1754] };
const [W, H] = FORMATS[window.FORMAT || "post"];
const TILE = "M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z", P = "M35 25H53.33C60.7 25 66.67 30.97 66.67 38.33C66.67 45.7 60.7 51.67 53.33 51.67H45V75H35Z";
const el = (css, html = "") => { const e = document.createElement("div"); e.style.cssText = "position:absolute;" + css; e.innerHTML = html; return e; };
const logo = (tile, p, word, size = 56) => `<span style="display:flex;align-items:center;gap:${size * 0.28}px"><svg viewBox="0 0 100 100" style="width:${size}px;height:${size}px"><path d="${TILE}" fill="${tile}"/><path d="${P}" fill="${p}"/></svg><b style="font:600 ${size * 0.66}px/1 Display;letter-spacing:-.025em;color:${word}">PRINTA</b></span>`;
const h = (lines, size, colours, css = "") => `<div style="font:600 ${size}px/.9 Display;letter-spacing:-.05em;${css}">${lines.map((l, i) => `<div style="color:${colours[i]}">${l}</div>`).join("")}</div>`;

// Film grain over the whole sheet, so photo and type sit in one picture.
function grain(w, h, amount = 18, seed = 7) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), img = g.createImageData(w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { seed = (seed * 16807) % 2147483647; const v = 128 + ((seed / 2147483647) - 0.5) * amount * 2; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); return c.toDataURL();
}
const GRAIN = grain(W, H);
function sheet(img, pos = "center") {
  const s = document.createElement("section"); s.style.cssText = `position:absolute;inset:0;width:${W}px;height:${H}px;overflow:hidden;background:#000 url(img/${img}.jpg) ${pos}/cover no-repeat`;
  return s;
}
const finish = (s, { logoOn = "dark", cta = "Scan the code at your print shop", ctaOn = "dark" } = {}) => {
  s.append(el(`inset:0;background:url(${GRAIN});mix-blend-mode:soft-light;opacity:.55`));
  s.append(el(`left:84px;top:84px`, logoOn === "dark" ? logo(WHITE, BLUE, WHITE) : logo(INK, BLUE, INK)));
  s.append(el(`left:84px;right:84px;bottom:84px;display:flex;align-items:center;justify-content:space-between`,
    `<span style="background:${CANARY};color:${INK};font:600 32px/1 Display;letter-spacing:-.02em;padding:24px 34px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.25)">${cta} →</span><span style="font:500 24px Mono;color:${ctaOn === "dark" ? "rgba(255,255,255,.85)" : "rgba(10,16,36,.75)"}">printa-app.vercel.app</span>`));
};
const scrim = (css) => el(`inset:0;${css}`);

const D = {
  // 1. A hand at the counter, scanning.
  scan: (s) => {
    s.append(scrim(`background:linear-gradient(180deg,rgba(6,10,24,.92) 0%,rgba(6,10,24,.72) 30%,rgba(6,10,24,0) 56%),linear-gradient(0deg,rgba(6,10,24,.75) 0%,rgba(6,10,24,0) 22%)`));
    s.append(el(`left:80px;top:190px`, h(["Scan. Send.", "Pick up."], 168, [WHITE, SKY])));
    s.append(el(`left:84px;top:520px;width:640px;font:400 34px/1.3 Text;color:rgba(255,255,255,.9)`, "Send your file from your phone. Pay, then collect it at the counter."));
    finish(s);
  },
  // 2. The crumpled chat printout.
  crumple: (s) => {
    s.append(scrim(`background:linear-gradient(180deg,rgba(14,50,170,.55) 0%,rgba(14,50,170,0) 45%),linear-gradient(0deg,rgba(8,30,120,.6) 0%,rgba(8,30,120,0) 20%)`));
    s.append(el(`left:60px;right:60px;top:180px;text-align:center`, h(["No more", "“send am to", "my WhatsApp”."], 120, [WHITE, WHITE, CANARY])));
    s.append(el(`left:200px;right:200px;top:530px;text-align:center;font:400 32px/1.3 Text;color:rgba(255,255,255,.92)`, "Scan the shop's code. Your file goes straight to its print queue."));
    finish(s);
  },
  // 3. The stamp coming down.
  stamp: (s) => {
    s.append(scrim(`background:linear-gradient(180deg,rgba(6,10,24,.7) 0%,rgba(6,10,24,0) 45%)`));
    s.append(el(`left:78px;top:190px`, h(["No pay,", "no print."], 228, [WHITE, "#5B8CFF"])));
    s.append(el(`left:92px;bottom:190px;width:300px;font:500 28px/1.3 Text;color:${INK};transform:rotate(-4deg);transform-origin:0 100%`, "Every job waits in the shop's queue until the shop confirms your transfer."));
    finish(s, { cta: "Pay in the app, then we print" });
  },
  // 4. Bound projects in morning light.
  projects: (s) => {
    s.append(scrim(`background:linear-gradient(0deg,rgba(14,10,6,.95) 0%,rgba(14,10,6,.82) 30%,rgba(14,10,6,0) 58%)`));
    s.append(el(`left:80px;bottom:330px`, h(["Project season?", "Send it once."], 128, [WHITE, CANARY])));
    s.append(el(`left:84px;bottom:220px;width:820px;font:400 32px/1.3 Text;color:rgba(255,255,255,.9)`, "Upload tonight from your room. Your bound copies wait at the counter."));
    s.append(el(`right:110px;top:250px;width:240px;padding:22px 24px 26px;background:${CANARY};transform:rotate(6deg);box-shadow:0 3px 4px rgba(40,20,0,.25),0 22px 40px rgba(40,20,0,.35);font:500 24px/1.25 Text;color:${INK}`, `Upload tonight.<br><b style="font:600 58px/1.02 Display;letter-spacing:-.03em">Collect<br>9am.</b>`));
    finish(s, { logoOn: "light", cta: "Find a PRINTA shop" });
  },
  // 5. For shop owners: the printer, pages flying.
  printer: (s) => {
    s.append(scrim(`background:linear-gradient(0deg,rgba(6,10,24,.95) 0%,rgba(6,10,24,.82) 26%,rgba(6,10,24,0) 52%),linear-gradient(180deg,rgba(6,10,24,.6) 0%,rgba(6,10,24,0) 18%)`));
    s.append(el(`right:84px;top:100px;font:500 24px Mono;color:${CANARY};letter-spacing:.08em`, "FOR PRINT SHOPS"));
    s.append(el(`left:80px;bottom:330px`, h(["Your files.", "Not your chats."], 150, [WHITE, SKY])));
    s.append(el(`left:84px;bottom:220px;width:860px;font:400 32px/1.3 Text;color:rgba(255,255,255,.88)`, "Every job in one queue, with its payment beside it."));
    finish(s, { cta: "Get your counter poster" });
  },
  // Stories
  scanTall: (s) => {
    s.append(scrim(`background:linear-gradient(180deg,rgba(6,10,24,.94) 0%,rgba(6,10,24,.75) 34%,rgba(6,10,24,0) 58%),linear-gradient(0deg,rgba(6,10,24,.8) 0%,rgba(6,10,24,0) 24%)`));
    s.append(el(`left:80px;top:300px`, h(["Your file", "gets there", "before you do."], 150, [WHITE, WHITE, SKY])));
    s.append(el(`left:84px;top:790px;width:620px;font:400 36px/1.3 Text;color:rgba(255,255,255,.9)`, "Scan the shop's code. Send from anywhere. Pick up when it's ready."));
    finish(s);
  },
  printerTall: (s) => {
    s.append(scrim(`background:linear-gradient(90deg,rgba(6,10,24,.85) 0%,rgba(6,10,24,.4) 55%,rgba(6,10,24,0) 75%),linear-gradient(0deg,rgba(6,10,24,.85) 0%,rgba(6,10,24,0) 22%)`));
    s.append(el(`left:80px;top:300px`, h(["Print shop", "owner?"], 124, [WHITE, WHITE])));
    s.append(el(`left:80px;top:560px`, h(["One queue.", "Paid jobs.", "No chats."], 100, [SKY, SKY, SKY])));
    s.append(el(`left:84px;top:900px;width:400px;font:400 32px/1.3 Text;color:rgba(255,255,255,.9)`, "Put a PRINTA poster on your counter. Customers scan, send and pay."));
    finish(s, { cta: "Send us “POSTER”" });
  },
  // A4 counter poster: real QR on a white card over the photograph.
  counter: (s) => {
    s.append(scrim(`background:linear-gradient(90deg,rgba(14,52,190,.85) 0%,rgba(14,52,190,.55) 45%,rgba(14,52,190,0) 70%),linear-gradient(0deg,rgba(8,24,100,.55) 0%,rgba(8,24,100,0) 40%)`));
    s.append(el(`left:96px;top:96px`, logo(WHITE, BLUE, WHITE, 66)));
    s.append(el(`left:90px;top:230px`, h(["Scan.", "Send.", "Pick up."], 172, [WHITE, WHITE, CANARY])));
    s.append(el(`left:96px;top:740px;width:560px;font:400 38px/1.3 Text;color:rgba(255,255,255,.95)`, "Print from your phone at this shop. No WhatsApp, no queue."));
    s.append(el(`left:96px;right:96px;bottom:96px;height:560px;background:#fff;border-radius:44px;box-shadow:0 40px 80px rgba(4,12,60,.45);display:flex;align-items:center;gap:56px;padding:44px`,
      `<div style="width:472px;height:472px;flex:none">${qrSVG({ ground: "#FFFFFF", quiet: 1 })}</div><div style="font:400 30px/1.3 Text;color:${INK}"><div style="font:500 22px Mono;color:rgba(10,16,36,.6);letter-spacing:.06em">OR TYPE THIS SHOP'S CODE</div><div style="display:inline-block;margin-top:14px;background:${CANARY};font:700 62px Mono;padding:10px 24px;border-radius:14px">K7P-29Q</div><div style="margin-top:34px;font:500 30px/1.5 Text">1 · Scan the code<br>2 · Send your file<br>3 · Pay by transfer<br>4 · Collect here</div><div style="margin-top:26px;font:500 22px Mono;color:rgba(10,16,36,.6)">printa-app.vercel.app</div></div>`));
    s.append(el(`inset:0;background:url(${GRAIN});mix-blend-mode:soft-light;opacity:.4;pointer-events:none`));
  },
};

const SETS = {
  post: [["scan", "scan"], ["crumple", "crumple"], ["stamp", "stamp"], ["projects", "projects", "center"], ["printer", "printer"]],
  story: [["scanTall", "scan-tall"], ["printerTall", "printer-tall"]],
  print: [["counter", "pages-tall", "center top"]],
};
const set = SETS[window.FORMAT || "post"], sheets = [];
window.ready = Promise.all([...["600 100px Display", "400 40px Text", "500 40px Text", "500 40px Mono", "700 40px Mono"].map((f) => document.fonts.load(f)),
  ...set.map(([, img]) => new Promise((r) => { const i = new Image(); i.onload = r; i.onerror = r; i.src = `img/${img}.jpg`; }))]).then(() => {
  const root = document.querySelector("#root"); root.style.cssText = `position:relative;width:${W}px;height:${H}px;zoom:${innerWidth / W}`;
  set.forEach(([d, img, pos]) => { const s = sheet(img, pos); D[d](s); s.style.visibility = "hidden"; root.append(s); sheets.push(s); });
});
window.renderAt = (t) => { const n = Math.max(0, Math.min(sheets.length - 1, Math.round(t >= 100 ? t - 100 : t))); sheets.forEach((s, i) => (s.style.visibility = i === n ? "visible" : "hidden")); };
window.FILM = { duration: set.length, fps: 1 };
