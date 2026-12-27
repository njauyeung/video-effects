// Subject masks for clips, worked out on this device and remembered. Video is sampled eight times a second and blended in between.
import { model } from './listen.js';
const N = 320, FPS = 8, all = new Map(); let env, W = null, ready = null, n = 0, busy = false, queue = [], done = 0, asked = 0; const jobs = new Map();
export const initCut = e => { env = e; };
const step = (a, t) => a.kind === 'video' ? Math.max(0, Math.min(Math.round(t * FPS), Math.floor((a.dur - .02) * FPS))) : a.kind === 'gen' ? Math.round(t * FPS) : 0, box = a => { let b = all.get(a.id); if (!b) { all.set(a.id, b = { m: new Map(), had: null }); b.had = env.tx('readonly', (p, f) => f.get('cut/' + a.id)).then(r => { for (const [k, v] of r?.m || []) if (!b.m.has(k)) b.m.set(k, sheet(v)); if (r) env.changed(); }).catch(() => { }); } return b; };
function sheet(v) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); for (let i = 0; i < v.length; i++) d.data[i * 4 + 3] = v[i]; x.putImageData(d, 0, 0); c.raw = v; return c; }
function begin() {
  return ready ||= (async () => { env.say('Getting the cut-out tool'); const wasm = await model('ort-wasm-simd-threaded.wasm', env.tx), m = await model('subject.bin', env.tx); W = new Worker('cutout-worker.js', { type: 'module' }); await new Promise((ok, no) => { W.onerror = e => { e.preventDefault?.(); no(Error('worker')); }; W.onmessage = ({ data: d }) => { if (d.up) return ok(); if (d.down) return no(Error(d.error)); const j = jobs.get(d.id); jobs.delete(d.id); d.error ? j?.no(Error(d.error)) : j?.ok(d.m); }; W.postMessage({ start: { wasm, model: m } }, [wasm, m]); }); })().catch(e => { ready = null; W?.terminate(); W = null; throw e; });
}
const px = document.createElement('canvas'); px.width = px.height = N; const pq = px.getContext('2d', { willReadFrequently: true });
async function run() {
  if (busy) return; busy = true; const touched = new Set(); try { while (queue.length) { const { a, k } = queue.pop(), b = box(a); await b.had; if (b.m.has(k)) { done++; continue; } await begin(); env.say(asked > 2 ? `Cutting out the subject, ${Math.round(done / asked * 100)}%` : 'Cutting out the subject'); const s = await env.grab(a, k / FPS); if (!s) { b.m.set(k, null); done++; continue; } pq.drawImage(s, 0, 0, N, N); const id = ++n, v = await new Promise((ok, no) => { jobs.set(id, { ok, no }); W.postMessage({ id, px: pq.getImageData(0, 0, N, N).data }); }); b.m.set(k, sheet(v)); touched.add(a); done++; env.changed(); } }
  catch (e) { queue = []; stuck = true; env.fail(e); } busy = false; done = asked = 0; env.say(''); for (const a of touched) if (a.file) env.tx('readwrite', (p, f) => f.put({ key: 'cut/' + a.id, m: [...all.get(a.id).m].filter(x => x[1]).map(([k, c]) => [k, c.raw]) })).catch(() => { }); env.changed();
}
let stuck = false; export const retry = () => { stuck = false; };
function want(a, k, soon) { const b = box(a); if (b.m.has(k) || stuck) return; const i = queue.findIndex(q => q.a === a && q.k === k); if (i >= 0) { if (soon) queue.push(queue.splice(i, 1)[0]); } else { asked++; soon ? queue.push({ a, k }) : queue.unshift({ a, k }); } run(); }
let mix; // the mask at a moment, or null while it is being made
export function maskAt(a, t) {
  if (a.fixed) return a.fixed; const k = step(a, t), b = box(a), m = b.m.get(k); if (!m) { want(a, k, true); return null; } if (a.kind === 'image') return m; const f = t * FPS - k, o = b.m.get(k + Math.sign(f)); if (!o || Math.abs(f) < .08) return m; mix ||= document.createElement('canvas'); mix.width = mix.height = N; const x = mix.getContext('2d'); x.globalAlpha = 1 - Math.abs(f); x.drawImage(m, 0, 0); x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.abs(f); x.drawImage(o, 0, 0); x.globalCompositeOperation = 'source-over'; return mix;
}
export function prepare(a, s, e) { for (let k = step(a, e); k >= step(a, s); k--) want(a, k); }
export async function settled() { while (busy || queue.length) await new Promise(r => setTimeout(r, 120)); if (stuck) throw Error('The background couldn’t be removed on this device.'); }
export const forget = id => all.delete(id);
