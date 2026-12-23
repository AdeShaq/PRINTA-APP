// Eight surfaces drawn on a canvas by the graphics card. No libraries, no image files.
//   const draw = texture(canvas, "light", { stops: ["#0A0410", "#5B1030", "#FF5A3C", "#FFE3B0"] }); draw(0);
// draw(t) depends only on t, so a film renders the same every time. `src` takes an <img>, a <canvas> or another texture's canvas (draw that one first).
const HEAD = `#version 300 es
precision highp float; out vec4 o; uniform vec2 res; uniform float t, scale, grain; uniform sampler2D src; uniform vec2 srcSize; uniform vec3 stops[4]; uniform vec4 at;
vec2 px; // canvas pixels, y down
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c) { c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 lab(vec3 c) { c = lin(c); vec3 m = pow(max(vec3(dot(c, vec3(.4122214708, .5363325363, .0514459929)), dot(c, vec3(.2119034982, .6806995451, .1073969566)), dot(c, vec3(.0883024619, .2817188376, .6299787005))), 0.), vec3(1. / 3.)); return vec3(dot(m, vec3(.2104542553, .7936177850, -.0040720468)), dot(m, vec3(1.9779984951, -2.4285922050, .4505937099)), dot(m, vec3(.0259040371, .7827717662, -.8086757660))); }
vec3 unlab(vec3 c) { vec3 m = vec3(c.x + .3963377774 * c.y + .2158037573 * c.z, c.x - .1055613458 * c.y - .0638541728 * c.z, c.x - .0894841775 * c.y - 1.2914855480 * c.z); m = m * m * m; return srgb(vec3(dot(m, vec3(4.0767416621, -3.3077115913, .2309699292)), dot(m, vec3(-1.2684380046, 2.6097574011, -.3413193965)), dot(m, vec3(-.0041960863, -.7034186147, 1.7076147010)))); }
// Four colours at four uneven stops, mixed in OKLab so the middle stays saturated.
vec3 ramp(float x) { vec3 c = lab(stops[0]); for (int i = 1; i < 4; i++) c = mix(c, lab(stops[i]), smoothstep(at[i - 1], at[i], x)); return unlab(c); }
vec4 photo(vec2 p) { float k = max(res.x / srcSize.x, res.y / srcSize.y); return texture(src, (p - res * .5) / (srcSize * k) + .5); } // covers the canvas
float luma(vec2 p) { return dot(photo(p).rgb, vec3(.2126, .7152, .0722)); }
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float film(float k) { return (hash(px + 17.) + hash(px * 1.7 + 91.) - 1.) * k; }
`;
const FX = {
  // Light held by a shape: one hard edge, one soft. shape 0 ring, 1 bar, 2 disc. pos and size are shares of the canvas, tilt in degrees.
  light: [{ stops: ["#0A0410", "#6A1238", "#FF5A3C", "#FFE3B0"], at: [0.02, 0.36, 0.78, 1], shape: 0, pos: [0.5, 1.02], size: 0.62, tilt: -8, soft: 0.5, drift: 1, grain: 0.05 }, `
    uniform float shape, size, tilt, soft, drift; uniform vec2 pos;
    void main() { START; float m = min(res.x, res.y); vec2 p = turn(-tilt * .01745) * (px - pos * res) / m; p += drift * .02 * vec2(sin(t * .7), cos(t * .5));
      float d = shape < .5 ? length(p * vec2(.82, 1.)) - size : shape < 1.5 ? p.x - (size - .5) : size - length(p);
      float inside = shape < 1.5 ? -d : d, edge = smoothstep(-.0015, .0015, inside), fall = exp(-max(inside, 0.) / (soft * .42)), across = shape < 1.5 && shape > .5 ? 1. - .55 * smoothstep(0., .9, abs(p.y)) : .62 + .38 * smoothstep(1., -.2, abs(p.x) / max(size, .01));
      float out_ = exp(-max(-inside, 0.) / .16) * .2; float v = mix(out_, fall, edge) * across * (1. + .1 * drift * sin(t * .9)) + (fbm(p * 2.2 + t * .05) - .5) * .1 * fall;
      o = vec4(ramp(clamp(v + film(grain), 0., 1.)), 1.); }`],
  // Colour folded into itself like silk or smoke.
  warp: [{ stops: ["#12061C", "#7A1F6B", "#FF6A3D", "#FFD9A0"], at: [0.24, 0.46, 0.66, 0.86], zoom: 1.5, fold: 2.4, seed: 1, grain: 0.05 }, `
    uniform float zoom, fold, seed;
    void main() { START; vec2 p = (px - res * .5) / min(res.x, res.y) * zoom + seed * 13.7; vec2 q = vec2(fbm(p + t * .06), fbm(p + vec2(5.2, 1.3) - t * .05)), r = vec2(fbm(p + fold * q + vec2(1.7, 9.2)), fbm(p + fold * q + vec2(8.3, 2.8) + t * .04));
      float v = fbm(p + fold * r) + .35 * (r.x - .5) + .18 * pow(q.y, 3.); o = vec4(ramp(clamp(v * 1.12 + film(grain), 0., 1.)), 1.); }`],
  // A picture in print dots. ink and paper are stops[0] and stops[3]; cell in pixels, angle in degrees.
  halftone: [{ stops: ["#2A0B34", "#2A0B34", "#FFF1DC", "#FFF1DC"], cell: 9, angle: 32, contrast: 1.25, grain: 0.02 }, `
    uniform float cell, angle, contrast;
    void main() { START; mat2 R = turn(angle * .01745); float c = cell * scale; vec2 g = R * px / c, id = floor(g) + .5; float ink = 0.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 k = id + vec2(x, y); float l = clamp((luma((k * c) * R) - .5) * contrast + .5, 0., 1.); float r = sqrt(1. - l) * .74; ink = max(ink, smoothstep(.75 / c, -.75 / c, length(g - k) - r)); }
      o = vec4(mix(stops[3], stops[0], ink) + film(grain), 1.); }`],
  // A picture cut in lines like a banknote. The lines swell in the dark and bend over the form.
  engrave: [{ stops: ["#17324A", "#17324A", "#F3EAD6", "#F3EAD6"], cell: 7, angle: -18, bend: 2.2, contrast: 1.3, grain: 0.03 }, `
    uniform float cell, angle, bend, contrast;
    float soft_(vec2 p) { float s = 0.; for (int i = 0; i < 9; i++) s += luma(p + vec2(i % 3 - 1, i / 3 - 1) * cell * scale * 1.4); return s / 9.; }
    float lines(vec2 p, float a, float l, float dark) { float c = cell * scale, v = (turn(a) * p).y / c + bend * l; float w = clamp(dark, 0., .94), aa = fwidth(v) * .75; return smoothstep(w * .5 + aa, w * .5 - aa, abs(fract(v) - .5)); }
    void main() { START; float l = soft_(px), d = 1. - clamp((luma(px) - .5) * contrast + .5, 0., 1.), a = angle * .01745; float ink = d < .05 ? 0. : lines(px, a, l, d * 1.05); if (d > .55) ink = max(ink, lines(px, a + 1.05, -l, (d - .55) * 1.3)); if (d > .8) ink = max(ink, lines(px, a - .8, l, (d - .8) * 2.2));
      o = vec4(mix(stops[3], stops[0], ink) + film(grain), 1.); }`],
  // Fluted glass over a picture. Each flute is a lens with a lit edge.
  glass: [{ cell: 90, angle: 0, power: 0.9, slip: 0.1, shine: 0.22, grain: 0.03 }, `
    uniform float cell, angle, power, slip, shine;
    void main() { START; float c = cell * scale; mat2 R = turn(angle * .01745); vec2 q = R * px; float k = floor(q.x / c), f = fract(q.x / c) - .5; vec2 off = vec2(-f * abs(f) * 4. * power * c, slip * c * (hash(vec2(k, 3.)) - .5) * 2.);
      vec3 col = vec3(photo((q + off * 1.03) * R).r, photo((q + off) * R).g, photo((q + off * .97) * R).b);
      col += shine * (smoothstep(.36, .5, f) * .55 + smoothstep(-.47, -.5, f)) - shine * .7 * smoothstep(-.2, -.46, f) * .5; o = vec4(col + film(grain), 1.); }`],
  // Cloth. stops: thread shadow, thread, thread, thread light. kind 0 chevron, 1 plain weave, 2 twill.
  weave: [{ stops: ["#2B0E31", "#3A1442", "#3A1442", "#5B2466"], cell: 9, kind: 0, depth: 0.8, grain: 0.03 }, `
    uniform float cell, kind, depth;
    void main() { START; float c = cell * scale; vec2 g = px / c; float v;
      if (kind < .5) { float z = abs(fract(g.x / 8.) - .5) * 8.; v = fract(g.y + z * .9); v = sin(v * 6.2832); } else if (kind < 1.5) { vec2 i = floor(g), f = fract(g) - .5; bool h = mod(i.x + i.y, 2.) < .5; float a = h ? f.y : f.x, b = h ? f.x : f.y; v = (1. - 4.4 * a * a) * (1. - 1.6 * b * b) * 2. - 1.; } else v = sin((g.x + g.y) * 3.1416) * .8 + .2 * sin(g.x * 25.);
      v += (hash(floor(px * vec2(.5, 2.) / scale)) - .5) * .5; vec2 m = (px / res - vec2(.32, .2)); vec3 col = mix(stops[1], v > 0. ? stops[3] : stops[0], abs(v) * depth); col *= 1.12 - .5 * dot(m, m); o = vec4(col + film(grain), 1.); }`],
  // A torn sheet with a clear background: lay it over anything. edge: where it tears, as a share of the height (above is clear). stops[3] is the paper, stops[2] the raw core.
  torn: [{ stops: ["#000000", "#000000", "#FFFFFF", "#F2E9DB"], edge: 0.35, rough: 1, slope: 0.06, lift: 0.4, seed: 1, grain: 0.02 }, `
    uniform float edge, rough, slope, lift, seed;
    float rip(float x, float k) { float u = x / scale; return (fbm(vec2(u * .006 + seed * 9., k)) - .5) * 90. + (fbm(vec2(u * .05, seed + k)) - .5) * 26. + (noise(vec2(u * .45, k)) - .5) * 5.; }
    void main() { START; float base = (edge + slope * (px.x / res.x - .5)) * res.y, a = base + rip(px.x, 1.) * rough * scale, b = a + (10. + 26. * noise(vec2(px.x / scale * .018, seed * 3.)) + 6. * noise(vec2(px.x / scale * .3, 4.))) * scale * rough;
      float sheet = smoothstep(-.7, .7, px.y - a), face = smoothstep(-1., 1., px.y - b), fibre = fbm(px / scale * vec2(.35, .8)); vec3 core = stops[2] * (.9 + .16 * fibre), col = mix(core, stops[3] * (.985 + .03 * fbm(px / scale * .4)), face); col -= .16 * (1. - smoothstep(0., 7. * scale, px.y - b)) * face;
      float sh = lift * exp(-max(a - px.y, 0.) / (22. * scale)) * (1. - sheet); o = vec4((col + film(grain)) * sheet, max(sheet, sh)); }`],
  // Grain and soft falloff to lay over finished work with mix-blend-mode: soft-light or overlay.
  dust: [{ amount: 0.35, size: 1.4, live: 0, grain: 0 }, `
    uniform float amount, size, live;
    void main() { START; vec2 p = floor(px / (size * scale)) + floor(t * 12.) * 37. * live; float n = (hash(p) + hash(p + 51.)) * .5; float speck = step(.9992, hash(p * 1.3 + 7.)); o = vec4(vec3(.5 + (n - .5) * amount + speck * .3), 1.); }`],
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
export const names = Object.keys(FX);
export function texture(canvas, name, options = {}) {
  if (!FX[name]) throw new Error(`No texture called ${name}. There are: ${names.join(", ")}`);
  const { src, ...given } = options, set = { at: [0, 0.35, 0.7, 1], ...FX[name][0], ...given }, gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, premultipliedAlpha: true });
  if (!gl) throw new Error("This browser has no WebGL 2");
  const program = gl.createProgram(), scale = options.scale || Math.min(canvas.width, canvas.height) / 1080;
  const add = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ": " + gl.getShaderInfoLog(s)); gl.attachShader(program, s); };
  add(gl.VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`);
  add(gl.FRAGMENT_SHADER, HEAD + FX[name][1].replace("START;", "px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);"));
  gl.linkProgram(program); gl.useProgram(program);
  const at = (k) => gl.getUniformLocation(program, k), tex = src && gl.createTexture();
  return (t = 0, change = {}) => {
    if (gl.isContextLost()) throw new Error(name + ": the graphics card dropped this canvas. Use fewer at once (16 is the usual limit)");
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(at("res"), canvas.width, canvas.height); gl.uniform1f(at("t"), t); gl.uniform1f(at("scale"), scale);
    if (src) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform2f(at("srcSize"), src.naturalWidth || src.width, src.naturalHeight || src.height); }
    for (const [k, v] of Object.entries({ ...set, ...change })) k === "stops" ? gl.uniform3fv(at("stops"), v.flatMap(hex)) : k !== "scale" && (v.length ? gl[`uniform${v.length}f`](at(k), ...v) : gl.uniform1f(at(k), v));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
