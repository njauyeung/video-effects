// Turns a file's sound into words and sound names, on this device. The page fetches the models once and keeps them; a worker does the listening.
const M = 'models/', PARTS = { sounds: ['sounds-0.bin'], speech: [0, 1, 2, 3, 4].map(i => `speech-${i}.bin`) }, ALL = ['ort-wasm-simd-threaded.wasm', ...PARTS.sounds, ...PARTS.speech], SIZE = 156952738;
let W = null, ready = null, n = 0; const jobs = new Map();
export const listening = { have: false }; try { listening.have = localStorage.getItem('ved-listen') === '1'; } catch { }
export const model = (name, tx) => get(name, tx, () => { });
async function get(name, tx, tell) {
  const key = 'model/1/' + name; try { const r = await tx('readonly', (p, f) => f.get(key)); if (r?.blob) { tell(r.blob.size); return await r.blob.arrayBuffer(); } } catch { }
  const r = await fetch(M + name); if (!r.ok) throw Error('download'); const B = [], rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; B.push(value); tell(value.length); } const blob = new Blob(B); await tx('readwrite', (p, f) => f.put({ key, blob })).catch(() => { }); return blob.arrayBuffer();
}
function begin(tx, say) {
  return ready ||= (async () => {
    let got = 0; const tell = k => { got += k; if (!listening.have) say(`Getting the speech tools, ${Math.min(99, Math.round(got / SIZE * 100))}%`); }, lists = await (await fetch(M + 'lists.json')).json(), bufs = {}; for (const f of ALL) bufs[f] = await get(f, tx, tell); say('Starting');
    W = new Worker('listen-worker.js', { type: 'module' }); const up = new Promise((ok, no) => { W.onerror = e => { e.preventDefault?.(); no(Error('worker')); for (const j of jobs.values()) j.no(Error('worker')); jobs.clear(); W = ready = null; }; W.onmessage = ({ data: d }) => { if (d.up) return ok(); if (d.down) return no(Error(d.down)); const j = jobs.get(d.id); if (!j) return; if (d.done !== undefined) return j.say(d.done); jobs.delete(d.id); d.error ? j.no(Error(d.error)) : j.ok(d); }; });
    W.postMessage({ start: { lists, wasm: bufs[ALL[0]], sounds: PARTS.sounds.map(f => bufs[f]), speech: PARTS.speech.map(f => bufs[f]) } }, Object.values(bufs)); await up; listening.have = true; try { localStorage.setItem('ved-listen', '1'); } catch { }
  })().catch(e => { ready = null; W?.terminate(); W = null; throw e; });
}
// The whole sound track as one channel at 16 kHz, a minute at a time.
async function pcm(a, mb) { const R = 16000, out = new Float32Array(Math.ceil(a.dur * R)), sink = new mb.AudioBufferSink(a.at); for (let t = 0; t < a.dur; t += 60) { const L = Math.min(60, a.dur - t), n = Math.max(1, Math.floor(L * R)), c = new OfflineAudioContext(1, n, R); for await (const { buffer, timestamp } of sink.buffers(t, t + L)) { const s = c.createBufferSource(); s.buffer = buffer; s.connect(c.destination); s.start(Math.max(0, timestamp - t), Math.max(0, t - timestamp)); } out.set((await c.startRendering()).getChannelData(0).subarray(0, out.length - t * R), t * R); } return out; }
export async function listen(a, mb, tx, say) { await begin(tx, say); say('Reading the sound'); const x = await pcm(a, mb), id = ++n; return new Promise((ok, no) => { jobs.set(id, { ok, no, say: p => say(`Listening, ${Math.round(p * 100)}%`) }); W.postMessage({ id, pcm: x }, [x.buffer]); }); }
