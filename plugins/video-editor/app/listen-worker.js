// Hears what is in a recording: the words said, with their times, and the kinds of sound. Runs on this device; no audio leaves it.
// Speech: NVIDIA Parakeet 110M (CC BY 4.0), English. Sounds: CED mini, 527 AudioSet classes (Apache 2.0). Both as exported by k2-fsa/sherpa-onnx, run by ONNX Runtime.
import * as ort from './ort.wasm.min.mjs';
const SR = 16000, HOP = 160, N = 512;
let speech, tags, tokens, labels;
/* ---------- features ---------- */
const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), rev = new Uint16Array(N); for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); } for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 9; b++) r |= (i >> b & 1) << 8 - b; rev[i] = r; }
const re = new Float64Array(N), im = new Float64Array(N), pow = new Float64Array(N / 2 + 1);
function power(f) { for (let i = 0; i < N; i++) { re[rev[i]] = f[i]; } im.fill(0); for (let s = 2; s <= N; s *= 2) { const h = s / 2, k = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const c = cos[j * k], d = sin[j * k], a = i + j, b = a + h, x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } for (let i = 0; i <= N / 2; i++) pow[i] = re[i] * re[i] + im[i] * im[i]; return pow; }
const hann = n => Float64Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)));
// Slaney filters in Hz for speech, and Kaldi's in mels for sounds, as each model was trained.
const slaney = (() => { const toM = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / Math.log(6.4) * 27, toF = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27), P = Array.from({ length: 82 }, (_, i) => toF(toM(8000) * i / 81)); return Array.from({ length: 80 }, (_, m) => { const w = []; for (let k = 0; k <= N / 2; k++) { const f = k * SR / N, v = Math.min((f - P[m]) / (P[m + 1] - P[m]), (P[m + 2] - f) / (P[m + 2] - P[m + 1])); if (v > 0) w.push([k, v * 2 / (P[m + 2] - P[m])]); } return w; }); })();
const kaldi = (() => { const mel = f => 1127 * Math.log(1 + f / 700), hi = mel(8000), d = hi / 65; return Array.from({ length: 64 }, (_, m) => { const w = [], l = m * d, c = l + d, r = c + d; for (let k = 0; k < N / 2; k++) { const x = mel(k * SR / N); if (x > l && x < r) w.push([k, x <= c ? (x - l) / d : (r - x) / d]); } return w; }); })();
const W400 = hann(400), W512 = hann(512), F = new Float64Array(N);
function speechFeats(x) { // NeMo's: pre-emphasis, centred frames, log, each band normalised
  const T = Math.floor(x.length / HOP) + 1, o = new Float32Array(80 * T); for (let t = 0; t < T; t++) { F.fill(0); for (let i = 0; i < 400; i++) { const p = t * HOP - 200 + i; if (p >= 0 && p < x.length) F[56 + i] = (x[p] - (p ? .97 * x[p - 1] : 0)) * W400[i]; } const P = power(F); for (let m = 0; m < 80; m++) { let s = 0; for (const [k, v] of slaney[m]) s += P[k] * v; o[m * T + t] = Math.log(s + 2 ** -24); } }
  for (let m = 0; m < 80; m++) { let a = 0, v = 0; for (let t = 0; t < T; t++) a += o[m * T + t]; a /= T; for (let t = 0; t < T; t++) v += (o[m * T + t] - a) ** 2; v = Math.sqrt(v / Math.max(1, T - 1)) + 1e-5; for (let t = 0; t < T; t++) o[m * T + t] = (o[m * T + t] - a) / v; } return [o, T];
}
function soundFeats(x) { const T = Math.round(x.length / HOP), o = new Float32Array(64 * T); let top = -1e9; for (let t = 0; t < T; t++) { const s = t * HOP + 80 - 256; for (let i = 0; i < N; i++) { let p = s + i; if (p < 0) p = -p - 1; if (p >= x.length) p = 2 * x.length - 1 - p; F[i] = (x[p] || 0) * W512[i]; } const P = power(F); for (let m = 0; m < 64; m++) { let e = 0; for (const [k, v] of kaldi[m]) e += P[k] * v; e = 10 * Math.log10(Math.max(e, 1e-10)); if (e > top) top = e; o[m * T + t] = e; } } for (let i = 0; i < o.length; i++) o[i] = Math.max(o[i], top - 120); return [o, T]; }
/* ---------- speech ---------- */
const FR = .08;
async function hear(x, t0) {
  const [f, T] = speechFeats(x), r = await speech.run({ audio_signal: new ort.Tensor('float32', f, [1, 80, T]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(T)), [1]) }), L = r.logprobs, [, n, V] = L.dims, d = L.data, W = []; let prev = V - 1, w = null;
  for (let i = 0; i < n; i++) { let b = 0, v = -1e9; for (let k = 0; k < V; k++) { const q = d[i * V + k]; if (q > v) { v = q; b = k; } } if (b !== prev && b !== V - 1) { const s = tokens[b]; if (s === '<unk>') { prev = b; continue; } if (s.startsWith('▁') || !w) W.push(w = { w: s.replace(/^▁/, ''), a: i, b: i }); else { w.w += s; if (/[\p{L}\p{N}]/u.test(s)) w.b = i; } } prev = b; }
  return W.filter(w => /[\p{L}\p{N}]/u.test(w.w)).map(w => ({ w: w.w, a: t0 + w.a * FR, b: t0 + (w.b + 1) * FR }));
}
// The model marks a word near where it starts, to within a frame. Edges are moved to where the sound itself starts and stops.
function edges(W, rms) {
  const q = t => rms[Math.max(0, Math.min(rms.length - 1, Math.round(t * 100)))] || 0, S = Float32Array.from(rms).sort(), floor = S[Math.floor(S.length * .1)], loud = S[Math.floor(S.length * .9)], gate = Math.max(floor * 2.2, loud * .06, .0015), out = [];
  W.forEach((w, i) => {
    const p = out.at(-1), n = W[i + 1]; let s = w.a, lo = Math.max(p ? p.b : 0, w.a - .28); if (q(s) > gate) while (s - .01 > lo && q(s - .01) > gate) s -= .01; else { const m = Math.min(w.b, s + .2); while (s < m && q(s) <= gate) s += .01; } if (p && s - p.b < .03) s = p.b;
    const hi = n ? Math.max(w.b, n.a) : w.b + .7; let e = w.b; while (e < hi && e < w.b + .9 && (q(e) > gate || q(e + .03) > gate)) e += .01; out.push({ w: w.w, a: s, b: Math.max(s + .04, Math.min(e, hi)) });
  }); return out;
}
/* ---------- sounds ---------- */
const DULL = /^(Inside, |Outside, |Sound effect|Silence|Speech synthesizer|Male speech|Female speech|Child speech|Narration|Conversation|Noise$|Field recording|Echo|Reverberation|Static|Hum$|Mains hum|White noise|Pink noise|Single-lens)/;
const BROAD = /^(Animal|Domestic animals, pets|Livestock, farm animals, working animals|Wild animals|Vocal music|Musical instrument|Vehicle|Motor vehicle \(road\)|Engine|Human group actions|Liquid|A capella|Bird vocalization, bird call, bird song)$/;
async function name(x) { const [f, T] = soundFeats(x), d = (await tags.run({ feats: new ort.Tensor('float32', f, [1, 64, T]) })).prob.data, o = []; for (let i = 0; i < d.length; i++) if (d[i] > .15 && !DULL.test(labels[i])) o.push([labels[i], d[i]]); o.sort((a, b) => b[1] - a[1]); const own = o.filter(x => !BROAD.test(x[0])); return (own.length ? own : o).slice(0, 3); }
function join(H, dur) { const out = [], open = new Map(); H.forEach(([t, e, L]) => { for (const [k, p] of L) { const o = open.get(k); if (o && t <= o.e + .01) { o.e = e; o.p = Math.max(o.p, p); } else { const n = { k, s: t, e, p }; open.set(k, n); out.push(n); } } }); return out.filter(o => o.p >= .3).sort((a, b) => a.s - b.s).slice(0, 400).map(o => [o.k, +o.s.toFixed(2), +Math.min(o.e, dur).toFixed(2), +o.p.toFixed(2)]); }
/* ---------- jobs ---------- */
const whole = B => { const o = new Uint8Array(B.reduce((n, b) => n + b.byteLength, 0)); let i = 0; for (const b of B) { o.set(new Uint8Array(b), i); i += b.byteLength; } return o; };
async function load(m) { ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = m.wasm; ort.env.wasm.wasmPaths = { mjs: new URL('./ort-wasm-simd-threaded.mjs', import.meta.url).href }; ({ tokens, labels } = m.lists); const o = { executionProviders: ['wasm'] }; tags = await ort.InferenceSession.create(whole(m.sounds), o); m.sounds = null; speech = await ort.InferenceSession.create(whole(m.speech), o); }
let line = Promise.resolve(); onmessage = e => { line = line.then(() => work(e)); };
async function work({ data: { start, id, pcm } }) {
  if (start) { try { await load(start); postMessage({ up: 1 }); } catch (e) { postMessage({ down: String(e?.message || e) }); } return; }
  try {
    const dur = pcm.length / SR, rms = new Float32Array(Math.ceil(dur * 100)); for (let i = 0; i < rms.length; i++) { let s = 0, n = 0; for (let k = i * 160; k < Math.min(pcm.length, i * 160 + 160); k++) { s += pcm[k] * pcm[k]; n++; } rms[i] = Math.sqrt(s / (n || 1)); }
    const H = [], step = dur > 1200 ? 4 : 2; for (let t = 0; t < dur; t += step) { const x = pcm.subarray(t * SR, Math.min(dur, t + step) * SR); let m = 0; for (let i = Math.floor(t * 100); i < Math.min(rms.length, (t + step) * 100); i++) m = Math.max(m, rms[i]); if (x.length > 4800 && m > .0008) H.push([t, t + step, await name(x)]); postMessage({ id, done: t / dur * .25 }); }
    // Pieces of 12 to 20 seconds, cut where it is quietest, so no word is split.
    const W = []; let a = 0; while (a < rms.length) { let b = rms.length; if (b - a > 2000) { let q = 1e9; for (let i = a + 1200; i < a + 2000; i += 5) { let s = 0; for (let k = i - 12; k < i + 12; k++) s += rms[k]; if (s < q) { q = s; b = i; } } } let m = 0; for (let i = a; i < b; i++) m = Math.max(m, rms[i]); if (b - a > 20 && m > .0015) W.push(...await hear(pcm.subarray(a * 160, b * 160), a / 100)); a = b; postMessage({ id, done: .25 + a / rms.length * .75 }); }
    postMessage({ id, words: edges(W, rms).map(w => [w.w, +w.a.toFixed(3), +w.b.toFixed(3)]), sounds: join(H, dur) });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
}
