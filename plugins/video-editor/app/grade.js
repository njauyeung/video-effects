// Colour grading. A grade is plain JSON; it is baked into a colour table (33 x 33 x 33) and applied on the graphics card.
// { exp, con, temp, tint, sat, vib, sh, mid, hi, fade, lo, loA, mc, mA, hc, hA, match, lut }
export const GRADE = {
  exp: ['Exposure', 0, -2, 2], con: ['Contrast', 0, -1, 1], hi: ['Highlights', 0, -1, 1], mid: ['Midtones', 0, -1, 1], sh: ['Shadows', 0, -1, 1], fade: ['Faded blacks', 0, 0, 1],
  temp: ['Warmth', 0, -1, 1], tint: ['Green to pink', 0, -1, 1], sat: ['Saturation', 0, -1, 1], vib: ['Vibrance', 0, -1, 1]
};
export const TONES = { lo: ['Shadows', 'loA', '#1f6f8b'], mc: ['Midtones', 'mA', '#b08a5a'], hc: ['Highlights', 'hA', '#ffb067'] };
const N = 33, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, fin = v => typeof v === 'number' && Number.isFinite(v);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const LN = 17; // a loaded LUT is kept at this size inside the project
export function cleanGrade(g) {
  if (!g || typeof g !== 'object') return null; const o = {};
  for (const k in GRADE) if (Number.isFinite(+g[k]) && g[k] !== null && +g[k] !== 0) o[k] = cl(+g[k], GRADE[k][2], GRADE[k][3]);
  for (const k in TONES) { const A = TONES[k][1]; if (+g[A] > 0) { o[A] = cl(+g[A]); o[k] = /^#[0-9a-f]{6}$/i.test(g[k]) ? g[k] : TONES[k][2]; } }
  const six = a => Array.isArray(a) && a.length === 6 && a.every(fin); if (g.match && six(g.match.from) && six(g.match.to)) o.match = { from: g.match.from, to: g.match.to, amt: cl(fin(g.match.amt) ? g.match.amt : .8), name: String(g.match.name || 'a picture').slice(0, 80) };
  if (g.lut && typeof g.lut.d === 'string' && /^[A-Za-z0-9+/=]+$/.test(g.lut.d) && atob(g.lut.d).length === LN ** 3 * 3) o.lut = { name: String(g.lut.name || 'LUT').slice(0, 80), d: g.lut.d, amt: cl(fin(g.lut.amt) ? g.lut.amt : 1) };
  return Object.keys(o).length ? o : null;
}
/* ---------- Lab, for matching one picture to another ---------- */
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, F = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, G = t => t ** 3 > .008856 ? t ** 3 : (t - 16 / 116) / 7.787;
function lab(r, g, b) { r = lin(r); g = lin(g); b = lin(b); const x = F((.4124 * r + .3576 * g + .1805 * b) / .95047), y = F(.2126 * r + .7152 * g + .0722 * b), z = F((.0193 * r + .1192 * g + .9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }
function unlab(L, a, b) { const y = (L + 16) / 116, x = G(a / 500 + y) * .95047, z = G(y - b / 200) * 1.08883, Y = G(y); return [3.2406 * x - 1.5372 * Y - .4986 * z, -.9689 * x + 1.8758 * Y + .0415 * z, .0557 * x - .204 * Y + 1.057 * z].map(v => gam(cl(v))); }
// The average colour and spread of a picture: [L, a, b, spread L, spread a, spread b].
export function measure(src, w, h) {
  const k = document.createElement('canvas'); k.width = 96; k.height = Math.max(8, Math.round(96 * h / w)); const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, k.width, k.height); const d = x.getImageData(0, 0, k.width, k.height).data, s = [0, 0, 0], q = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const v = lab(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255); n++; for (let j = 0; j < 3; j++) { s[j] += v[j]; q[j] += v[j] * v[j]; } }
  if (!n) throw Error('That picture is empty'); const m = s.map(v => v / n); return [...m, ...q.map((v, j) => Math.sqrt(Math.max(0, v / n - m[j] ** 2)))].map(v => +v.toFixed(2));
}
/* ---------- LUT files ---------- */
export function readCube(t, name) {
  let n = 0, lo = [0, 0, 0], hi = [1, 1, 1]; const D = []; for (const l of t.split(/\r?\n/)) { const s = l.trim(); if (!s || s[0] === '#') continue; const p = s.split(/\s+/); if (/^LUT_3D_SIZE$/i.test(p[0])) n = +p[1]; else if (/^DOMAIN_MIN$/i.test(p[0])) lo = p.slice(1).map(Number); else if (/^DOMAIN_MAX$/i.test(p[0])) hi = p.slice(1).map(Number); else if (p.length === 3 && p.every(v => Number.isFinite(+v))) D.push(+p[0], +p[1], +p[2]); }
  if (!(n >= 2 && n <= 129) || D.length !== n ** 3 * 3) throw Error('That isn’t a 3D .cube file'); const out = new Uint8Array(LN ** 3 * 3); let i = 0;
  for (let b = 0; b < LN; b++) for (let g = 0; g < LN; g++) for (let r = 0; r < LN; r++) { const v = tri(D, n, ...[r, g, b].map((c, j) => cl((c / (LN - 1) - lo[j]) / (hi[j] - lo[j] || 1)))); for (const c of v) out[i++] = Math.round(cl(c) * 255); }
  let s = ''; for (const c of out) s += String.fromCharCode(c); return { name: String(name).replace(/\.cube$/i, ''), d: btoa(s), amt: 1 };
}
function tri(D, n, r, g, b, k = 1) { const p = [r, g, b].map(v => v * (n - 1)), i = p.map(v => Math.min(n - 2, Math.floor(v))), f = p.map((v, j) => v - i[j]), o = [0, 0, 0]; for (let c = 0; c < 8; c++) { const w = (c & 1 ? f[0] : 1 - f[0]) * (c & 2 ? f[1] : 1 - f[1]) * (c & 4 ? f[2] : 1 - f[2]); if (!w) continue; const q = 3 * (i[0] + (c & 1) + n * (i[1] + (c >> 1 & 1) + n * (i[2] + (c >> 2)))); for (let j = 0; j < 3; j++) o[j] += D[q + j] * w * k; } return o; }
/* ---------- baking ---------- */
function maker(g) {
  const L = g.lut && Uint8Array.from(atob(g.lut.d), c => c.charCodeAt(0)), t = (g.temp || 0) * .32, ti = (g.tint || 0) * .22, gain = [1 + t, 1 - ti - Math.abs(t) * .04, 1 - t].map(v => v * 2 ** (g.exp || 0)), c = g.con || 0, tones = Object.entries(TONES).filter(([, [, A]]) => g[A]).map(([k, [, A]]) => { const v = rgb(g[k]), y = .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; return [k, v.map(x => (x - y) * g[A] * .55)]; }), M = g.match, sp = M && [3, 4, 5].map(j => cl(M.to[j] / Math.max(1, M.from[j]), .4, 2.5));
  return v => {
    if (M) { const p = lab(...v), q = unlab(...p.map((x, j) => (x - M.from[j]) * sp[j] + M.to[j])); v = v.map((x, j) => x + (q[j] - x) * M.amt); }
    v = v.map((x, j) => gam(Math.min(4, lin(x) * gain[j]))).map(x => x > .92 ? .92 + .08 * (1 - Math.exp(-(x - .92) / .08)) : x); // bright parts roll off instead of clipping
    if (c) v = v.map(x => c > 0 ? x + (x * x * (3 - 2 * x) - x) * c * 1.35 : x + (.5 - x) * -c * .6);
    let y = cl(.2126 * v[0] + .7152 * v[1] + .0722 * v[2]); const a = (1 - y) ** 2.2, z = y ** 2.2, m = 4 * y * (1 - y), d = (g.sh || 0) * a * .3 * Math.min(1, y * 6 + .15) + (g.mid || 0) * m * .2 + (g.hi || 0) * z * .3; if (d) v = v.map(x => x + d);
    for (const [k, o] of tones) { const w = k === 'lo' ? a : k === 'hc' ? z : m; v = v.map((x, j) => x + o[j] * w); }
    if (g.sat || g.vib) { y = .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; const s = Math.max(...v) - Math.min(...v), k = (1 + (g.sat || 0)) * (1 + (g.vib || 0) * (1 - cl(s * 1.6))); v = v.map(x => y + (x - y) * k); }
    if (g.fade) v = v.map(x => x * (1 - g.fade * .22) + g.fade * .16);
    v = v.map(x => cl(x)); if (L) { const q = tri(L, LN, ...v, 1 / 255); v = v.map((x, j) => x + (q[j] - x) * g.lut.amt); } return v;
  };
}
const tables = new Map();
// list: [{ g, k }] where k is how strongly that grade shows.
export function table(list) {
  const key = JSON.stringify(list), had = tables.get(key); if (had) return had; const f = list.map(({ g, k }) => [maker(g), k]), out = new Uint8Array(N ** 3 * 4); let i = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { let v = [r / (N - 1), g / (N - 1), b / (N - 1)]; for (const [m, k] of f) { const w = m(v); v = k === 1 ? w : v.map((x, j) => cl(x + (w[j] - x) * k)); } for (const c of v) out[i++] = Math.round(cl(c) * 255); out[i++] = 255; }
  if (tables.size > 40) tables.delete(tables.keys().next().value); const t = { d: out }; tables.set(key, t); return t;
}
let gl, cv, dead = false, now = null;
function boot() {
  cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true }); if (!gl) { dead = true; return; } cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; now = null; });
  const s = (t, c) => { const o = gl.createShader(t); gl.shaderSource(o, c); gl.compileShader(o); return o; }, p = gl.createProgram();
  gl.attachShader(p, s(gl.VERTEX_SHADER, '#version 300 es\nout vec2 u;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);u=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}'));
  gl.attachShader(p, s(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;precision highp sampler3D;in vec2 u;out vec4 o;uniform sampler2D a;uniform sampler3D l;void main(){vec4 c=texture(a,u);o=vec4(texture(l,c.rgb*${(N - 1) / N}+${.5 / N}).rgb,c.a);}`)); gl.linkProgram(p); gl.useProgram(p); gl.uniform1i(gl.getUniformLocation(p, 'a'), 0); gl.uniform1i(gl.getUniformLocation(p, 'l'), 1);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}
// Returns a graded copy of the picture, no larger than it will be shown. The canvas is reused, so draw it straight away.
let small;
export function gradePicture(src, sw, sh, list, most = 1920) {
  if (!list.length || dead) return src; if (!gl) { boot(); if (!gl) return src; } const k = Math.min(1, most / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)), t = table(list); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
  let s = src; if (k < 1) { small ||= document.createElement('canvas'); if (small.width !== w || small.height !== h) { small.width = w; small.height = h; } const x = small.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0, w, h); s = small; }
  gl.activeTexture(gl.TEXTURE1); if (now !== t) { gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.d); now = t; }
  gl.activeTexture(gl.TEXTURE0); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); } catch { return src; } gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return cv;
}
