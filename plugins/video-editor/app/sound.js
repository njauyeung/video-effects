// Turns a written sound recipe into a WAV file. No samples and no network, so every sound is original and free to use.
// { seconds, layers: [ { type: 'sine'|'square'|'sawtooth'|'triangle'|'noise', from, to, start, dur, attack, decay, gain, pan,
//   filter: { type, from, to, q }, vibrato: { rate, depth }, repeat: { count, every }, notes: [[time, midi, dur, gain?], ...] } ], echo: { time, feedback, mix } }
const n = (v, d, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d;
export async function renderSound(r) {
  const SR = 44100, D = n(r?.seconds, 1, .05, 90), ac = new OfflineAudioContext(2, Math.ceil(D * SR), SR), out = ac.createGain(), comp = ac.createDynamicsCompressor(); out.gain.value = .8; out.connect(comp).connect(ac.destination);
  if (r.echo) { const d = ac.createDelay(2), f = ac.createGain(), m = ac.createGain(); d.delayTime.value = n(r.echo.time, .25, .01, 1.9); f.gain.value = n(r.echo.feedback, .3, 0, .85); m.gain.value = n(r.echo.mix, .3, 0, 1); out.connect(d); d.connect(f).connect(d); d.connect(m).connect(comp); }
  const nb = ac.createBuffer(1, SR * 2, SR), nd = nb.getChannelData(0); let s = 1234; for (let i = 0; i < nd.length; i++) { s = s * 16807 % 2147483647; nd[i] = s / 1073741823 - 1; }
  let voices = 0; const layers = (Array.isArray(r.layers) ? r.layers : []).slice(0, 40); if (!layers.length) throw Error('A sound needs at least one layer');
  const voice = (l, t, dur, f0, f1, g) => {
    if (t >= D || voices++ > 900) return; dur = Math.min(dur, D - t); const noise = l.type === 'noise', o = noise ? ac.createBufferSource() : ac.createOscillator(), a = ac.createGain(), at = Math.min(n(l.attack, .005, .001, 10), dur * .9), end = t + dur;
    if (noise) { o.buffer = nb; o.loop = true; } else { o.type = ['sine', 'square', 'sawtooth', 'triangle'].includes(l.type) ? l.type : 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, end); if (l.vibrato) { const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = n(l.vibrato.rate, 5, .1, 40); vg.gain.value = n(l.vibrato.depth, 5, 0, 2000); v.connect(vg).connect(o.frequency); v.start(t); v.stop(end); } }
    a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(Math.max(.0002, g), t + at); const hold = Math.max(t + at, end - n(l.decay, dur - at, .005, 60)); a.gain.setValueAtTime(Math.max(.0002, g), hold); a.gain.exponentialRampToValueAtTime(.0001, end);
    let p = o; if (l.filter) { const q = ac.createBiquadFilter(); q.type = ['lowpass', 'highpass', 'bandpass', 'notch'].includes(l.filter.type) ? l.filter.type : 'lowpass'; const x = n(l.filter.from, 1000, 20, 20000); q.frequency.setValueAtTime(x, t); q.frequency.exponentialRampToValueAtTime(n(l.filter.to, x, 20, 20000), end); q.Q.value = n(l.filter.q, 1, .01, 30); p = p.connect(q); }
    const pan = ac.createStereoPanner(); pan.pan.value = n(l.pan, 0, -1, 1); p.connect(a).connect(pan).connect(out); o.start(t); o.stop(end + .01);
  };
  for (const l of layers) {
    const g = n(l.gain, .5, 0, 1), f = n(l.from, 440, 20, 18000), times = n(l.repeat?.count, 1, 1, 400) | 0, every = n(l.repeat?.every, .5, .02, 60), st = n(l.start, 0, 0, D);
    for (let i = 0; i < times; i++) { const t = st + i * every; if (t >= D) break; if (Array.isArray(l.notes)) for (const k of l.notes.slice(0, 500)) { const hz = 440 * 2 ** ((n(k?.[1], 69, 12, 120) - 69) / 12); voice(l, t + n(k?.[0], 0, 0, D), n(k?.[2], .3, .02, 30), hz, hz, g * n(k?.[3], 1, 0, 1)); } else voice(l, t, n(l.dur, D - t, .01, D), f, n(l.to, f, 20, 18000), g); }
  }
  const b = await ac.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1); let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); if (peak < .001) throw Error('That recipe came out silent'); const k = .89 / peak * 32767;
  const v = new DataView(new ArrayBuffer(44 + L.length * 4)), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + L.length * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, L.length * 4, true);
  for (let i = 0; i < L.length; i++) { v.setInt16(44 + i * 4, L[i] * k, true); v.setInt16(46 + i * 4, R[i] * k, true); } return new Blob([v], { type: 'audio/wav' });
}
