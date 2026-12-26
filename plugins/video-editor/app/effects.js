// Effects engine. No dependency on the editor, so it can move to another app as it is.
// An effect is plain JSON:
// { name, cat, on: 'clip'|'text'|'both', note, source,
//   base: { sat: 1.2 },                     constant values for the whole clip
//   keys: [ { p, at: 'in'|'out'|'all', from, to, dur, ease },   an animated value
//           { p, wave, freq } ] }           a repeating wobble
export const PROPS = {
  scale: ['Zoom', 1, 0, 4], x: ['Move sideways', 0, -1.5, 1.5], y: ['Move up or down', 0, -1.5, 1.5], rot: ['Rotate', 0, -360, 360],
  opacity: ['Opacity', 1, 0, 1], blur: ['Blur', 0, 0, 60], bright: ['Brightness', 1, 0, 3], contrast: ['Contrast', 1, 0, 3],
  sat: ['Saturation', 1, 0, 3], hue: ['Hue shift', 0, -180, 180], sepia: ['Sepia', 0, 0, 1], flash: ['White flash', 0, 0, 1],
  vignette: ['Dark edges', 0, 0, 1], grain: ['Film grain', 0, 0, 1], bars: ['Cinema bars', 0, 0, 0.3], split: ['Colour split', 0, 0, 0.05],
  chars: ['Text typed on', 1, 0, 1]
};
export const EASES = {
  linear: ['Even', x => x], in: ['Start slow', x => x * x * x], out: ['End slow', x => 1 - (1 - x) ** 3],
  inout: ['Slow both ends', x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2],
  back: ['Overshoot', x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2],
  bounce: ['Bounce', x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; }]
};
const MUL = new Set(['scale', 'opacity', 'bright', 'contrast', 'sat', 'chars']);
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => Number.isFinite(+v) ? +v : d;

// Makes a definition from any source safe to run: known properties and finite numbers only.
export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const s = (v, n) => String(v ?? '').slice(0, n), lim = (p, v) => cl(num(v, PROPS[p][1]), PROPS[p][2], PROPS[p][3]);
  const base = {};
  for (const p in d.base || {}) if (Object.hasOwn(PROPS, p)) base[p] = lim(p, d.base[p]);
  const keys = (Array.isArray(d.keys) ? d.keys : []).filter(k => k && Object.hasOwn(PROPS, k.p)).slice(0, 24).map(k => 'wave' in k
    ? { p: k.p, wave: num(k.wave, 0), freq: cl(num(k.freq, 4), .05, 30) }
    : { p: k.p, at: ['in', 'out', 'all'].includes(k.at) ? k.at : 'in', from: lim(k.p, k.from), to: lim(k.p, k.to), dur: cl(num(k.dur, .5), .05, 20), ease: Object.hasOwn(EASES, k.ease) ? k.ease : 'out' });
  return { name: s(d.name, 60) || 'Untitled effect', cat: CATS.includes(d.cat) ? d.cat : 'Motion', on: ['clip', 'text', 'both'].includes(d.on) ? d.on : 'clip', note: s(d.note, 400), source: s(d.source, 300), base, keys };
}
export const CATS = ['Motion', 'In and out', 'Look', 'Text'];

export function evaluate(list, t, D) {
  const o = {};
  for (const p in PROPS) o[p] = PROPS[p][1];
  const put = (p, v, amt) => { const id = PROPS[p][1]; v = id + (v - id) * amt; if (MUL.has(p)) o[p] *= Math.max(0, v); else o[p] += v; };
  for (const { def, amt = 1 } of list) {
    for (const p in def.base) put(p, def.base[p], amt);
    for (const k of def.keys) {
      if ('wave' in k) { put(k.p, PROPS[k.p][1] + k.wave * Math.sin(t * k.freq * 6.2832 + k.p.length * 1.7), amt); continue; }
      const dur = k.at === 'all' ? D : Math.min(k.dur, D / 2), x = k.at === 'out' ? (t - (D - dur)) / dur : t / dur;
      put(k.p, k.from + (k.to - k.from) * EASES[k.ease][1](cl(x, 0, 1)), amt);
    }
  }
  o.opacity = cl(o.opacity, 0, 1); o.chars = cl(o.chars, 0, 1);
  return o;
}

