// PRINTA campaign. One engine, three formats: feed (a 4-slide carousel cut from one scene), story, poster.
// renderAt(100 + n) draws finished slide n. Each page sets window.PAGE before loading this file.
import { T, ground, mesh, strip, stage } from "./art.js";
import { M, tile, module, bubble, stamp, printer, project, phone, slip, ticketPaint, ticket, textures } from "./objects.js";
import { qrSVG } from "./qrart.js";

const G = { ink: ["#1F2B52", "#0F1730", "#060A18"], blue: ["#3F7DFF", "#2563EB", "#1538B0"], paper: ["#F5F7FB", "#E3E8EF", "#B6C1D2"], canary: ["#FFE47E", "#FFD23F", "#DE9C17"] };
const C = { ink: "#0A1024", paper: "#E8ECF1", sky: "#8DB1FF", blue: "#2563EB", deep: "#1D4ED8", canary: "#FFD23F" };
const logo = (tile, p, word) => `<span class="lock"><svg viewBox="0 0 100 100"><path d="M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z" fill="${tile}"/><path d="M35 25H53.33C60.7 25 66.67 30.97 66.67 38.33C66.67 45.7 60.7 51.67 53.33 51.67H45V75H35Z" fill="${p}"/></svg><b style="color:${word}">PRINTA</b></span>`;
const place = (o, x, y, z, rot = [0, 0, 0], s = 1) => { o.position.set(x, y, z); o.rotation.set(...rot); o.scale.setScalar(s); return o; };
const chat = [
  [["IMG_2041.jpg", "3.1 MB"], { file: true }], [["Abeg print 3 copies"], { mine: true, w: 560 }], [["final final (2).pdf", "48 pages"], { file: true, w: 600 }],
  [["Is it clear?"], { mine: true, w: 380 }], [["Which one again?"], { w: 460 }], [["Pls na the second one"], { mine: true, w: 580 }],
];

const PAGES = {
  feed: { W: 1080, H: 1350, slides: [
    { g: G.ink, weave: 0.75, focus: [0.62, 0.3], ink: C.paper, hot: C.sky, size: 168, h: ["Scan. Send.", "*Pick up."], p: "Send your file from your phone. Pay, then collect it at the counter.", logo: [C.paper, C.blue, C.paper] },
    { g: G.paper, weave: 0.5, focus: [0.5, 0.3], ink: C.ink, hot: C.blue, size: 128, h: ["No more", "*“send am to", "*my WhatsApp”."], p: "Your file lands in the shop's print queue, not in a chat.", logo: [C.ink, C.blue, C.ink] },
    { g: G.blue, weave: 0.5, focus: [0.55, 0.35], ink: "#FFFFFF", hot: C.canary, size: 168, h: ["No pay,", "*no print."], p: "Every job waits in the queue until the shop confirms your transfer.", logo: [C.ink, C.blue, "#FFFFFF"] },
    { g: G.canary, weave: 0.5, focus: [0.55, 0.4], ink: C.ink, hot: C.deep, size: 138, h: ["Project season?", "*Send it once."], p: "Upload tonight. Collect your bound copies in the morning.", logo: [C.ink, C.blue, C.ink] },
  ] },
  story: { W: 1080, H: 1920, slides: [
    { g: G.blue, weave: 0.5, focus: [0.5, 0.32], ink: "#FFFFFF", hot: C.canary, size: 138, top: 250, h: ["Your file", "gets there", "*before you do."], p: "Scan the shop's code. Send from anywhere.", logo: [C.ink, C.blue, "#FFFFFF"] },
    { g: G.ink, weave: 0.75, focus: [0.5, 0.3], ink: C.paper, hot: C.sky, size: 150, top: 250, h: ["Print shop", "owner?", "*Get the poster."], p: "One queue for every job. Send us “POSTER” to start.", logo: [C.paper, C.blue, C.paper] },
  ] },
  poster: { W: 1080, H: 1528, slides: [
    { g: G.blue, weave: 0.5, focus: [0.7, 0.55], ink: "#FFFFFF", hot: C.canary, size: 176, h: ["Scan. Send.", "*Pick up."], p: "Print from your phone at this shop.", logo: [C.ink, C.blue, "#FFFFFF"], qr: true },
    { g: G.paper, weave: 0.5, focus: [0.5, 0.35], ink: C.ink, hot: C.blue, size: 128, h: ["No more", "*“send am to", "*my WhatsApp”."], p: "Scan the PRINTA code at your print shop's counter. Your file goes straight to its queue.", logo: [C.ink, C.blue, C.ink], foot: true },
  ] },
};
PAGES.mix = { W: 1080, H: 1350, slides: [
  { g: G.ink, weave: 0.75, focus: [0.6, 0.35], ink: C.paper, hot: C.sky, size: 128, h: ["Look for this", "*at the counter."], cta: "Scan the tile at your shop", p: "Every PRINTA shop has the tile on its counter. Scan it to send your file.", logo: [C.paper, C.blue, C.paper] },
  { g: G.canary, weave: 0.5, focus: [0.55, 0.35], ink: C.ink, hot: C.deep, size: 124, h: ["Send it from", "*your hostel", "*bed."], cta: "Find a PRINTA shop", p: "Pick your shop, upload, pay. Walk over when it's ready.", logo: [C.ink, C.blue, C.ink] },
  { g: G.blue, weave: 0.5, focus: [0.5, 0.4], ink: "#FFFFFF", hot: C.canary, size: 170, h: ["Paid.", "*You're next."], cta: "Pay in the app, then we print", p: "The shop sees your transfer against your job, then prints it.", logo: [C.ink, C.blue, "#FFFFFF"] },
] };
const page = PAGES[window.PAGE || "feed"], { W, H, slides } = page;

