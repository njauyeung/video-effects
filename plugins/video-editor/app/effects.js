// Effects engine. No dependency on the editor, so it can move to another app as it is.
// An effect is plain JSON, and several can sit on one clip:
// { name, cat, on: 'clip'|'text'|'both', note, source,
//   base: { sat: 1.2 },                     values that hold for the whole clip
//   grade: { exp, temp, lo, loA, ... },     a colour grade (see grade.js)
//   ink: '#ffffff',                         the colour used by flat and nextflat
//   keys: [ { p, at, pts: [[time, value, movement], ...] },   keyframes
//           { p, wave, freq } ] }           a repeating wobble
// at says what the times mean: 'in' = seconds from the start of the clip, 'out' = seconds before its end (negative, 0 is the end),
// 'all' = a share of the clip (0 to 1), 'clip' = exact seconds from the start. { p, at, from, to, dur, ease } is accepted as a short form.
import { cleanGrade, gradePicture } from './grade.js';
export const PROPS = {
  x: ['Position across', 0, -1.5, 1.5], y: ['Position down', 0, -1.5, 1.5], scale: ['Size', 1, 0, 4], rot: ['Rotation', 0, -360, 360],
  opacity: ['Opacity', 1, 0, 1], blur: ['Blur', 0, 0, 60], zoomblur: ['Zoom blur', 0, 0, 1], bright: ['Brightness', 1, 0, 3], contrast: ['Contrast', 1, 0, 3],
  sat: ['Saturation', 1, 0, 3], hue: ['Hue shift', 0, -180, 180], sepia: ['Sepia', 0, 0, 1], grade: ['Colour grade strength', 1, 0, 1], flash: ['White flash', 0, 0, 1],
  vignette: ['Dark edges', 0, 0, 1], grain: ['Film grain', 0, 0, 1], bars: ['Cinema bars', 0, 0, 0.3], split: ['Colour split', 0, 0, 0.05], slices: ['Glitch slices', 0, 0, 1],
  chars: ['Text typed on', 1, 0, 1], left: ['Hide from the left', 0, 0, 1], right: ['Hide from the right', 0, 0, 1], top: ['Hide from the top', 0, 0, 1], bottom: ['Hide from the bottom', 0, 0, 1],
  cut: ['Remove background', 0, 0, 1], flat: ['Flat colour', 0, 0, 1],
  tunnel: ['Infinite zoom', 0, 0, 1], hole: ['Opening size', .34, .08, .9], holex: ['Opening across', 0, -.45, .45], holey: ['Opening down', 0, -.45, .45],
  next: ['Next clip: show', 0, 0, 1], nextcut: ['Next clip: cut out', 0, 0, 1], nextgrow: ['Next clip: grow from cut-out', 0, 0, 1], nextflat: ['Next clip: flat colour', 0, 0, 1], nextscale: ['Next clip: size', 1, 0, 4], nextx: ['Next clip: across', 0, -1.5, 1.5], nexty: ['Next clip: down', 0, -1.5, 1.5]
};
export const EASES = {
  linear: ['Even', x => x], in: ['Start slow', x => x * x * x], out: ['End slow', x => 1 - (1 - x) ** 3],
  inout: ['Slow both ends', x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2],
  hold: ['Jump', x => x < 1 ? 0 : 1],
  back: ['Overshoot', x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2],
  bounce: ['Bounce', x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; }]
};
const MUL = new Set(['scale', 'opacity', 'bright', 'contrast', 'sat', 'chars', 'grade', 'nextscale']);
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => Number.isFinite(+v) ? +v : d;