let noise, tmp;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const hasFilter = 'filter' in CanvasRenderingContext2D.prototype;

// Draws one picture into the frame. c: fit, zoom, x, y. o: result of evaluate().
export function drawPicture(ctx, src, sw, sh, W, H, c, o) {
  if (!sw || !sh) return;
  const k = (c.fit === 'fit' ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh)) * (c.zoom || 1) * o.scale;
  ctx.save();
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
  try { ctx.drawImage(src, -sw * k / 2, -sh * k / 2, sw * k, sh * k); } catch { }
  ctx.restore();
}
// Whole-frame layers: colour split, dark edges, grain, bars, flash.
export function drawFrameLayers(ctx, W, H, o, t) {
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
  ctx.save();
  ctx.font = `${FONTS[font]} ${px}px "${font}", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const max = W * .88, lines = [];
  for (const para of String(c.text || '').split('\n')) {
    let l = '';
    for (const w of para.split(' ')) { const n = l ? l + ' ' + w : w; if (l && ctx.measureText(n).width > max) { lines.push(l); l = w; } else l = n; }
    lines.push(l);
  }
  const lh = px * 1.16, ws = lines.map(l => ctx.measureText(l).width), w = Math.max(...ws, px), h = lh * lines.length;
  const cx = W * (.5 + (c.x || 0)), cy = H * (.5 + (c.y || 0));
  ctx.translate(cx + o.x * W, cy + o.y * H); ctx.rotate(o.rot * Math.PI / 180); ctx.scale(o.scale, o.scale); ctx.globalAlpha = o.opacity;
  if (hasFilter && o.blur > .05) ctx.filter = `blur(${o.blur * S / 1080}px)`;
  let left = Math.round(lines.join('').length * o.chars), seen = 0;
  lines.forEach((l, i) => {
    const y = -h / 2 + lh * (i + .5), part = l.slice(0, left); left -= part.length; if (!part) return;
    if (c.style === 'box') { const pw = ctx.measureText(part).width; ctx.fillStyle = c.bg || '#15110f'; ctx.beginPath(); ctx.roundRect(-ws[i] / 2 - px * .28, y - lh / 2, pw + px * .56, lh + 1, px * .14); ctx.fill(); }
    ctx.textAlign = 'left';
    if (c.style === 'outline') { ctx.lineJoin = 'round'; ctx.lineWidth = px * .16; ctx.strokeStyle = c.bg || '#15110f'; ctx.strokeText(part, -ws[i] / 2, y); }
    if (c.style === 'shadow') { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = px * .22; ctx.shadowOffsetY = px * .05; }
    ctx.fillStyle = c.color || '#fff'; ctx.fillText(part, -ws[i] / 2, y); ctx.shadowColor = 'transparent';
    // Captions: the word being said, in its own colour.
    if (c.hi >= 0) { const W0 = l.split(' '), k = c.hi - seen; if (k >= 0 && k < W0.length) { ctx.fillStyle = c.hic || '#ffd60a'; ctx.fillText(W0[k], -ws[i] / 2 + ctx.measureText(W0.slice(0, k).join(' ') + (k ? ' ' : '')).width, y); } seen += W0.length; }
  });
  ctx.restore();
  return { x: cx - w / 2 - px * .2, y: cy - h / 2, w: w + px * .4, h };
}

const K = (p, at, from, to, dur, ease) => ({ p, at, from, to, dur, ease });
export const STARTERS = [
  { name: 'Slow push in', cat: 'Motion', on: 'clip', note: 'A steady zoom across the clip. Good on talking heads.', keys: [K('scale', 'all', 1, 1.18, 1, 'linear')] },
  { name: 'Punch in', cat: 'Motion', on: 'clip', note: 'A quick zoom that holds. Put it on the clip with your key point.', keys: [K('scale', 'in', 1, 1.25, .22, 'out')], base: {} },
  { name: 'Handheld', cat: 'Motion', on: 'clip', note: 'A small natural sway.', base: { scale: 1.07 }, keys: [{ p: 'x', wave: .008, freq: .7 }, { p: 'y', wave: .006, freq: 1.1 }, { p: 'rot', wave: .5, freq: .5 }] },
  { name: 'Impact shake', cat: 'Motion', on: 'clip', note: 'A hard shake for hits and drops. Use it on short clips.', base: { scale: 1.1 }, keys: [{ p: 'x', wave: .02, freq: 11 }, { p: 'y', wave: .016, freq: 13 }] },
  { name: 'Whip in', cat: 'In and out', on: 'clip', note: 'Slides in fast with blur.', keys: [K('x', 'in', 1, 0, .32, 'out'), K('blur', 'in', 40, 0, .32, 'out')] },
  { name: 'Flash cut', cat: 'In and out', on: 'clip', note: 'A white flash on the cut.', keys: [K('flash', 'in', 1, 0, .3, 'out')] },
  { name: 'Focus pull', cat: 'In and out', on: 'clip', note: 'Starts out of focus, then sharpens.', keys: [K('blur', 'in', 45, 0, .8, 'inout'), K('scale', 'in', 1.12, 1, .8, 'inout')] },
  { name: 'Zoom through', cat: 'In and out', on: 'clip', note: 'Rushes toward the viewer as the clip ends.', keys: [K('scale', 'out', 1, 2.6, .35, 'in'), K('blur', 'out', 0, 35, .35, 'in')] },
  { name: 'Colour glitch', cat: 'In and out', on: 'clip', note: 'Red and blue split apart, then lock together.', keys: [K('split', 'in', .035, 0, .45, 'out'), K('x', 'in', .03, 0, .25, 'bounce')] },
  { name: 'Old film', cat: 'Look', on: 'clip', note: 'Faded warm colour, grain and dark edges.', base: { sepia: .4, contrast: 1.08, sat: .8, grain: .55, vignette: .5 } },
  { name: 'Cinema', cat: 'Look', on: 'clip', note: 'Letterbox bars with deeper contrast.', base: { bars: .1, contrast: 1.14, sat: .92, vignette: .3 } },
  { name: 'Black and white', cat: 'Look', on: 'clip', note: 'High-contrast mono.', base: { sat: 0, contrast: 1.25 } },
  { name: 'Vivid', cat: 'Look', on: 'clip', note: 'Brighter colour for food, travel and events.', base: { sat: 1.45, contrast: 1.08, bright: 1.04 } },
  { name: 'Pop', cat: 'Text', on: 'text', note: 'Scales up with a small overshoot.', keys: [K('scale', 'in', 0, 1, .35, 'back'), K('opacity', 'in', 0, 1, .12, 'linear')] },
  { name: 'Rise', cat: 'Text', on: 'text', note: 'Lifts into place and fades out.', keys: [K('y', 'in', .06, 0, .5, 'out'), K('opacity', 'in', 0, 1, .4, 'out'), K('opacity', 'out', 1, 0, .3, 'in')] },
  { name: 'Typed on', cat: 'Text', on: 'text', note: 'Letters appear one at a time.', keys: [K('chars', 'in', 0, 1, 1.1, 'linear')] },
  { name: 'Drop', cat: 'Text', on: 'text', note: 'Falls from above and bounces.', keys: [K('y', 'in', -.7, 0, .8, 'bounce')] }
].map(d => ({ ...clean(d), id: 'starter-' + d.name.toLowerCase().replace(/\W+/g, '-'), starter: true }));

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
  ctx.save(); ctx.translate(cx + o.x * W, cy + o.y * H); ctx.rotate(o.rot * Math.PI / 180); ctx.scale(o.scale, o.scale); ctx.globalAlpha = o.opacity; if (hasFilter && o.blur > .05) ctx.filter = `blur(${o.blur * S / 1080}px)`;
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
