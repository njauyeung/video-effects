// Speech, word by word. A transcript is a list of [word, start, end, lastInSentence] with times in seconds of the source file.
const num = v => typeof v === 'number' && Number.isFinite(v);
export const norm = w => String(w).toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']/gu, '').replace(/^'+|'+$/g, '');
// Reads WhisperX's JSON, or the compact form the plugin stores: { t: "word\tstart\tend\n..." }.
export function parseWords(d) {
  let raw = [];
  if (typeof d?.t === 'string') raw = d.t.split('\n').filter(Boolean).map(l => { const [w, s, e] = l.split('\t'); return { w, s: s ? +s : NaN, e: e ? +e : NaN }; });
  else if (Array.isArray(d?.segments) && d.segments.some(g => Array.isArray(g?.words))) for (const g of d.segments) { const L = (g.words || []).map(x => ({ w: x?.word, s: x?.start, e: x?.end, lo: g.start, hi: g.end })); if (L.length) L.at(-1).p = 1; raw.push(...L); }
  else if (Array.isArray(d?.word_segments)) raw = d.word_segments.map(x => ({ w: x?.word, s: x?.start, e: x?.end }));
  raw = raw.filter(x => typeof x.w === 'string' && x.w.trim()).slice(0, 40000);
  // WhisperX leaves out times it can't work out, usually for numbers. They share the gap between their neighbours.
  for (let i = 0; i < raw.length; i++) if (!num(raw[i].s) || !num(raw[i].e)) {
    let j = i; while (j < raw.length && (!num(raw[j].s) || !num(raw[j].e))) j++; const a = i ? raw[i - 1].e : num(raw[i].lo) ? raw[i].lo : raw[j] ? Math.max(0, raw[j].s - .3 * (j - i)) : 0, b = Math.max(a + .05 * (j - i), Math.min(raw[j]?.s ?? raw[i].hi ?? a + .3 * (j - i), a + .8 * (j - i)));
    for (let k = i; k < j; k++) { raw[k].s = a + (b - a) * (k - i) / (j - i); raw[k].e = a + (b - a) * (k - i + 1) / (j - i); } i = j - 1;
  }
  const out = []; for (const x of raw) { const s = Math.max(0, x.s, out.at(-1)?.[1] ?? 0), w = x.w.trim().slice(0, 60); out.push([w, +s.toFixed(3), +Math.max(s + .02, x.e).toFixed(3), x.p || /[.!?…]["”’')]?$/.test(w) ? 1 : 0]); }
  return out;
}
// Every place a word or phrase is said: [[first, last], ...]. A single word also matches as the start of a longer one while typing.
export function findWords(L, q, loose) {
  const Q = String(q).split(/\s+/).map(norm).filter(Boolean), out = []; if (!Q.length) return out; const N = L.map(x => norm(x[0]));
  for (let i = 0; i + Q.length <= N.length; i++) if (Q.every((k, n) => N[i + n] === k || loose && n === Q.length - 1 && k.length > 1 && N[i + n].startsWith(k))) { out.push([i, i + Q.length - 1]); i += Q.length - 1; }
  return out;
}
// The piece of the source to take out so words i to j go, with a little air left around their neighbours.
export function span(L, i, j, dur = Infinity) { const p = L[i - 1], n = L[j + 1], air = g => Math.min(.08, Math.max(0, g) / 2); return [p ? Math.min(L[i][1], p[2] + air(L[i][1] - p[2])) : Math.max(0, L[i][1] - .05), n ? Math.max(L[i][1] + .02, n[1] - air(n[1] - L[j][2])) : Math.min(dur, L[j][2] + .1)]; }
const UM = /^(u|u+m+|u+h+m*|e+r+m*|h+m+|m+h*m+|a+h+)$/;
// What an editor would usually take out. Nothing is removed here; the caller chooses.
export function tidy(L, dur, gap = .6) {
  const pauses = [], fillers = [], takes = [], N = L.map(x => norm(x[0])); if (!L.length) return { pauses, fillers, takes };
  if (L[0][1] > gap) pauses.push([0, L[0][1] - .15]); for (let i = 1; i < L.length; i++) if (L[i][1] - L[i - 1][2] > gap) pauses.push([L[i - 1][2] + .15, L[i][1] - .1]); if (num(dur) && dur - L.at(-1)[2] > gap + .4) pauses.push([L.at(-1)[2] + .4, dur]);
  N.forEach((w, i) => { if (UM.test(w)) fillers.push({ word: w, at: L[i][1], cut: span(L, i, i, dur) }); });
  // A line started, dropped and started again: the earlier try goes. Ums in between don't hide the match.
  const K = N.map((w, i) => i).filter(i => N[i] && !UM.test(N[i]));
  for (let i = 0; i < K.length; i++) { let best = 0, J = 0; for (let j = i + 3; j < Math.min(K.length, i + 40); j++) { let m = 0; while (j + m < K.length && i + m < j && N[K[i + m]] === N[K[j + m]]) m++; if (m >= 3 && m > best && j - i <= m * 2.5 + 2 && L[K[j]][1] - L[K[i]][1] < 25) { best = m; J = j; } } if (best) { takes.push({ sure: best >= 5, at: L[K[i]][1], text: L.slice(K[i], K[J]).map(x => x[0]).join(' '), kept: L.slice(K[J], K[J] + Math.min(14, best + 5)).map(x => x[0]).join(' '), cut: [K[i] ? span(L, K[i], K[i], dur)[0] : 0, Math.max(L[K[J] - 1][2], L[K[J]][1] - .08)] }); i = J - 1; } }
  return { pauses, fillers, takes };
}
export const merge = R => { const out = []; for (const [a, b] of R.filter(r => r[1] > r[0]).sort((x, y) => x[0] - y[0])) { const p = out.at(-1); if (p && a <= p[1] + .06) p[1] = Math.max(p[1], b); else out.push([a, b]); } return out; };
// Short lines with the second they start at, for Claude to read.
export function lines(L, max = 24000) { const out = []; let l = null, n = 0; for (const [w, s, e, p] of L) { if (!l) { l = { s, w: [] }; } l.w.push(w); if (p || l.w.length >= 14) { const t = `${l.s.toFixed(2)} ${l.w.join(' ')}`; n += t.length; if (n > max) return [...out, '(cut short)']; out.push(t); l = null; } } if (l) out.push(`${l.s.toFixed(2)} ${l.w.join(' ')}`); return out; }
// Caption cards from words in the order they are heard: up to n words, broken at sentence ends and pauses.
export function cards(S, n) { const out = []; let c = null; S.forEach((x, i) => { const p = S[i - 1]; if (!c || c.w.length >= n || p.p || x.s - p.e > .5) out.push(c = { s: x.s, w: [] }); c.w.push(x); }); out.forEach((c, i) => { c.e = Math.min(c.w.at(-1).e + .35, out[i + 1]?.s ?? Infinity); }); return out; }