// Makes a definition from any source safe to run: known properties and finite numbers only.
export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const s = (v, n) => String(v ?? '').slice(0, n), lim = (p, v) => cl(num(v, PROPS[p][1]), PROPS[p][2], PROPS[p][3]);
  const base = {};
  for (const p in d.base || {}) if (Object.hasOwn(PROPS, p)) base[p] = lim(p, d.base[p]);
  const ease = e => Object.hasOwn(EASES, e) ? e : 'out', tm = (at, t) => +(at === 'out' ? cl(num(t, 0), -600, 0) : cl(num(t, 0), 0, at === 'all' ? 1 : 3600)).toFixed(4);
  const keys = (Array.isArray(d.keys) ? d.keys : []).filter(k => k && Object.hasOwn(PROPS, k.p)).slice(0, 40).map(k => {
    if ('wave' in k) return { p: k.p, wave: num(k.wave, 0), freq: cl(num(k.freq, 4), .05, 30) };
    const at = ['in', 'out', 'all', 'clip'].includes(k.at) ? k.at : 'in', D = cl(num(k.dur, .5), .05, 20), e = ease(k.ease);
    const pts = Array.isArray(k.pts) ? k.pts.slice(0, 200).map(q => Array.isArray(q) ? q : [q?.t, q?.v, q?.ease]) : at === 'out' ? [[-D, k.from, e], [0, k.to, e]] : [[0, k.from, e], [at === 'all' ? 1 : D, k.to, e]];
    return { p: k.p, at, pts: pts.map(([t, v, m]) => [tm(at, t), lim(k.p, v), ease(m)]).sort((a, b) => a[0] - b[0]) };
  }).filter(k => k.pts?.length !== 0);
  const g = cleanGrade(d.grade);
  return { name: s(d.name, 60) || 'Untitled effect', cat: CATS.includes(d.cat) ? d.cat : 'Motion', on: ['clip', 'text', 'both'].includes(d.on) ? d.on : 'clip', note: s(d.note, 400), source: s(d.source, 300), base, keys, ...(g ? { grade: g } : {}), ...(/^#[0-9a-f]{6}$/i.test(d.ink) ? { ink: d.ink } : {}) };
}
export const CATS = ['Motion', 'In and out', 'Transition', 'Look', 'Colour', 'Text'];

// Where a key's times fall inside a clip of D seconds. Short clips squeeze start and end moves into their half.
export function times(k, D) { if (k.at === 'all') return k.pts.map(q => q[0] * D); if (k.at === 'clip') return k.pts.map(q => q[0]); const S = k.at === 'out' ? -k.pts[0][0] : k.pts.at(-1)[0], f = S > D / 2 ? D / 2 / S : 1; return k.pts.map(q => k.at === 'out' ? D + q[0] * f : q[0] * f); }
export function keyTime(k, D, t) { if (k.at === 'all') return cl(t / D, 0, 1); if (k.at === 'clip') return Math.max(0, t); const S = k.at === 'out' ? -k.pts[0][0] : k.pts.at(-1)[0], f = S > D / 2 ? D / 2 / S : 1; return k.at === 'out' ? Math.min(0, (t - D) / f) : Math.max(0, t / f); }
export function valueAt(k, t, D) { const Z = times(k, D), P = k.pts, n = P.length; if (t <= Z[0]) return P[0][1]; for (let i = 1; i < n; i++) if (t < Z[i]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * EASES[P[i][2]][1]((t - Z[i - 1]) / (Z[i] - Z[i - 1] || 1)); return P[n - 1][1]; }
export function evaluate(list, t, D) {
  const o = { ink: '#ffffff', grades: [] };
  for (const p in PROPS) o[p] = PROPS[p][1];
  const put = (p, v, amt) => { const id = PROPS[p][1]; v = id + (v - id) * amt; if (MUL.has(p)) o[p] *= Math.max(0, v); else o[p] += v - id; };
  for (const { def, amt = 1 } of list) {
    for (const p in def.base) put(p, def.base[p], amt); let gs = def.base?.grade ?? 1;
    for (const k of def.keys) { const v = 'wave' in k ? PROPS[k.p][1] + k.wave * Math.sin(t * k.freq * 6.2832 + k.p.length * 1.7) : valueAt(k, t, D); if (k.p === 'grade') gs *= cl(v, 0, 1); put(k.p, v, amt); }
    if (def.grade && gs * amt > .004) o.grades.push({ g: def.grade, k: +Math.min(1, gs * amt).toFixed(3) }); if (def.ink) o.ink = def.ink;
  }
  for (const p of ['opacity', 'chars', 'left', 'right', 'top', 'bottom', 'cut', 'flat', 'tunnel', 'next', 'nextcut', 'nextgrow', 'nextflat']) o[p] = cl(o[p], 0, 1); o.hole = cl(o.hole, .05, .95);
  return o;
}
// Which properties of a list of effects need the clip that comes next.
export const wantsNext = L => L.some(({ def: d }) => ['next', 'tunnel'].some(p => d.base[p] || d.keys.some(k => k.p === p))), wantsCut = L => L.some(({ def: d }) => d.base.cut || d.keys.some(k => k.p === 'cut')), wantsNextCut = L => L.some(({ def: d }) => ['nextcut', 'nextgrow'].some(p => d.base[p] || d.keys.some(k => k.p === p)));

let noise, tmp;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const hasFilter = 'filter' in CanvasRenderingContext2D.prototype;

const pool = {}; const sheet = (n, w, h) => { const c = pool[n] ||= mk(1, 1); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); return x; };
// Keeps the subject of a picture and paints it a flat colour if asked. mask: a small picture whose alpha is the subject.
function subject(n, src, sw, sh, mask, cut, flat, ink) {
  const k = Math.min(1, 1280 / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k), x = sheet(n, w, h); x.drawImage(src, 0, 0, w, h);
  if (cut > 0 && mask) { x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(mask, 0, 0, w, h); if (cut < 1) { x.globalCompositeOperation = 'destination-over'; x.globalAlpha = 1 - cut; x.drawImage(src, 0, 0, w, h); x.globalAlpha = 1; } }
  if (flat > 0) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = flat; x.fillStyle = ink; x.fillRect(0, 0, w, h); } return x.canvas;
}
export const hide = (ctx, W, H, o) => { if (o.left || o.right || o.top || o.bottom) { ctx.beginPath(); ctx.rect(W * o.left, H * o.top, Math.max(0, W * (1 - o.left - o.right)), Math.max(0, H * (1 - o.top - o.bottom))); ctx.clip(); } };
// Draws one picture into the frame. c: fit, zoom, x, y. o: result of evaluate(). mask: the subject, when the background is being removed.
export function drawPicture(ctx, src, sw, sh, W, H, c, o, mask, tag = 'a') {
  if (!sw || !sh || o.cut > .5 && !mask) return; const crop = c.ar > 0 ? [Math.min(1, sh * c.ar / sw), Math.min(1, sw / c.ar / sh)] : null; const SW = sw, SH = sh;
  if (o.grades?.length) { const g = gradePicture(src, sw, sh, o.grades, Math.max(W, H) * 1.25); if (g !== src) src = g; }
  if (o.cut > 0 || o.flat > 0) { src = subject(tag, src, SW, SH, mask, o.cut, o.flat, o.ink); }
  if (crop) { sw *= crop[0]; sh *= crop[1]; }
  const k = (c.fit === 'fit' ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh)) * (c.zoom || 1) * o.scale;
  ctx.save(); hide(ctx, W, H, o);
  ctx.globalAlpha = o.opacity;
  if (hasFilter) {
    let f = '';
    if (o.blur > .05) f += `blur(${(o.blur * Math.min(W, H) / 1080).toFixed(2)}px) `;
    if (o.bright !== 1) f += `brightness(${o.bright}) `; if (o.contrast !== 1) f += `contrast(${o.contrast}) `;
    if (o.sat !== 1) f += `saturate(${o.sat}) `; if (o.hue) f += `hue-rotate(${o.hue}deg) `; if (o.sepia > 0) f += `sepia(${cl(o.sepia, 0, 1)}) `;
    if (f) ctx.filter = f;
  }
  ctx.translate(W / 2 + ((c.x || 0) + o.x) * W, H / 2 + ((c.y || 0) + o.y) * H);
  ctx.rotate(o.rot * Math.PI / 180);
  if (c.round > 0) { ctx.beginPath(); ctx.roundRect(-sw * k / 2, -sh * k / 2, sw * k, sh * k, c.round * Math.min(sw, sh) * k / 2); ctx.clip(); }
  try { if (crop) { const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height; ctx.drawImage(src, w * (1 - crop[0]) / 2, h * (1 - crop[1]) / 2, w * crop[0], h * crop[1], -sw * k / 2, -sh * k / 2, sw * k, sh * k); } else ctx.drawImage(src, -sw * k / 2, -sh * k / 2, sw * k, sh * k); } catch { }
  ctx.restore();
}
/* ---------- transitions that show the next clip early ---------- */
// How far each point is from the subject, with some noise, so the next clip can grow out of it.
const far = new WeakMap(); function spread(mask) {
  if (far.has(mask)) return far.get(mask); const n = 160, k = mk(n, n), x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(mask, 0, 0, n, n); const a = x.getImageData(0, 0, n, n).data, d = new Float32Array(n * n); for (let i = 0; i < d.length; i++) d[i] = a[i * 4 + 3] > 110 ? 0 : 1e4;
  for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const p = y * n + i; if (i) d[p] = Math.min(d[p], d[p - 1] + 1); if (y) d[p] = Math.min(d[p], d[p - n] + 1, i ? d[p - n - 1] + 1.41 : 1e4, i < n - 1 ? d[p - n + 1] + 1.41 : 1e4); }
  for (let y = n - 1; y >= 0; y--) for (let i = n - 1; i >= 0; i--) { const p = y * n + i; if (i < n - 1) d[p] = Math.min(d[p], d[p + 1] + 1); if (y < n - 1) d[p] = Math.min(d[p], d[p + n] + 1, i ? d[p + n - 1] + 1.41 : 1e4, i < n - 1 ? d[p + n + 1] + 1.41 : 1e4); }
  let m = 1; for (const v of d) if (v < 9e3 && v > m) m = v; let s = 11; const rnd = Float32Array.from({ length: 41 * 41 }, () => (s = s * 16807 % 2147483647) / 2147483647), no = (u, v) => { const a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, q = (i, j) => rnd[(b + j) % 41 * 41 + (a + i) % 41]; return (q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - g) + (q(0, 1) * (1 - f) + q(1, 1) * f) * g; };
  for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const p = y * n + i; d[p] = d[p] ? Math.min(1, d[p] / m) * .72 + (no(i / 9, y / 9) * .6 + no(i / 2.5, y / 2.5) * .4) * .28 : 0; } const r = { d, k, x, i: x.createImageData(n, n), n, mask }; far.set(mask, r); return r;
}
function grown(mask, g) { const r = spread(mask), D = r.i.data, q = g * 1.12; for (let i = 0; i < r.d.length; i++) D[i * 4 + 3] = 255 * cl((q - r.d[i]) / .1, 0, 1); r.x.putImageData(r.i, 0, 0); const x = sheet('grow', 640, 640); x.imageSmoothingQuality = 'high'; x.drawImage(mask, 0, 0, 640, 640); x.drawImage(r.k, 0, 0, 640, 640); return x.canvas; }
// N: the next clip's first picture, { src, w, h, c, o, mask }. Draws it over, or through, the frame that is already there.
export function drawNext(ctx, W, H, o, N, t) {
  const pic = (x, over = {}, mask) => { drawPicture(x, N.src, N.w, N.h, W, H, N.c, { ...N.o, ...over }, mask ?? N.mask, 'n'); };
  if (o.tunnel > 0) {
    // Copies of the frozen frame, each sitting in the opening of the one in front, with the next clip at the far end.
    const L = 5, h = o.hole, p = o.tunnel * L, Cx = W * ((.5 + o.holex) - .5 * h) / (1 - h), Cy = H * ((.5 + o.holey) - .5 * h) / (1 - h), a = sheet('ring', W, H); a.drawImage(ctx.canvas, 0, 0); const q = cl(1 - p / .6, 0, 1); if (q) sheet('whole', W, H).drawImage(ctx.canvas, 0, 0); a.globalCompositeOperation = 'destination-out'; a.beginPath(); a.roundRect(W * (.5 + o.holex - h / 2), H * (.5 + o.holey - h / 2), W * h, H * h, Math.min(W, H) * h * .06); a.fill();
    const b = sheet('far', W, H); b.fillStyle = '#000'; b.fillRect(0, 0, W, H); pic(b); ctx.save(); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); const put = (c, k) => { const s = h ** (k - p); ctx.setTransform(s, 0, 0, s, Cx * (1 - s), Cy * (1 - s)); ctx.drawImage(c, 0, 0); };
    put(b.canvas, L); for (let k = L - 1; k >= Math.max(0, Math.floor(p) - 1); k--) { ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = Math.min(W, H) * .05 * Math.min(1, h ** (k - p)); put(a.canvas, k); } if (q) { ctx.shadowColor = 'transparent'; ctx.globalAlpha = q; put(pool.whole, 0); } ctx.restore(); if (o.next <= 0) return;
  }
  if (o.next <= 0) return; const S = { opacity: N.o.opacity * o.next, scale: N.o.scale * o.nextscale, x: N.o.x + o.nextx, y: N.o.y + o.nexty };
  if (o.nextgrow > 0) { if (N.mask) pic(ctx, { ...S, cut: 1, flat: o.nextflat, ink: o.ink }, grown(N.mask, o.nextgrow)); } else pic(ctx, { ...S, cut: Math.max(N.o.cut, o.nextcut), flat: o.nextflat, ink: o.ink });
}
// Whole-frame layers: zoom blur, glitch slices, colour split, dark edges, grain, bars, flash.
export function drawFrameLayers(ctx, W, H, o, t) {
  if (o.zoomblur > .004) { const x = sheet('zb', W, H); x.drawImage(ctx.canvas, 0, 0); ctx.save(); for (let i = 1; i <= 10; i++) { const s = 1 + o.zoomblur * .35 * i / 10; ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(x.canvas, W * (1 - s) / 2, H * (1 - s) / 2, W * s, H * s); } ctx.restore(); }
  if (o.slices > .004) { const x = sheet('sl', W, H); x.drawImage(ctx.canvas, 0, 0); let s = 1 + Math.floor(t * 16) * 7919 % 2147483646; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) r(); for (let y = 0; y < H;) { const h = Math.max(4, H * (.015 + r() * .11)), d = r() < .35 + o.slices * .4 ? (r() - .5) * o.slices * W * .3 : 0; if (d) { ctx.drawImage(x.canvas, 0, y, W, h, d, y, W, h); ctx.drawImage(x.canvas, 0, y, W, h, d - Math.sign(d) * W, y, W, h); } y += h; } }
  if (o.split > .0005) {
    if (!tmp || tmp[0].width !== W || tmp[0].height !== H) tmp = [mk(W, H), mk(W, H)];
    const [a, b] = tmp, A = a.getContext('2d'), B = b.getContext('2d');
    A.globalCompositeOperation = 'copy'; A.drawImage(ctx.canvas, 0, 0);
    ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
    [['#f00', -1], ['#0f0', 0], ['#00f', 1]].forEach(([col, d]) => {
      B.globalCompositeOperation = 'copy'; B.drawImage(a, d * o.split * W, 0);
      B.globalCompositeOperation = 'multiply'; B.fillStyle = col; B.fillRect(0, 0, W, H);
      ctx.drawImage(b, 0, 0);
    });
    ctx.restore();
  }
  if (o.vignette > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${cl(o.vignette, 0, 1)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (o.grain > 0) {
    if (!noise) { noise = mk(256, 256); const n = noise.getContext('2d'), d = n.createImageData(256, 256); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = s * 16807 % 2147483647; d.data[i] = d.data[i + 1] = d.data[i + 2] = s & 255; d.data[i + 3] = 255; } n.putImageData(d, 0, 0); }
    const f = Math.floor(t * 18);
    ctx.save(); ctx.globalAlpha = cl(o.grain, 0, 1) * .5; ctx.globalCompositeOperation = 'overlay';
    ctx.translate(-(f * 97 % 256), -(f * 61 % 256)); ctx.fillStyle = ctx.createPattern(noise, 'repeat'); ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
  }
  if (o.bars > 0) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H * o.bars); ctx.fillRect(0, H * (1 - o.bars), W, H * o.bars); }
  if (o.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${cl(o.flash, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
}
export const FONTS = { 'Satoshi': 800, 'Instrument Sans': 700, 'Anton': 400, 'Playfair Display': 700, 'Space Mono': 700, 'Caveat': 700 };
// Draws text and returns its box in pixels, for picking it on the preview.
export function drawText(ctx, W, H, c, o) {
  const S = Math.min(W, H), px = S * (c.size || .09), font = FONTS[c.font] ? c.font : 'Satoshi';
  ctx.save(); hide(ctx, W, H, o);
  ctx.font = `${FONTS[font]} ${px}px "${font}", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const max = W * .88, lines = [];
  for (const para of String(c.text || '').split('\n')) {
    let l = '';
    for (const w of para.split(' ')) { const n = l ? l + ' ' + w : w; if (l && ctx.measureText(n).width > max) { lines.push(l); l = w; } else l = n; }
    lines.push(l);
  }
  const lh = px * (c.lead || 1.16), al = c.align === 'left' ? () => 0 : i => -ws[i] / 2, ws = lines.map(l => ctx.measureText(l).width), w = Math.max(...ws, px), h = lh * lines.length;
  const cx = W * (.5 + (c.x || 0)), cy = H * (.5 + (c.y || 0));
  ctx.translate(cx + o.x * W, cy + o.y * H); ctx.rotate(o.rot * Math.PI / 180); ctx.scale(o.scale, o.scale); ctx.globalAlpha = o.opacity;
  if (hasFilter && o.blur > .05) ctx.filter = `blur(${o.blur * S / 1080}px)`;
  let left = Math.round(lines.join('').length * o.chars), seen = 0;
  lines.forEach((l, i) => {
    const y = -h / 2 + lh * (i + .5), part = l.slice(0, left); left -= part.length; if (!part) return;
    if (c.style === 'box') { const pw = ctx.measureText(part).width; ctx.fillStyle = c.bg || '#15110f'; ctx.beginPath(); ctx.roundRect(al(i) - px * .28, y - lh / 2, pw + px * .56, lh + 1, px * .14); ctx.fill(); }
    ctx.textAlign = 'left';
    if (c.style === 'outline') { ctx.lineJoin = 'round'; ctx.lineWidth = px * .16; ctx.strokeStyle = c.bg || '#15110f'; ctx.strokeText(part, al(i), y); }
    if (c.style === 'shadow') { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = px * .22; ctx.shadowOffsetY = px * .05; }
    ctx.fillStyle = c.color || '#fff'; ctx.fillText(part, al(i), y); ctx.shadowColor = 'transparent';
    // Captions: the word being said, in its own colour.
    if (c.hi >= 0) { const W0 = l.split(' '), k = c.hi - seen; if (k >= 0 && k < W0.length) { ctx.fillStyle = c.hic || '#ffd60a'; ctx.fillText(W0[k], al(i) + ctx.measureText(W0.slice(0, k).join(' ') + (k ? ' ' : '')).width, y); } seen += W0.length; }
  });
  ctx.restore();
  return { x: (c.align === 'left' ? cx : cx - w / 2) - px * .2, y: cy - h / 2, w: w + px * .4, h };
}

// Drawn sample scenes, so the editor and effect previews have moving footage before any import.
export function drawScene(ctx, n, t, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H), P = [['#37245c', '#f2785c', '#ffd08a'], ['#0b4a6b', '#3fa7b8', '#f8e3b0'], ['#170f33', '#5b2a78', '#e0568a']][n % 3];
  P.forEach((c, i) => g.addColorStop(i / 2 * .75, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const S = Math.min(W, H), hill = (y, a, f, s, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H); for (let i = 0; i <= 40; i++) { const x = i / 40; ctx.lineTo(x * W, H * y + Math.sin(x * f + s) * a * S + Math.sin(x * f * 2.3 + s * 1.7) * a * S * .35); } ctx.lineTo(W, H); ctx.fill(); };
  ctx.fillStyle = n % 3 === 2 ? '#fbe6ef' : '#fff1cf'; ctx.beginPath(); ctx.arc(W * (.68 - t * .012), H * (.34 + (n % 3 === 0 ? t * .012 : 0)), S * .13, 0, 7); ctx.fill();
  if (n % 3 === 0) { hill(.62, .05, 5, t * .1, '#b4486a'); hill(.7, .06, 4, 2 + t * .18, '#7a2f63'); hill(.82, .07, 3.4, 4 + t * .3, '#3d1c4a'); }
  else if (n % 3 === 1) {
    ctx.fillStyle = '#12657f'; ctx.fillRect(0, H * .58, W, H); hill(.66, .012, 14, t * 1.4, '#0e5370'); hill(.76, .016, 11, 2 + t * 1.8, '#0a3f5a'); hill(.88, .02, 8, 1 + t * 2.2, '#072d44');
    ctx.save(); ctx.translate(W * (.2 + t * .035), H * .625 + Math.sin(t * 1.6) * S * .008); ctx.rotate(Math.sin(t * 1.3) * .05);
    ctx.fillStyle = '#fff7e6'; ctx.beginPath(); ctx.moveTo(0, -S * .3); ctx.quadraticCurveTo(S * .17, -S * .12, S * .15, -S * .03); ctx.lineTo(0, -S * .03); ctx.fill();
    ctx.fillStyle = '#e8553f'; ctx.beginPath(); ctx.moveTo(-S * .015, -S * .25); ctx.lineTo(-S * .1, -S * .03); ctx.lineTo(-S * .015, -S * .03); ctx.fill();
    ctx.fillStyle = '#2a1a2b'; ctx.beginPath(); ctx.moveTo(-S * .15, -S * .015); ctx.lineTo(S * .19, -S * .015); ctx.lineTo(S * .13, S * .045); ctx.lineTo(-S * .1, S * .045); ctx.fill(); ctx.restore();
  } else {
    for (let l = 0; l < 2; l++) { let s = 11 + l * 7; for (let i = -1; i < 12; i++) { s = s * 16807 % 2147483647; const bw = W / 8, x = i * bw - (t * W * (.012 + l * .02)) % bw, h = H * (.2 + (s % 100) / 420) * (l ? .8 : 1.15); ctx.fillStyle = l ? '#160d2b' : '#3a1c58'; ctx.fillRect(x, H - h, bw * .92, h); ctx.fillStyle = l ? '#ffc7a0' : '#a34a86'; for (let r = 0; r < 9; r++) for (let q = 0; q < 3; q++) if ((s >> (r + q * 3)) & 1) ctx.fillRect(x + bw * (.16 + q * .25), H - h + S * .03 + r * S * .055, bw * .11, S * .022); } }
  }
}

export const SHAPES = { rect: 'Block', circle: 'Circle', line: 'Line', arrow: 'Arrow', frame: 'Frame', progress: 'Progress bar', timer: 'Countdown' };
// Draws a shape. p is how far through its clip we are (0 to 1), left is seconds remaining.
export function drawShape(ctx, W, H, c, o, p, left) {
  const S = Math.min(W, H), wide = c.shape === 'progress', z = c.zoom || 1, w = (wide ? W * .86 : S * (c.w ?? .4)) * z, h = S * (c.h ?? .2) * z, cx = W * (.5 + (c.x || 0)), cy = H * (.5 + (c.y || 0)), col = c.color || '#2f5cff';
  ctx.save(); hide(ctx, W, H, o); ctx.translate(cx + o.x * W, cy + o.y * H); ctx.rotate(o.rot * Math.PI / 180); ctx.scale(o.scale, o.scale); ctx.globalAlpha = o.opacity; if (hasFilter && o.blur > .05) ctx.filter = `blur(${o.blur * S / 1080}px)`;
  ctx.fillStyle = ctx.strokeStyle = col; ctx.lineCap = ctx.lineJoin = 'round'; const t = Math.max(2, S * .012 * z), box = (x, y, a, b, r) => { ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, a), b, r); };
  if (c.shape === 'circle') { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); ctx.fill(); }
  else if (c.shape === 'line') { box(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); }
  else if (c.shape === 'arrow') { ctx.lineWidth = t * 1.6; ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.moveTo(w / 2 - h / 2, -h / 2); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 - h / 2, h / 2); ctx.stroke(); }
  else if (c.shape === 'frame') { ctx.lineWidth = t; box(-w / 2, -h / 2, w, h, (c.round || 0) * Math.min(w, h) / 2); ctx.stroke(); }
  else if (wide) { ctx.save(); ctx.globalAlpha *= .3; ctx.fillStyle = '#fff'; box(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.restore(); box(-w / 2, -h / 2, w, h, h / 2); ctx.clip(); ctx.fillRect(-w / 2, -h / 2, w * p, h); }
  else if (c.shape === 'timer') { ctx.lineWidth = t * 1.2; const r = h / 2; ctx.save(); ctx.globalAlpha *= .3; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * (1 - p)); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `800 ${h * .46}px Satoshi, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Math.max(1, Math.ceil(left - 1e-6)), 0, h * .02); }
  else { box(-w / 2, -h / 2, w, h, (c.round || 0) * Math.min(w, h) / 2); ctx.fill(); }
  ctx.restore(); return { x: cx - w / 2, y: cy - Math.max(h, 14) / 2, w, h: Math.max(h, 14) };
}
