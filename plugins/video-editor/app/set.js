// Photo sets: one clip that shows many pictures, either cutting between them quickly or floating them as a wall that the camera moves through.
import { drawPicture } from './effects.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d, a, b) => Number.isFinite(+v) && v !== null ? cl(+v, a, b) : d;
export const STYLES = { cuts: 'Fast cuts', wall: 'Floating wall' };
export const SET = { style: 'wall', ids: [], every: .5, n: 16, travel: 1.6, size: .2, seed: 1, mark: false };
export function fixSet(s) {
  s ||= {}; const o = { style: STYLES[s.style] ? s.style : 'wall', ids: (Array.isArray(s.ids) ? s.ids : []).map(String).filter(i => /^[\w-]{1,40}$/.test(i)).slice(0, 400), every: num(s.every, .5, .04, 10), n: Math.round(num(s.n, 16, 1, 40)), travel: num(s.travel, 1.6, 0, 5), size: num(s.size, .2, .05, .8), seed: Math.round(num(s.seed, 1, 1, 9999)), mark: !!s.mark };
  if (s.part === 'a' || s.part === 'b') o.part = s.part; // two walls shown together split the pictures, so neither repeats the other
  if (s.over > 0) o.over = num(s.over, 5, .1, 600);
  // A placed seat is [x, y, width, depth, shape]: where it sits, from the centre, as fractions of the frame, once the camera has stopped.
  if (Array.isArray(s.seats) && s.seats.length) o.seats = s.seats.filter(q => Array.isArray(q) && q.length >= 3 && q.every(Number.isFinite)).slice(0, 40).map(([x, y, w, d = 1, ar = 1.6]) => [cl(x, -4, 4), cl(y, -4, 4), cl(w, .02, 2), cl(d, -5, 6), cl(ar, .3, 4)]);
  return o;
}
const rnd = seed => { let s = seed * 7919 % 2147483647 || 7; for (let i = 0; i < 5; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const SHAPE = [1.6, 1.78, 1.45, 1.78, 1.25, 1.6, .8];
function layoutOf(s) {
  if (s.seats) return s.seats; const r = rnd(s.seed), out = [];
  for (let k = 0; k < s.n; k++) { const a = k * 2.39996 + r() * .5, q = .24 + .24 * Math.sqrt((k * .618) % 1) + r() * .05, d = 1.7 - (1.7 + s.travel * .72) * ((k + r() * .6) / s.n); out.push([Math.cos(a) * q, Math.sin(a) * q * 1.02, s.size * (.8 + r() * .5), d, SHAPE[Math.floor(r() * SHAPE.length)]]); }
  return out;
}
// How far the camera still has to go: quick at first, then nearly still.
const toGo = (s, t, D) => { const u = cl(t / (s.over || D), 0, 1); return s.travel * (Math.pow(1 - u, 2.3) * .94 + .06 * (1 - u)); }, NEAR = .22;
// Who shows what, when. Each seat changes on its own rhythm, and takes the picture that has been out of sight the longest.
const plans = new Map();
function planOf(s, ids, D) {
  const key = JSON.stringify([s, ids, D]); if (plans.has(key)) return plans.get(key); if (plans.size > 40) plans.clear();
  const seats = layoutOf(s), r = rnd(s.seed + 11), ev = seats.flatMap(([, , , d], k) => { const e = s.every * (.72 + r() * .56), L = [[0, k]]; for (let t = e * (.3 + r() * .9); t < D + .1; t += e * (.85 + r() * .3)) { if (d + toGo(s, t, D) < NEAR) { L.push([t, -1 - k]); break; } L.push([t, k]); } return L; }).sort((a, b) => a[0] - b[0]);
  const last = ids.map((_, i) => -1e3 - ((i * 7 + s.seed) % Math.max(1, ids.length))), on = {}, rows = seats.map(() => []); // the starting order is mixed so two walls differ
  for (const [t, k] of ev) { if (k < 0) { last[on[-1 - k]] = t; delete on[-1 - k]; continue; } let b = -1; ids.forEach((_, i) => { if (!Object.values(on).includes(i) && (b < 0 || last[i] < last[b])) b = i; }); if (b < 0) b = Math.floor(r() * ids.length); if (on[k] !== undefined) last[on[k]] = t; on[k] = b; rows[k].push([t, b, r()]); }
  const P = { seats, rows }; plans.set(key, P); return P;
}
// What is on screen at a moment: [{ key, id, since, seed, box }]. box is null for a picture that fills the frame, else [x, y, w, h, depth] in fractions.
export function showing(c, lt, D, R, has) {
  const s = c.set; let ids = s.ids.filter(has); if (s.part && ids.length > 11) ids = ids.filter((_, i) => i % 3 === 2 === (s.part === 'b')); if (!ids.length) return [];
  if (s.style === 'cuts') { const i = Math.floor((lt + 1e-4) / s.every); return [{ key: 'c' + i, id: ids[i % ids.length], since: lt - i * s.every, seed: (i * .618) % 1, box: null }]; }
  const left = toGo(s, lt, D), P = planOf(s, ids, D), out = [];
  P.seats.forEach(([x, y, w, d, ar], k) => { const z = d + left; if (z < NEAR) return; const q = 1 / z, W = w * q, H = W * R / ar; if (Math.abs(x * q) - W / 2 > .75 || Math.abs(y * q) - H / 2 > .75) return; const row = P.rows[k]; let v = 0; while (v + 1 < row.length && row[v + 1][0] <= lt + 1e-4) v++; out.push({ key: k + '.' + v, id: ids[row[v][1]], since: lt - row[v][0], seed: row[v][2], mark: s.mark && k === Math.floor(P.seats.length * .6), box: [x * q, y * q, W, H, z] }); });
  return out.sort((a, b) => b.box[4] - a.box[4]);
}
// get(item) returns the picture to draw, or null.
export function drawSet(ctx, W, H, c, o, L, get, canFilter) {
  if (c.set.style === 'cuts') { const p = L[0] && get(L[0]); if (p) drawPicture(ctx, p, p.videoWidth || p.naturalWidth || p.width, p.videoHeight || p.naturalHeight || p.height, W, H, { ...c, fit: 'fill' }, { ...o, cut: 0, flat: 0 }, null, 's'); return { x: c.x * W, y: c.y * H, w: W, h: H }; }
  ctx.save(); if (o.left || o.right || o.top || o.bottom) { ctx.beginPath(); ctx.rect(W * o.left, H * o.top, Math.max(0, W * (1 - o.left - o.right)), Math.max(0, H * (1 - o.top - o.bottom))); ctx.clip(); }
  ctx.globalAlpha = o.opacity; if (canFilter) { let f = ''; if (o.blur > .05) f += `blur(${(o.blur * Math.min(W, H) / 1080).toFixed(2)}px) `; if (o.bright !== 1) f += `brightness(${o.bright}) `; if (o.contrast !== 1) f += `contrast(${o.contrast}) `; if (o.sat !== 1) f += `saturate(${o.sat}) `; if (f) ctx.filter = f; }
  ctx.translate(W * (.5 + (c.x || 0) + o.x), H * (.5 + (c.y || 0) + o.y)); ctx.rotate(o.rot * Math.PI / 180); ctx.scale(c.zoom * o.scale, c.zoom * o.scale);
  for (const it of L) {
    const p = get(it); if (!p) continue; const [x, y, w, h, z] = it.box, X = (x - w / 2) * W, Y = (y - h / 2) * H, w1 = w * W, h1 = h * H, pw = p.videoWidth || p.naturalWidth || p.width, ph = p.videoHeight || p.naturalHeight || p.height, k = Math.max(w1 / pw, h1 / ph);
    ctx.save(); if (c.round > 0) { ctx.beginPath(); ctx.roundRect(X, Y, w1, h1, c.round * Math.min(w1, h1) / 2); ctx.clip(); }
    try { ctx.drawImage(p, (pw - w1 / k) / 2, (ph - h1 / k) / 2, w1 / k, h1 / k, X, Y, w1, h1); } catch { } if (z > 1) { ctx.filter = 'none'; ctx.fillStyle = `rgba(8,8,10,${cl((z - 1) * .3, 0, .6)})`; ctx.fillRect(X, Y, w1, h1); }
    if (it.mark) { ctx.filter = 'none'; ctx.lineWidth = Math.max(1.5, Math.min(W, H) * .0032); ctx.strokeStyle = '#fff'; ctx.strokeRect(X, Y, w1, h1); } ctx.restore();
  }
  ctx.restore(); return { x: c.x * W, y: c.y * H, w: W, h: H };
}