// Copy, set live in HTML over the picture.
const box = document.querySelector("#strip"); box.style.width = W * slides.length + "px";
const S = stage(innerWidth, innerHeight); document.body.append(S.canvas);
const copy = box.cloneNode(false); copy.id = ""; copy.style.cssText += `position:absolute;left:0;top:0;transform-origin:0 0;height:${H}px`; document.body.append(copy);
slides.forEach((s, i) => {
  const d = document.createElement("div"); d.className = "copy"; d.style.cssText = `left:${i * W}px;width:${W}px;height:${H}px;color:${s.ink};padding-top:${s.top ?? 64}px`;
  d.innerHTML = `<header>${logo(...s.logo)}${s.cta ? "" : '<span class="url">printa-app.vercel.app</span>'}</header>`
    + (s.cta ? `<div class="ctabar"><span class="pill">${s.cta} →</span><span class="dom">printa-app.vercel.app</span></div>` : "") + `<h1 style="font-size:${s.size}px">${s.h.map((l) => `<span${l[0] === "*" ? ` style="color:${s.hot}"` : ""}>${l.replace("*", "")}</span>`).join("")}</h1><p>${s.p}</p>`
    + (s.qr ? `<div class="qr"><div class="card">${qrSVG({ ground: "#FFFFFF", quiet: 3 })}</div><div class="code"><small>Or type this shop's code</small><b>K7P-29Q</b></div></div>` : "")
    + (s.foot ? `<div class="foot"><b>Look for this tile at the counter</b></div>` : "");
  copy.append(d);
});

const { scene } = S;
slides.forEach((s, i) => ground(s.g, { x0: i * W, x1: (i + 1) * W, h: H, weave: s.weave, focus: s.focus, pattern: "chevron" }, scene));

