// Illustration kit: solid objects in hand-picked print tones, lit by one hard light that throws real shadows, seen through a flat (orthographic) camera.
// Depth comes from six things, all on by default: five tones, light that turns across flat faces, a bright rim, two hard glints, shadows objects throw on each other, and a woven ground.
// Units are pixels on the artboard; y points up.
import * as T from "./assets/three.min.js";
export { T };
export const LIGHT = new T.Vector3(-0.5, 0.62, 0.6).normalize();
const C = (h) => new T.Color().setStyle(h, T.NoColorSpace);
const SHADOW = { sm: { value: null }, sv: { value: new T.Matrix4() }, st: { value: 1 / 4096 } }; // shared by every material, filled by stage().draw
// 1 where the light reaches world point p, 0 where something is in the way.
const LIT = `uniform sampler2D sm; uniform mat4 sv; uniform float st;
  float lit(vec3 p){ vec4 q = sv * vec4(p, 1.); vec3 c = q.xyz * .5 + .5; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1.) return 1.;
    float s = 0.; for (int i = 0; i < 4; i++) s += step(c.z, texture2D(sm, c.xy + st * .7 * (vec2(i & 1, i >> 1) * 2. - 1.)).r); return s * .25; }`;

// Three tones become five: a warm highlight above and a deep, richer shade below. Pass five to choose them all.
export function five(t) {
  if (t.length === 5) return t.map(C);
  const [a, b, d] = t.map(C), h = {}; d.getHSL(h, T.LinearSRGBColorSpace);
  return [a.clone().lerp(C("#FFF9EA"), 0.62), a, b, d, new T.Color().setHSL(h.h, Math.min(1, h.s * 1.08), h.l * 0.52, T.LinearSRGBColorSpace)];
}
// tones: [light, mid, dark] or [highlight, light, mid, dark, deep]. Pick by hand and shift hue as it darkens; never just add black.
// glint: strength of the two hard bands on flat faces (0 for paper, cloth, matte). turn: how much light changes across a flat face.
// rim: bright edge on the lit side. dot: halftone cell in pixels. map/back: print on the front, tones for the back of thin sheets.
export function paint(tones, { dot = 6, cut = [0.62, 0.12], glint = 0.8, turn = 0.3, rim = 1, ribs = 0, map = null, back = null, side = T.FrontSide } = {}) {
  const t = five(tones), b = five(back || tones), v = (x) => ({ value: x });
  const m = new T.ShaderMaterial({
    side: back ? T.DoubleSide : side,
    uniforms: { t: v(t), tb: v(b), L: v(LIGHT), cut: v(new T.Vector2(...cut)), dot_: v(dot), glint: v(glint), turn: v(turn), rim: v(rim), ribs: v(ribs), map: v(map), mid: v(new T.Vector3()), size: v(1), ...SHADOW },
    defines: { ...(map ? { PRINT: 1 } : {}), ...(back ? { SHEET: 1 } : {}), ...(ribs ? { RIBS: 1 } : {}) },
    vertexShader: `varying vec3 n, w, q, l, ax, ay; varying vec2 u; uniform vec3 mid; uniform float size;
      void main(){ n = normalize(mat3(modelMatrix) * normal); u = uv; w = (modelMatrix * vec4(position, 1.)).xyz; mat3 R = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz)); q = R * (position - mid) / size; l = position; ax = R[0]; ay = R[1];
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: LIT + `uniform vec3 t[5], tb[5], L; uniform vec2 cut; uniform float dot_, glint, turn, rim; uniform sampler2D map; uniform float ribs; varying vec3 n, w, q, l, ax, ay; varying vec2 u;
      float band(float x, float c, float h){ float e = fwidth(x) + 1e-4; return smoothstep(h + e, h - e, abs(x - c)); }
      void main(){
        vec3 N = normalize(n), c[5]; for (int i = 0; i < 5; i++) c[i] = t[i];
        #ifdef SHEET
        if (N.z < 0.) { N = -N; for (int i = 0; i < 5; i++) c[i] = tb[i]; }
        #endif
        #ifdef RIBS
        float an = atan(l.y, l.x); N = normalize(N + (ay * cos(an) - ax * sin(an)) * .85 * clamp(2.6 * sin(an * ribs), -1., 1.));
        #endif
        float flat_ = 1. - smoothstep(.0005, .004, length(fwidth(N)));           // 1 on flat faces
        float k0 = dot(N, L), k = k0 + turn * flat_ * dot(q, normalize(vec3(L.xy, 0.))), e = fwidth(k) + 1e-4;
        vec2 g = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / dot_; float r = length(fract(g) - .5), a = fwidth(length(g)) * .8;
        #define DOTS(s) ((1. - smoothstep((s) - a, (s) + a, r)) * step(.03, s))
        float lightness = clamp((k - cut.x + .16) / .34, 0., 1.), shade = clamp((cut.x - .12 - k) / (cut.x - cut.y), 0., 1.);
        vec3 col = mix(c[2], c[1], max(smoothstep(cut.x + .14 - e, cut.x + .14 + e, k), DOTS(.62 * lightness)));   // mid opens into light through dots
        col = mix(col, c[3], DOTS(.6 * shade) * .8);                                                                // and closes into dark the same way
        col = mix(col, c[3], smoothstep(cut.y + e, cut.y - e, k));
        col = mix(col, c[4], smoothstep(-.42 + e, -.42 - e, k));
        float sun = lit(w + normalize(n) * sign(dot(normalize(n), N)) * 5.) * smoothstep(-.02, .06, k0);
        if (k0 > -.02) col = mix(k > cut.y ? mix(c[3], c[2], .18) : c[4], col, sun);                                // a real shadow thrown by another part
        float x = dot(q.xy, vec2(.88, -.47));
        col = mix(col, c[0], glint * flat_ * sun * step(.3, N.z) * max(band(x, -.16, .1), band(x, .06, .028)) * smoothstep(.0, .3, k0));
        float edge = 1. - abs(N.z), side_ = dot(normalize(N.xy + 1e-5), normalize(L.xy));
        col = mix(col, c[0], rim * (1. - flat_) * sun * smoothstep(.12, .2, edge) * smoothstep(.55, .66, side_) * smoothstep(.95, .88, edge));
        col = mix(col, c[2], rim * (1. - flat_) * .55 * smoothstep(.72, .8, edge) * smoothstep(-.7, -.8, side_));     // light bounced back from the ground
        #ifdef PRINT
        if (n.z >= 0.) { vec4 p = texture2D(map, u); col = mix(col, p.rgb * mix(.62, 1., sun), p.a); }
        #endif
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  m.userData = { tones, opts: { dot, cut, glint, turn, rim, map, back, side } };
  return m;
}
// The same paint with some settings changed.
export const repaint = (m, tones, opts = {}) => paint(tones || m.userData.tones, { ...m.userData.opts, ...opts });
// The backdrop: a woven sheet that catches every shadow. tones: [lit, base, shadow] of the same colour. weave: 0..1. x0/x1: where it sits, so a carousel can have one per slide.
// pattern: "chevron" | "dots" | "rays" | "arcs"; focus: [x, y] in pixels where the light pools.
export function ground(tones, { x0 = 0, x1 = 1080, h = 1350, z = -420, weave = 0.6, pattern = "chevron", cell = 9, focus = [0.45, 0.62], pool = 0.75 } = {}, parent) {
  const w = x1 - x0, t = tones.map(C), m = new T.ShaderMaterial({
    uniforms: { t: { value: t }, wv: { value: weave }, cell: { value: cell }, f: { value: new T.Vector2(x0 + w * focus[0], h * focus[1]) }, span: { value: Math.max(w, h) }, pool: { value: pool }, ...SHADOW },
    defines: { ["P_" + pattern.toUpperCase()]: 1 },
    vertexShader: `varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: LIT + `uniform vec3 t[3]; uniform float wv, cell, span, pool; uniform vec2 f; varying vec3 w;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 p = w.xy; float d = length((p - f) / span), on = 0.;
        #if defined(P_CHEVRON)
        float a = (p.y + abs(mod(p.x, cell * 4.) - cell * 2.)) / cell; on = smoothstep(.3, .42, abs(fract(a) - .5));
        #elif defined(P_DOTS)
        vec2 g = fract(p / cell + vec2(0., .5 * step(.5, fract(p.x / cell / 2.)))) - .5; on = smoothstep(.3, .2, length(g));
        #elif defined(P_RAYS)
        float a = atan(p.y - f.y, p.x - f.x) * 36. / 6.28318; on = smoothstep(.0, .04, abs(fract(a) - .5) - .25);
        #elif defined(P_ARCS)
        float a = length(p - f) / (cell * 14.); on = fract(a);
        #endif
        float light = clamp(1. - d * 1.35, 0., 1.);
        vec3 col = mix(t[1], t[0], light * light * pool);
        col = mix(col, mix(t[1], t[2], .5), on * wv * mix(.62, .4, light));
        col += (hash(floor(p)) - .5) * .022;
        float s = lit(w + vec3(0., 0., 2.));
        gl_FragColor = vec4(mix(mix(t[2], t[2] * .94, on * wv), col, s), 1.);
      }` });
  const g = new T.Mesh(new T.PlaneGeometry(w + 1, h), m); g.position.set(x0 + w / 2, h / 2, z); g.userData.noCast = true; parent?.add(g);
  return g;
}

const mesh = (g, m, parent) => {
  const x = new T.Mesh(g, m); g.computeBoundingSphere(); const { center, radius } = g.boundingSphere;
  if (m.uniforms?.mid) x.onBeforeRender = () => { m.uniforms.mid.value.copy(center); m.uniforms.size.value = radius; m.uniformsNeedUpdate = true; };
  parent?.add(x); return x;
};
export { mesh };
export function roundRect(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// A solid slab of any outline, centred front to back.
export function slab(shape, depth, bevel = 0, curveSegments = 40) {
  const g = new T.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bevel >= 5 ? 6 : 2, curveSegments });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return bevel >= 5 ? smooth(g) : g; // thinner edges show no shading, and smoothing them all costs seconds
}
// Averages normals across small angles, so bevels shade as curves while real corners stay sharp.
function smooth(g, limit = Math.cos(0.6)) {
  const p = g.attributes.position, n = g.attributes.normal, near = new Map(), out = new Float32Array(n.count * 3);
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 50)).join();
  for (let i = 0; i < n.count; i++) { const k = key(i); near.get(k)?.push(i) ?? near.set(k, [i]); }
  for (let i = 0; i < n.count; i++) {
    const a = new T.Vector3().fromBufferAttribute(n, i), sum = new T.Vector3(), b = new T.Vector3();
    for (const j of near.get(key(i))) if (b.fromBufferAttribute(n, j).dot(a) > limit) sum.add(b);
    sum.normalize().toArray(out, i * 3);
  }
  g.setAttribute("normal", new T.Float32BufferAttribute(out, 3));
  return g;
}
// Coin lying in its own XY plane, face towards +z. emblem: a Shape sized for a unit circle.
// Milled edge, raised rim, a ring of beads and a raised emblem in a deeper tone, so it reads against the face.
export function coin(r, h, body, faceTones, emblem, { ribs = Math.round(r * 0.3), beads = 0 } = {}) {
  const g = new T.Group(), t = five(body.userData.tones).map((c) => "#" + c.getHexString(T.LinearSRGBColorSpace));
  const own = (body.userData.kit ||= {}), edge = (own[ribs] ||= repaint(body, null, { ribs })), deep = (own.deep ||= repaint(body, [t[1], t[2], t[3], t[4], t[4]], { glint: 0.35 }));
  mesh(new T.CylinderGeometry(r * 0.985, r * 0.985, h * 0.8, 160, 1, true).rotateX(Math.PI / 2), edge, g);
  for (const z of [-1, 1]) mesh(new T.CylinderGeometry(r, r, h * 0.1, 128).rotateX(Math.PI / 2), body, g).position.z = z * h * 0.45;
  const b = Math.max(3, r * 0.022), z = h * 0.6, arc = (x, a0, a1) => Array.from({ length: 7 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / 6; return new T.Vector2(x + Math.cos(a) * b, z - b + Math.sin(a) * b); });
  mesh(new T.LatheGeometry([new T.Vector2(r, h * 0.4), ...arc(r - b, 0, Math.PI / 2), ...arc(r * 0.83 + b, Math.PI / 2, Math.PI), new T.Vector2(r * 0.83, h * 0.4)], 160).rotateX(Math.PI / 2).scale(1, -1, 1), repaintSide(body, own), g).scale.z = 1;
  mesh(new T.CylinderGeometry(r * 0.84, r * 0.84, h * 0.1, 96).rotateX(Math.PI / 2), faceTones, g).position.z = h * 0.48;
  for (let i = 0; i < beads; i++) { const a = (i / beads) * Math.PI * 2; mesh(new T.SphereGeometry(r * 0.017, 12, 8), deep, g).position.set(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76, h * 0.54); }
  if (emblem) mesh(slab(emblem, h * 0.32, 0, 48).scale(r * 0.52, r * 0.52, 1), deep, g).position.z = h * 0.62;
  return g;
}
// Lathed parts face inwards after turning, so they are drawn from both sides.
const repaintSide = (m, own) => (own.side ||= repaint(m, null, { side: T.DoubleSide }));
// A paper strip that follows points [x, y, z]. across: direction and width of the sheet. grow: 0..1 how much is unrolled.
export function strip(points, across, mat, steps = 420) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, "centripetal");
  const P = curve.getSpacedPoints(steps), w = new T.Vector3(...across), pos = [], uv = [], nor = [], idx = [], len = curve.getLength() / w.length();
  P.forEach((p, i) => {
    const t = P[Math.min(steps, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), n = t.cross(w).normalize();
    for (const k of [-0.5, 0.5]) { pos.push(p.x + w.x * k, p.y + w.y * k, p.z + w.z * k); nor.push(n.x, n.y, n.z); uv.push((i / steps) * len, k + 0.5); }
    if (i < steps) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = mesh(g, mat);
  m.grow = (p) => g.setDrawRange(0, Math.round(Math.max(0, Math.min(1, p)) * steps) * 6);
  return m;
}
// Repeating print for a strip: draw(ctx, size) paints one square repeat. x runs along the strip.
export function print(draw, size = 1024) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const x = c.getContext("2d"), t = new T.CanvasTexture(c);
  t.redraw = () => { x.clearRect(0, 0, size, size); draw(x, size); t.needsUpdate = true; }; // call once fonts have loaded
  t.redraw(); t.wrapS = 1000; t.anisotropy = 8; t.colorSpace = T.NoColorSpace;
  return t;
}
export function stage(w = innerWidth, h = innerHeight) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(devicePixelRatio); r.setSize(w, h); r.outputColorSpace = "srgb-linear"; /* colours go out exactly as written */ r.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.OrthographicCamera(0, w, h, 0, -6000, 6000), N = Math.min(4096, r.capabilities.maxTextureSize);
  const rt = new T.WebGLRenderTarget(N, N, { depthTexture: new T.DepthTexture(N, N, T.UnsignedIntType), magFilter: T.NearestFilter, minFilter: T.NearestFilter });
  const sun = new T.OrthographicCamera(-1, 1, 1, -1, 0, 9000), blind = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false });
  SHADOW.sm.value = rt.depthTexture; SHADOW.st.value = 1 / N;
  return { r, scene, cam, canvas: r.domElement, draw(x = 0, y = 0, zoom = 1) {
    cam.position.set(x, y, 0); cam.zoom = zoom; cam.updateProjectionMatrix();
    // First from the light's side, to learn what it can reach; then the picture.
    const cx = x + (cam.left + cam.right) / 2, cy = y + (cam.top + cam.bottom) / 2, R = Math.max(cam.right - cam.left, cam.top - cam.bottom) * 0.95;
    sun.left = sun.bottom = -R; sun.right = sun.top = R; sun.position.set(cx, cy, 0).addScaledVector(LIGHT, 4500); sun.lookAt(cx, cy, 0); sun.updateProjectionMatrix(); sun.updateMatrixWorld();
    SHADOW.sv.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    const hide = []; scene.traverse((o) => { if (o.userData.noCast && o.visible) { hide.push(o); o.visible = false; } });
    SHADOW.sm.value = null; scene.overrideMaterial = blind; r.setRenderTarget(rt); r.clear(); r.render(scene, sun); r.setRenderTarget(null); scene.overrideMaterial = null; SHADOW.sm.value = rt.depthTexture;
    hide.forEach((o) => { o.visible = true; }); r.render(scene, cam);
  } };
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const outExpo = (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));
export const inOut = (p) => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2);
export function spring(t, zeta = 0.7, hz = 2.2) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * hz, q = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(q * t) + ((zeta * w) / q) * Math.sin(q * t));
}