// The pictures. x0 is the slide's left edge in the scene.
if (window.PAGE === "story") {
  // Story 1: phone, the ticket sliding out of the screen and off the bottom
  scene.add(place(phone(1.55), 600, 640, 120, [-0.2, -0.38, 0.12]));
  scene.add(strip([[560, 560, 200], [420, 360, 260], [240, 220, 300], [-80, 160, 300]], [50, -250, 40], ticketPaint(), 300));
  scene.add(place(module(70, M.canary), 960, 860, 40, [0.5, 0.6, 0.2])); scene.add(place(module(54, M.ink), 130, 560, -100, [0.3, -0.5, 0.4]));
  // Story 2: the printer, the job queue coming out of it
  const x = W;
  scene.add(place(printer(1.1), x + 560, 520, 0, [0.42, -0.55, 0.04]));
  scene.add(strip([[x + 520, 540, 330], [x + 420, 330, 520], [x + 200, 220, 620], [x - 80, 240, 620]], [-40, 40, 250], ticketPaint(), 300));
  scene.add(place(module(64, M.canary), x + 960, 1120, -150, [0.5, 0.6, 0.2])); scene.add(place(module(44, M.blue), x + 140, 760, -150, [0.3, -0.5, 0.4]));
} else if (window.PAGE === "mix") {
  // Mix 1: the tile, big, breaking the bottom right corner
  scene.add(place(tile(660, { body: M.tilePaper }), 700, 290, 60, [-0.24, -0.4, 0.1]));
  scene.add(place(module(84, M.blue), 160, 560, -200, [0.5, 0.6, 0.2])); scene.add(place(module(54, M.canary), 980, 760, -120, [0.3, -0.5, 0.4])); scene.add(place(module(40, M.blue), 330, 160, 200, [0.2, 0.7, -0.3]));
  // Mix 2: the phone, leaning out of the bottom edge
  const x2 = W; scene.add(place(phone(1.3), x2 + 760, 300, 120, [-0.3, -0.46, 0.2]));
  scene.add(place(module(70, M.blue), x2 + 170, 520, -100, [0.5, 0.6, 0.2])); scene.add(place(module(50, M.ink), x2 + 990, 900, -150, [0.3, -0.5, 0.4]));
  // Mix 3: the stamped slip, the stamp lifting away
  const x3 = 2 * W; scene.add(place(slip(1.3), x3 + 560, 450, 60, [-0.62, 0.12, 0.2])); scene.add(place(stamp(1.4), x3 + 930, 620, 420, [0.42, -0.6, -0.4]));
  scene.add(place(module(60, M.canary), x3 + 160, 700, -150, [0.5, 0.6, 0.2]));
} else if (window.PAGE === "poster") {
  // Poster 1, counter: the tile at the right, ticket running out of it and behind the QR card
  scene.add(place(tile(560), 860, 600, 120, [-0.22, -0.3, 0.08]));
  scene.add(strip([[760, 520, -150], [600, 380, 260], [400, 300, 280], [100, 280, 260], [-120, 320, 240]], [40, -250, 40], ticketPaint(), 300));
  scene.add(place(module(66, M.canary), 980, 1010, -100, [0.5, 0.6, 0.2])); scene.add(place(module(48, M.ink), 700, 820, -200, [0.3, -0.5, 0.4]));
  // Poster 2, campus wall: the chat pile, ticket behind it
  const x = W, spots = [[340, 740, -0.08], [700, 610, 0.1], [370, 480, 0.06], [720, 350, -0.1], [400, 230, 0.06]];
  chat.slice(0, 5).forEach(([l, o], i) => { const [bx, by, r] = spots[i]; scene.add(place(bubble(l, o), x + bx, by, 60 + i * 50, [-0.1 * (i % 2 ? 1 : -1), 0.2 * (i % 2 ? -1 : 1), r], 1.15)); });
  scene.add(strip([[x - 80, 420, -250], [x + 300, 520, -250], [x + 640, 380, -250], [x + 1160, 560, -250]], [50, 250, -40], ticketPaint(), 300));
  scene.add(place(module(60, M.canary), x + 960, 900, -100, [0.5, 0.6, 0.2]));
} else {
  // Feed: one continuous scene, the ticket runs through all four slides.
  scene.add(place(tile(740, { body: M.tilePaper }), 820, 330, 60, [-0.28, -0.38, 0.08]));
  scene.add(place(module(80, M.blue), 150, 640, -200, [0.5, 0.6, 0.2])); scene.add(place(module(52, M.canary), 990, 840, 300, [0.3, -0.5, 0.4]));
  const x1 = W, spots = [[440, 610, -0.08], [650, 455, 0.07], [430, 300, 0.05], [740, 165, -0.1], [360, 50, 0.06]];
  chat.slice(0, 5).forEach(([l, o], i) => { const [bx, by, r] = spots[i]; scene.add(place(bubble(l, o), x1 + bx, by, 40 + i * 70, [-0.12 * (i % 2 ? 1 : -1), 0.26 * (i % 2 ? -1 : 1), r], 1.3)); });
  const x2 = 2 * W; scene.add(place(slip(1.25), x2 + 520, 250, 60, [-0.62, 0.1, 0.22])); scene.add(place(stamp(1.9), x2 + 790, 470, 360, [0.3, -0.55, -0.32]));
  scene.add(place(module(60, M.canary), x2 + 960, 830, 300, [0.5, 0.6, 0.2])); scene.add(place(module(44, M.ink), x2 + 140, 720, 120, [0.3, -0.5, 0.4]));
  const x3 = 3 * W; scene.add(place(project(0.9), x3 + 650, 250, 60, [-0.55, 0.42, 0.22]));
  scene.add(place(module(70, M.blue), x3 + 130, 520, -100, [0.5, 0.6, 0.2]));
  scene.add(strip([[780, 330, -260], [820, 150, -240], [960, 40, 220], [1160, 10, 260], [1400, 10, -160], [1700, 140, -160], [2050, 110, -200],
    [2350, 60, -240], [2760, 40, -240], [3120, 80, -240], [3450, 110, -240], [3900, 60, -260], [4420, 200, -260]], [50, 250, -40], ticketPaint(), 900));
}

window.FILM = { duration: slides.length, fps: 1 };
window.ready = Promise.all(["600 100px Display", "400 40px Text", "500 40px Text", "500 40px Mono", "700 40px Mono"].map((f) => document.fonts.load(f))).then(() => { textures.forEach((t) => t.redraw()); ticket.redraw(); });
window.renderAt = (time) => {
  const n = Math.max(0, Math.min(slides.length - 1, Math.round(time >= 100 ? time - 100 : time))), cam = n * W, z = innerHeight / H;
  box.style.transform = copy.style.transform = `scale(${z}) translateX(${-cam}px)`;
  S.cam.left = 0; S.cam.right = innerWidth / z; S.cam.top = H; S.cam.bottom = 0;
  S.draw(cam, 0);
};
