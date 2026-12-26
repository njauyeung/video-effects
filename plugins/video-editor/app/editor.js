import { PROPS, EASES, CATS, STARTERS, FONTS, SHAPES, clean, evaluate, drawPicture, drawFrameLayers, drawText, drawShape, drawScene, hasFilter } from './effects.js';
import { icon } from './icons.js';
import { describe } from './history.js';
import * as F from './folder.js';
import { listen, listening } from './listen.js';
import { parseWords, findWords, norm, span, tidy, merge, lines, cards as capCards } from './words.js';
import { initAI } from './ai.js';
import { kit, loadKit, refreshKit, kitCode, findKit, kitSay } from './kit.js';
const $ = i => document.getElementById(i), cl = (v, a, b) => Math.min(b, Math.max(a, v)), uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), copy = o => JSON.parse(JSON.stringify(o));
const fmt = s => `${Math.floor(s / 60)}:${(Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`, mbs = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(.1, b / 1e6).toFixed(1) + ' MB';
let toastT; const toastEl = $('toast'), menuEl = $('menu'), host = () => $('dlg').open ? $('dlg') : document.body, toast = m => { if (toastEl.parentNode !== host()) host().append(toastEl); toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 3600); };
let mbP; const media = () => mbP ||= import('https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs').catch(e => { mbP = null; throw e; });
const phone = () => innerWidth <= 760;

/* ---------- project ---------- */
// A project is plain JSON: { name, ratio, media: [asset ids], off: { lane: true }, clips: [...] }.
// Lanes: 'main' (clips sit end to end), layers 'o1'-'o5' (o5 is on top), audio 'a1'-'a5'.
// clip.kind: 'media' (a = asset id), 'text' or 'shape'.
const RATIOS = { '9:16': [9, 16], '4:5': [4, 5], '1:1': [1, 1], '16:9': [16, 9] };
const OV = ['o1', 'o2', 'o3', 'o4', 'o5'], AU = ['a1', 'a2', 'a3', 'a4', 'a5'], LANES = [...OV].reverse().concat('main', AU);
const laneName = l => l === 'main' ? 'Main' : (l[0] === 'o' ? 'Layer ' : 'Audio ') + l[1], isA = c => c.lane[0] === 'a', group = l => l[0] === 'o' ? OV : AU;
// Only the first layer and audio track show at first. More appear with the + buttons, or when something is placed on them.
const shownN = g => Math.min(5, Math.max(doc.show?.[g[0][0]] ?? 1, 1, ...doc.clips.map(c => g.indexOf(c.lane) + 1))), shownL = g => g.slice(0, shownN(g));
const moreLane = (g, d = 1) => { doc.show = { ...doc.show, [g[0][0]]: cl(shownN(g) + d, 1, 5) }; commit(); };
const assets = new Map();
let doc, sel = null, T = 0, playing = false, pps = 60, undo = [], redo = [], savedId = null, dirty = false, last = '', rev = 0;
const base = { speed: 1, vol: 1, zoom: 1, x: 0, y: 0, rot: 0, op: 1, round: 0, fit: 'fill', fadeIn: 0, fadeOut: 0, look: {}, fx: [] };
const newClip = (lane, kind, a, out, o) => ({ id: uid(), lane, kind, a, in: 0, out, start: 0, ...copy(base), ...o });
const len = c => (c.out - c.in) / c.speed, lane = l => doc.clips.filter(c => c.lane === l), end = c => c.start + len(c), off = c => !!doc.off[c.lane];
const longest = () => doc.clips.reduce((m, c) => Math.max(m, end(c)), 0), cur = () => doc.clips.find(c => c.id === sel);
// The video ends with the last picture or title; longer audio is cut there.
const total = () => { const v = doc.clips.filter(c => !isA(c)); return (v.length ? v : doc.clips).reduce((m, c) => Math.max(m, end(c)), 0); };
const starter = n => ({ def: copy(STARTERS.find(s => s.name === n)), amt: 1 });
function layout() { let t = 0; for (const c of doc.clips) if (c.lane === 'main') { c.start = t; t += len(c); } for (const c of doc.clips) if (c.cap) { c.start = c.in = 0; c.out = Math.max(1, t); } else if (c.link && c.lane !== 'main') follow(c, 'start'); for (const m of doc.marks || []) if (m.link) follow(m, 't'); }
// A pin ties a layer clip or a highlight to a moment in the source footage: link = { a: media id, t: source second, w: the word said there, d: offset, at: where it was last placed }.
// When cuts move that moment, the pinned thing moves with it. Moving it by hand changes the offset. If the moment is cut out, it stays put.
const anchor = (l, near = 0) => doc.clips.filter(c => c.lane === 'main' && c.a === l.a && l.t >= c.in - .001 && l.t < c.out).map(c => c.start + (l.t - c.in) / c.speed).sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0];
function follow(o, k) { const l = o.link; if (Number.isFinite(l.at) && Math.abs(o[k] - l.at) > .001) l.d += o[k] - l.at; const p = anchor(l, o[k]); if (p !== undefined) o[k] = Math.max(0, p + l.d); l.at = o[k]; }
// The footage under a moment on the timeline, with the word being said there if the words are known.
function footage(t) { const c = lane('main').find(c => on(c, t)), a = c && assets.get(c.a); if (!a?.dur) return null; const s = c.in + (t - c.start) * c.speed, x = a.words?.find(x => s + .05 < x[2]); return { a: c.a, t: +s.toFixed(3), w: x && s > x[1] - .4 ? x[0].replace(/[.,!?;:]+$/, '') : '', d: 0 }; }
const pinTo = (o, k, l) => { o.link = { ...l, d: o[k] - (anchor(l, o[k]) ?? o[k]), at: o[k] }; };
// After a cut, pinned clips that now overlap a neighbour move to a free layer.
function untangle() { for (const c of doc.clips) if (c.link && c.lane !== 'main') { const hit = l => doc.clips.some(k => k !== c && k.lane === l && k.start < end(c) - .02 && end(k) > c.start + .02); if (hit(c.lane)) c.lane = group(c.lane).find(l => !hit(l)) || c.lane; } }
const TEXT = { text: 'New title', size: .1, font: 'Satoshi', style: 'shadow', color: '#ffffff', bg: '#0c0c0d' };
function sample() {
  [0, 1, 2].forEach(n => assets.set('scene' + n, { id: 'scene' + n, kind: 'gen', n, name: ['Dunes', 'Sailing', 'City'][n] + ' (sample)', w: 1080, h: 1920, done: true }));
  doc = { name: 'Sample project', ratio: '9:16', off: {}, media: ['scene0', 'scene1', 'scene2'], clips: [
    newClip('main', 'media', 'scene0', 3, { fx: [starter('Slow push in')] }), newClip('main', 'media', 'scene1', 3.4, { fx: [starter('Whip in')] }), newClip('main', 'media', 'scene2', 3, { fx: [starter('Flash cut')] }),
    newClip('o1', 'shape', null, 9.4, { shape: 'progress', color: '#2f5cff', h: .014, y: .45 }), newClip('o2', 'media', 'scene2', 2.2, { start: 3.6, zoom: .36, x: .26, y: -.3, round: .2, fx: [] }),
    newClip('o3', 'text', null, 2.4, { ...TEXT, start: .3, text: 'Your title here', size: .13, font: 'Anton', y: -.12, fx: [starter('Pop')] }), newClip('o3', 'text', null, 2.2, { ...TEXT, start: 6.7, text: 'Tap any block to edit it', size: .075, style: 'box', y: .25, fx: [starter('Rise')] })] };
  layout();
}
const isSample = () => doc.name === 'Sample project' && !doc.media.some(i => !i.startsWith('scene'));
// Makes a clip from a saved project or a suggested edit safe: known lanes, real files, finite numbers.
function fixClip(k) {
  const n = (v, d, a, b) => Number.isFinite(+v) && v !== null ? cl(+v, a, b) : d, kind = ['text', 'shape'].includes(k.kind) ? k.kind : 'media', a = kind === 'media' ? assets.get(k.a) : null, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const c = { ...copy(base), id: String(k.id || uid()), kind, a: kind === 'media' ? String(k.a) : null, lane: LANES.includes(k.lane) ? k.lane : 'main' };
  c.in = n(k.in, 0, 0, 1e6); c.out = n(k.out, c.in + 3, c.in + .05, a?.dur ?? 1e6); if (c.out <= c.in) c.in = Math.max(0, c.out - .1);
  for (const [f, lo, hi] of [['speed', .25, 4], ['vol', 0, 1], ['zoom', .05, 6], ['x', -2, 2], ['y', -2, 2], ['rot', -180, 180], ['op', 0, 1], ['round', 0, 1], ['fadeIn', 0, 10], ['fadeOut', 0, 10], ['start', 0, 1e6]]) c[f] = n(k[f], base[f] ?? 0, lo, hi);
  c.fit = k.fit === 'fit' ? 'fit' : 'fill'; for (const p of ['bright', 'contrast', 'sat', 'hue']) if (k.look && Number.isFinite(k.look[p])) c.look[p] = cl(k.look[p], PROPS[p][2], PROPS[p][3]);
  c.fx = (Array.isArray(k.fx) ? k.fx : []).map(f => { const d = f?.def || [...doc.clips.flatMap(c => c.fx.map(f => f.def)), ...all()].find(e => e.name.toLowerCase() === String(f?.name ?? f).toLowerCase()); return d && { def: { ...clean(d), id: d.id }, amt: n(f.amt, 1, 0, 2) }; }).filter(Boolean);
  const L = k.link; if (L && c.lane !== 'main' && (assets.has(L.a) || lost[L.a]) && Number.isFinite(L.t)) c.link = { a: String(L.a), t: n(L.t, 0, 0, 1e6), w: String(L.w || '').slice(0, 80), d: n(L.d, 0, -1e4, 1e4), ...(Number.isFinite(L.at) ? { at: L.at } : {}) };
  if (kind === 'text' && k.cap) c.cap = { n: Math.round(n(k.cap.n, 4, 1, 12)), hi: hex(k.cap.hi, '#ffd60a') };
  if (kind === 'text') Object.assign(c, { text: String(k.text ?? '').slice(0, 2000), size: n(k.size, .1, .02, .6), font: FONTS[k.font] ? k.font : 'Satoshi', style: ['shadow', 'outline', 'box', 'none'].includes(k.style) ? k.style : 'shadow', color: hex(k.color, '#ffffff'), bg: hex(k.bg, '#0c0c0d') });
  if (kind === 'shape') Object.assign(c, { shape: SHAPES[k.shape] ? k.shape : 'rect', color: hex(k.color, '#2f5cff'), w: n(k.w, .4, .01, 3), h: n(k.h, .2, .004, 3) });
  if (kind !== 'media') { c.out -= c.in; c.in = 0; c.speed = 1; if (!OV.includes(c.lane)) c.lane = 'o1'; } else if (a?.kind === 'audio' ? !AU.includes(c.lane) : a?.kind === 'image' && AU.includes(c.lane)) c.lane = a.kind === 'audio' ? 'a1' : 'o1';
  return c;
}
// Opens projects made with the first version, which had one text, overlay and music track.
function migrate(d) {
  d = copy(d); d.off ||= {}; d.media ||= [...new Set(d.clips.map(c => c.a).filter(Boolean))]; const old = d.clips.some(c => !c.kind);
  if (old) { const pack = { text: ['o3', 'o4', 'o5'], over: ['o1', 'o2'], music: AU }, ends = {}; for (const c of [...d.clips].sort((a, b) => a.start - b.start)) { c.kind = c.lane === 'text' ? 'text' : 'media'; const p = pack[c.lane]; if (p) { c.lane = p.find(l => (ends[l] ?? 0) <= c.start + .001) || p.at(-1); ends[c.lane] = Math.max(ends[c.lane] ?? 0, c.start + (c.out - c.in) / c.speed); } } }
  d.marks = (Array.isArray(d.marks) ? d.marks : []).filter(m => Number.isFinite(m?.t)).slice(0, 200).map(m => ({ id: String(m.id || uid()), t: Math.max(0, m.t), note: String(m.note || '').slice(0, 140), ...(m.link && Number.isFinite(m.link.t) ? { link: { a: String(m.link.a), t: +m.link.t, w: String(m.link.w || ''), d: +m.link.d || 0, ...(Number.isFinite(m.link.at) ? { at: m.link.at } : {}) } } : {}) }));
  d.clips = d.clips.map(fixClip); if (!RATIOS[d.ratio]) d.ratio = '9:16'; return d;
}
// Finds a place for a layer or audio clip where nothing overlaps: its own track, then a free one, then after the last clip.
function settle(c) {
  if (c.lane === 'main') return; const free = l => !doc.clips.some(k => k !== c && k.lane === l && k.start < end(c) - .001 && end(k) > c.start + .001), g = group(c.lane), i = g.indexOf(c.lane), l = [c.lane, ...g.slice(i + 1), ...g.slice(0, i).reverse()].find(free);
  if (l) c.lane = l; else c.start = Math.max(...lane(c.lane).filter(k => k !== c).map(end));
}
// The edit log. Kept beside the project, not inside it, so undo never erases history. Stored in this browser and in the artifact's private data.
let log = [], who = 'you', logT, logs = null; const logKey = () => savedId || 'draft', logName = c => c.kind === 'text' ? `“${String(c.text).replace(/\s+/g, ' ').slice(0, 30)}”` : c.kind === 'shape' ? SHAPES[c.shape].toLowerCase() : assets.get(c.a)?.name || 'a clip';
function note1(what, key = what) { const p = log.at(-1), t = Date.now(); if (p && p.key === key && p.by === who && t - p.t < 6e4 && key !== what) Object.assign(p, { t, what }); else log.push({ t, by: who, what, key }); if (log.length > 400) log.splice(0, log.length - 400); keepLog(); }
function record(a, b) { if (!a) return; let p = JSON.parse(a); if (isSample()) return; if (p.name === 'Sample project') p = { name: doc.name, ratio: doc.ratio, clips: [], media: [], off: {} }; for (const e of describe(p, doc, logName, i => assets.get(i)?.name || 'a file')) note1(e.what, e.key); }
function keepLog() { clearTimeout(logT); if (isSample()) return; try { localStorage.setItem('ved-log-' + logKey(), JSON.stringify(log)); } catch { } logT = setTimeout(() => { if (isSample()) return; const k = logKey(); logs?.doc(k).set(copy({ name: doc.name, saved: !!savedId, ratio: doc.ratio, length: +total().toFixed(1), updated: Date.now(), clips: doc.clips.length, highlights: (doc.marks || []).map(m => ({ at: +m.t.toFixed(2), note: m.note })), edits: log.map(e => ({ t: e.t, by: e.by, what: e.what })) })).catch(() => { }); if (document.body.dataset.pane === 'projects') logPane(); }, 1200); }
function openLog(k) { clearTimeout(logT); try { log = JSON.parse(localStorage.getItem('ved-log-' + k)) || []; } catch { log = []; } }
function dropLog(k) { try { localStorage.removeItem('ved-log-' + k); } catch { } logs?.doc(k).delete().catch(() => { }); }
const asClaude = f => { who = 'Claude'; try { return f(); } finally { who = 'you'; } };
// Highlights: moments worth remembering, shown as stars on the ruler.
function highlight(t = T, note = '') { const L = doc.marks ||= [], i = L.findIndex(m => Math.abs(m.t - t) < .12); if (i >= 0 && !note) L.splice(i, 1); else if (i >= 0) L[i].note = note; else L.push(mkMark(t, note)); L.sort((a, b) => a.t - b.t); commit(); return i < 0; }
function mkMark(t, note) { const m = { id: uid(), t: +cl(t, 0, total()).toFixed(2), note }, l = footage(m.t); if (l) pinTo(m, 't', l); return m; }
function commit() { layout(); untangle(); let s = JSON.stringify(doc); if (s !== last && isSample()) { doc.name = 'My project'; s = JSON.stringify(doc); last = JSON.stringify({ ...JSON.parse(last), name: doc.name }); } if (s !== last) { undo.push(last); if (undo.length > 150) undo.shift(); redo = []; record(last, s); last = s; changed(); } refresh(); }
function changed() { dirty = true; rev++; autosave(); share(); }
function step(a, b) { if (!a.length) return; b.push(last); last = a.pop(); doc = JSON.parse(last); note1(a === undo ? 'Undid the last change' : 'Redid a change'); if (!cur()) sel = null; changed(); refresh(); }
function refresh() { T = cl(T, 0, total()); $('pname').value = doc.name; $('hint').hidden = !isSample() || !doc.clips.length; size(); timeline(); inspector(); side(); wordsPane(); buttons(); status(); if (document.body.dataset.pane === 'effects') library(); invalidate(); }
function buttons() { if (document.body.dataset.pane === 'export') { if (doc.clips.length) exportPane(); else pane('edit'); } $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; const c = cur(); $('dup').disabled = !c; $('del').disabled = !c && !wsel; $('split').disabled = $('mark').disabled = !doc.clips.length; $('export').disabled = !doc.clips.length; }
let saving = false, sick = ''; function status() { const s = $('status'); s.hidden = !sick && (isSample() || !doc.clips.length && !savedId); s.className = sick ? 'bad' : !saving && !dirty && savedId ? 'ok' : ''; s.innerHTML = sick ? 'Not saved' : saving || dirty || !savedId ? 'Saving' : icon('check', 14) + 'Saved'; s.title = sick || (F.disk.mode === 'desk' ? `In ${F.disk.name}/${F.PROJECT}` : 'In this browser'); }

/* ---------- media ---------- */
const once = (el, ok, ms = 9000) => new Promise((y, n) => { const t = setTimeout(() => n(Error('timeout')), ms); el.addEventListener(ok, () => { clearTimeout(t); y(); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); n(Error('unreadable')); }, { once: true }); });
function mkEl(a) { const e = document.createElement(a.kind === 'audio' ? 'audio' : 'video'); e.playsInline = true; e.preload = 'auto'; e.src = a.url; e.preservesPitch = true; e.addEventListener('seeked', invalidate); e.addEventListener('loadeddata', invalidate); const o = { e, id: null }; a.els.push(o); return o; }
async function loadAsset(file, id = uid(), name = file.name) {
  const kind = file.type.startsWith('image') ? 'image' : file.type.startsWith('audio') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(name) ? 'audio' : 'video';
  const a = { id, kind, name, file, url: URL.createObjectURL(file), els: [], thumbs: [], w: 0, h: 0 };
  if (kind === 'image') { a.img = new Image(); a.img.src = a.url; await a.img.decode(); a.w = a.img.naturalWidth; a.h = a.img.naturalHeight; assets.set(id, a); return a; }
  const { e } = mkEl(a); await once(e, 'loadedmetadata');
  if (!Number.isFinite(e.duration)) { e.currentTime = 1e7; await once(e, 'durationchange').catch(() => { }); e.currentTime = 0; }
  a.dur = e.duration; a.w = e.videoWidth; a.h = e.videoHeight;
  if (!Number.isFinite(a.dur) || a.dur <= 0) throw Error('no length');
  if (kind === 'video' && !a.w) throw Error('no picture');
  assets.set(id, a); wordsFor(a); a.ready = analyse(a).catch(() => { }).then(() => { a.done = true; timeline(); inspector(); side(); share(); }); return a;
}
async function analyse(a) {
  const mb = await media(), input = new mb.Input({ source: new mb.BlobSource(a.file), formats: mb.ALL_FORMATS });
  a.input = input;
  const vt = a.kind === 'video' && await input.getPrimaryVideoTrack(), at = await input.getPrimaryAudioTrack();
  if (vt && await vt.canDecode()) { a.vt = vt; a.v0 = Math.max(0, await vt.getFirstTimestamp()); }
  a.hasAudio = !!at; if (at && await at.canDecode()) a.at = at;
  if (a.vt) {
    const n = cl(Math.ceil(a.dur / 2), 3, 30), sink = new mb.CanvasSink(a.vt, { height: 120 });
    let i = 0; for await (const r of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, i) => Math.max(a.v0, (i + .5) / n * a.dur)))) { a.thumbs[i++] = r?.canvas; if (i % 6 === 0) { timeline(); side(); } }
  }
  if (a.at) {
    const P = new Float32Array(Math.ceil(a.dur * 100) + 1), N = new Float32Array(P.length);
    for await (const { buffer: b, timestamp: ts } of new mb.AudioBufferSink(a.at).buffers()) {
      const d = b.getChannelData(0), sr = b.sampleRate;
      for (let i = 0; i < d.length; i += 4) { const k = Math.floor((ts + i / sr) * 100); if (k >= 0 && k < P.length) { P[k] += d[i] * d[i]; N[k]++; } }
    }
    for (let i = 0; i < P.length; i++) P[i] = Math.sqrt(P[i] / (N[i] || 1)); a.peaks = P;
  }
}
// Import always goes to the media panel. A drop on a track also places the files there.
async function addFiles(files, at) {
  files = [...files]; const js = files.filter(f => /\.json$/i.test(f.name)); files = files.filter(f => !js.includes(f)); for (const f of js) await wordFile(f); if (!files.length) return []; const got = []; toast(files.length > 1 ? `Importing ${files.length} files…` : 'Importing…');
  const first = isSample(); let bad = [];
  for (const f of files) try { const a = await loadAsset(f); if (first && !got.length) { doc = { name: 'New project', ratio: doc.ratio, off: {}, media: [], clips: [] }; sel = null; T = 0; } got.push(a); doc.media.push(a.id); pane('media', true); side(); } catch { bad.push(f.name); }
  for (const a of got) shelve(a).then(() => hearNew(a)); if (got.length) { if (at) { let t = at.t; for (const a of got) { const c = place(a, at.lane, t, true); t = end(c); } } commit(); fit(); }
  toast(bad.length ? `This browser can’t open ${bad.join(', ')}. Try converting to MP4.` : at ? 'Added to the timeline' : `${got.length} ${got.length > 1 ? 'files' : 'file'} in your media. Drag onto a track or press +.`); return got;
}
// Puts an asset on a track. l: lane, or null to choose. Returns the clip.
function place(a, l, t = T, quiet, part) {
  const audio = a.kind === 'audio'; if (!l || audio !== (l[0] === 'a') && (audio || a.kind !== 'video')) l = audio ? 'a1' : l?.[0] === 'a' ? 'o1' : l || 'main';
  const c = newClip(l, 'media', a.id, part?.[1] ?? a.dur ?? 4, { in: part?.[0] ?? 0, start: Math.max(0, t) }); if (l[0] === 'o') Object.assign(c, { zoom: .5, fit: 'fit' }); if (l[0] === 'a' && audio) c.vol = .6;
  if (l === 'main') { const m = lane('main'), i = m.filter(k => k.start + len(k) / 2 < t + .001).length; doc.clips = [...m.slice(0, i), c, ...m.slice(i), ...doc.clips.filter(k => k.lane !== 'main')]; layout(); } else { doc.clips.push(c); settle(c); }
  sel = c.id; if (!quiet) { grow(false); commit(); if (doc.clips.length === 1) fit(); if (!on(c, T)) seek(c.start + .001); toast(`Added to ${laneName(c.lane)}`); } return c;
}
function addItem(kind, o, sec = 3) { const c = newClip('o1', kind, null, sec, { start: total() && T >= total() - .01 ? Math.max(0, total() - sec) : T, ...copy(o) }); if (o.shape === 'progress') { c.start = 0; c.out = Math.max(1, total() || 5); } doc.clips.push(c); settle(c); sel = c.id; grow(false); commit(); seek(c.start + Math.min(.6, len(c) / 2)); pane('settings', true); if (kind === 'text') $('i-text')?.select(); }

const PRESETS = [['Title', { text: 'Big title', size: .14, y: -.1, fx: ['Pop'] }], ['Subtitle', { text: 'A line that explains it', size: .065, y: .02, fx: ['Rise'] }], ['Caption', { text: 'What you say goes here', size: .07, style: 'box', y: .3 }], ['Lower third', { text: 'Name\nRole or company', size: .055, style: 'box', x: -.18, y: .36, fx: ['Rise'] }], ['Impact', { text: 'WAIT FOR IT', size: .19, font: 'Anton', style: 'outline', fx: ['Drop'] }], ['Quote', { text: '“A quote worth keeping”', size: .085, font: 'Playfair Display', fx: ['Rise'] }], ['Typed', { text: 'typing this out…', size: .065, font: 'Space Mono', style: 'box', fx: ['Typed on'] }], ['Handwritten', { text: 'note to self', size: .13, font: 'Caveat', fx: ['Pop'] }]];
const ELEMENTS = [['progress', { h: .014, y: .45 }], ['timer', { w: .22, h: .22, x: .3, y: -.36 }, 5], ['rect', { w: .6, h: .3, round: .15 }], ['circle', { w: .35, h: .35 }], ['arrow', { w: .32, h: .13, color: '#ffffff' }], ['line', { w: .6, h: .012, color: '#ffffff' }], ['frame', { w: .86, h: 1.2, round: .08, color: '#ffffff' }]];
let kitQ = '', kitBusy = false, sideKey = '';
// The icons at the top open a menu beside the editor. Any menu can fill the screen, and closes with Edit, its own icon or X.
const NAMES = { media: 'Media', text: 'Text', words: 'Words', elements: 'Elements', effects: 'Effects', settings: 'Settings', projects: 'Projects', export: 'Export' }, isFull = () => document.body.classList.contains('full');
function grow(on) { document.body.classList.toggle('full', on); $('pfull').innerHTML = icon(on ? 'shrink' : 'expand', 15); $('pfull').dataset.tip = on ? 'Shrink to the side' : 'Fill the screen'; $('pfull').setAttribute('aria-label', $('pfull').dataset.tip); if (on) stop(); }
function pane(p, stay) {
  const b = document.body, was = b.dataset.pane; if (p === was) { if (stay || p === 'edit') return; p = 'edit'; } b.dataset.pane = p; if (p === 'edit') grow(false); $('pt').textContent = NAMES[p] || ''; nav.place(true); $('pb').scrollTop = 0; sideKey = ''; side();
  if (p === 'effects') { library(); requestAnimationFrame(libLoop); } if (p === 'projects') projectsPane(); if (p === 'export') exportPane(); if (p === 'words') { wKey = ''; wordsPane(); } invalidate();
}
// 'edit' uncovers the timeline without closing the side menu.
const view = v => v === 'effects' ? pane('effects', true) : grow(false);
function side() {
  const p = document.body.dataset.pane, S = $('side'); if (!['media', 'text', 'elements'].includes(p)) return; const list = p === 'media' ? doc.media.map(i => assets.get(i)).filter(Boolean) : [], uses = id => doc.clips.filter(c => c.a === id).length;
  const key = p + denied + sick + F.disk.mode + F.disk.can + F.disk.install + F.disk.name + Object.keys(lost) + F.disk.files.map(f => f.path + f.size).join() + list.map(a => a.id + a.path + a.done + a.thumbs?.length + uses(a.id)).join() + kitQ + kitBusy + kit.at + kit.items.length; if (key === sideKey) return; const same = sideKey.startsWith(p), at = S.scrollLeft; sideKey = key;
  if (p === 'media') {
    const tile = a => { const u = uses(a.id); return `<div class="mi ${a.done || a.kind === 'image' ? '' : 'wait'}" data-id="${esc(a.id)}"><canvas width="264" height="156"></canvas><span class="du">${icon(a.kind === 'audio' ? 'music' : a.kind === 'image' ? 'image' : 'film', 13)}${a.dur ? fmt(a.dur) : a.kind === 'image' ? 'Picture' : 'Sample'}</span><button class="ad" aria-label="Add ${esc(a.name)} to a track">${icon('plus', 17)}</button><button class="nm" title="${esc(a.name)}">${esc(a.name)}${u ? ` <span class="us">used ${u}×</span>` : ''}</button></div>`; }; S.innerHTML = `${folderBar()}<button class="drop${F.disk.mode ? ' thin' : ''}" id="imp">${icon('upload', F.disk.mode ? 16 : 20)}Import</button>${F.disk.mode ? folderTiles(tile) : list.map(tile).join('')}`;
    const fo = (i, f) => { if ($(i)) $(i).onclick = f; }; fo('fo-pick', () => $('dir').click()); fo('fo-open', async () => { if (F.disk.can) return openFolder(); try { const r = await F.getApp(); toast(r === 'installed' ? 'Installing. Open Video editor from your apps, then choose your folder.' : r === 'opened' ? 'Opened the app' : r === 'cancelled' ? 'Not installed' : 'It couldn’t be installed here. Try from the Claude desktop app.'); } catch { toast('It couldn’t be installed here. Try from the Claude desktop app.'); } }); fo('fo-re', rescan); fo('fo-show', () => F.reveal().catch(e => toast(say(e)))); fo('fo-ask', () => F.askAgain().then(() => { sick = ''; denied = false; if (F.disk.mode) { dirty = true; autosave(); } sideKey = ''; side(); }).catch(() => { }));
    S.querySelectorAll('.stg').forEach(d => d.ontoggle = () => { if (!F.disk.files.some(f => f.stage === d.dataset.s)) return; d.open ? shut.delete(d.dataset.s) : shut.add(d.dataset.s); });
    S.querySelectorAll('.raw').forEach(n => { const f = F.find(n.dataset.path), go = then => fetchIn(f.path).then(then).catch(e => toast(`Couldn’t open ${f.name}: ${say(e)}`)); if (!f) return; peekAt(f, n.firstChild); n.querySelector('.ad').onclick = e => { e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); go(a => { const t = document.querySelector(`.mi[data-id="${CSS.escape(a.id)}"] .ad`); if (t) addMenu(t, a); else place(a, null); }); }; n.querySelector('.nm').onclick = () => go(trimmer); n.firstChild.onclick = () => { if (!n.dragged) go(trimmer); }; n.onpointerdown = e => { if (e.pointerType !== 'touch' && !e.button && !e.target.closest('.ad')) carry(e, n, { name: f.name, kind: f.kind, path: f.path }); }; });
    $('imp').onclick = () => $('file').click();
    S.querySelectorAll('.mi[data-id]').forEach(n => { const a = assets.get(n.dataset.id); thumb(n.firstChild, a); n.querySelector('.ad').onclick = e => { e.stopPropagation(); addMenu(e.currentTarget, a); }; n.querySelector('.nm').onclick = () => trimmer(a); n.firstChild.onclick = () => { if (!n.dragged) trimmer(a); }; n.onpointerdown = e => { if (e.pointerType !== 'touch' && !e.button && !e.target.closest('.ad')) carry(e, n, a); }; });
  } else if (p === 'text') { S.innerHTML = PRESETS.map(([n, o], i) => `<button class="tile" data-i="${i}" style="font-family:'${o.font || 'Satoshi'}';font-size:${o.font === 'Caveat' ? 22 : 16}px">${n}</button>`).join(''); S.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const o = PRESETS[b.dataset.i][1]; addItem('text', { ...TEXT, ...o, fx: (o.fx || []).map(starter) }); }); }
  else {
    const ORDER = ['texts', 'transitions', 'feedback', 'cards', 'buttons'], rank = e => (kit.fresh.has(e.id) ? -10 : 0) + (ORDER.indexOf(e.cat) + 1 || 9), found = findKit(kitQ).sort((a, b) => rank(a) - rank(b));
    S.innerHTML = `${ELEMENTS.map(([k], i) => `<button class="tile" data-i="${i}"><canvas width="150" height="78" style="width:75px;height:39px"></canvas>${SHAPES[k]}</button>`).join('')}<div class="kit"><b>Your UI/UX library</b><small>${kitBusy ? 'Reading GitHub…' : `${kit.items.length} pieces, ${kit.at ? `synced ${new Date(kit.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : 'saved copy'}`}</small><div class="row"><input id="kit-q" type="search" placeholder="Search" aria-label="Search your library" value="${esc(kitQ)}"><button id="kit-r" class="ib" data-tip="Pull the latest from GitHub" aria-label="Pull the latest from GitHub" ${kitBusy ? 'disabled' : ''}>${icon('refresh', 17)}</button></div></div>${found.slice(0, 60).map(e => `<button class="piece${kit.fresh.has(e.id) ? ' new' : ''}" data-k="${esc(e.id)}" title="${esc(e.desc)}"><b>${esc(e.title)}</b><small>${esc(e.desc)}</small></button>`).join('') || '<p class="empty">Nothing matches.</p>'}${[0, 1, 2].map(n => `<button class="tile pix" data-g="${n}" aria-label="Background ${n + 1}"><canvas width="240" height="198" style="width:100%;height:100%"></canvas></button>`).join('')}`;
    S.querySelectorAll('[data-i]').forEach(b => { const [k, o, s] = ELEMENTS[b.dataset.i], x = b.firstChild.getContext('2d'); drawShape(x, 150, 78, { color: '#7f9bff', ...o, shape: k, x: 0, y: 0, ...(k === 'progress' || k === 'line' ? { h: .16, w: 1.4 } : k === 'timer' || k === 'circle' ? { w: .9, h: .9 } : { w: 1.3, h: .7 }) }, evaluate([], 0, 1), .6, 3); b.onclick = () => addItem('shape', { color: '#2f5cff', ...o, shape: k }, s); });
    S.querySelectorAll('[data-g]').forEach(b => { const n = +b.dataset.g; drawScene(b.firstChild.getContext('2d'), n, 1, 240, 198); b.onclick = () => { sceneAsset(n); place(assets.get('scene' + n), 'main'); }; });
    $('kit-r').onclick = () => syncKit(); $('kit-q').oninput = e => { kitQ = e.target.value; const c = e.target.selectionStart; side(); $('kit-q').focus(); $('kit-q').setSelectionRange(c, c); };
    S.querySelectorAll('[data-k]').forEach(b => b.onclick = () => useKit(b.dataset.k));
  }
  S.scrollLeft = same ? at : 0;
}
async function syncKit(quiet) { if (kitBusy) return; if (!kit.live) return quiet || toast(kitSay('server_not_connected')); kitBusy = true; side(); try { const r = await refreshKit(); if (!quiet || r.added) toast(r.added ? `${r.added} new ${r.added === 1 ? 'piece' : 'pieces'} from your GitHub library` : 'Your library is up to date'); } catch (e) { if (!quiet) toast(kitSay(e?.code)); } kitBusy = false; sideKey = ''; side(); }
// Hands a library piece, with its real code when GitHub can be read, to Claude to rebuild for video.
async function useKit(id) { const e = kit.items.find(e => e.id === id); if (AI.working()) return toast('Claude is still working on the last one'); let code = ''; if (kit.live) { toast(`Getting ${e.title} from GitHub…`); code = await kitCode(id).catch(() => ''); } AI.send(`Add “${e.title}” from my UI library to my video at the playhead.`, `LIBRARY PIECE ${e.id} (${e.cat}): ${e.desc}\n${code ? 'Its source code:\n' + code : 'Its source could not be read, so work from the description and say so.'}`); }
function sceneAsset(n) { const i = 'scene' + n; if (!doc.media.includes(i)) doc.media.push(i); }
function thumb(k, a) {
  const x = k.getContext('2d'), W = k.width, H = k.height; if (a.kind === 'audio') { x.fillStyle = '#2dd4bf'; for (let i = 0; i < W; i += 5) { const p = a.peaks ? Math.min(1, a.peaks[Math.floor(i / W * a.peaks.length)] * 3.2) : .1, h = Math.max(3, p * H * .6); x.fillRect(i, (H - h) / 2 + 6, 3, h); } return; }
  if (a.kind === 'gen') return drawScene(x, a.n, 1, W, H); const i = a.img || a.thumbs[Math.floor(a.thumbs.length / 3)] || a.thumbs[0]; if (!i) return; const iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height, z = Math.max(W / iw, H / ih); x.drawImage(i, (W - iw * z) / 2, (H - ih * z) / 2, iw * z, ih * z);
}
function addMenu(btn, a, part, then) {
  const A = a.kind === 'audio', go = l => () => { then?.(); place(a, l, T, false, part); }, items = A ? [] : [['Main track', go('main')], '-', ...(shownN(OV) < 5 ? [['New layer', go(OV[shownN(OV)])]] : []), ...shownL(OV).reverse().map(l => [laneName(l), go(l)])]; if (A || a.hasAudio && a.kind === 'video') { if (!A) items.push('-'); items.push(...shownL(AU).map(l => [laneName(l) + (A ? '' : ' (sound only)'), go(l)]), ...(A && shownN(AU) < 5 ? [['New audio track', go(AU[shownN(AU)])]] : [])); }
  if (!part) items.push('-', ['Trim first', () => trimmer(a)], ['Remove from media', () => { const n = doc.clips.filter(c => c.a === a.id).length; doc.media = doc.media.filter(i => i !== a.id); doc.clips = doc.clips.filter(c => c.a !== a.id); if (!cur()) sel = null; commit(); toast(n ? `Removed, with ${n} ${n > 1 ? 'clips' : 'clip'} on the timeline. Undo brings it back.` : 'Removed from media'); }]); menu(btn, items);
}
// Dragging from the media panel onto a track.
function carry(e, n, a) {
  let g; n.dragged = false; const hit = v => { const r = $('tl').getBoundingClientRect(); if (v.clientY < r.top || v.clientY > r.bottom || v.clientX < r.left + gut()) return null; const l = laneAt(v.clientY); return l && (a.kind === 'audio' ? l[0] === 'a' : a.kind === 'video' || l[0] !== 'a') ? l : null; };
  drag(e, v => { if (!g) { if (Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 6) return; g = document.createElement('div'); g.className = 'ghostclip'; g.textContent = a.name; document.body.append(g); n.dragged = true; } g.style.left = v.clientX + 'px'; g.style.top = v.clientY + 'px'; mark(hit(v)); },
    v => { mark(null); g?.remove(); if (!g) return; setTimeout(() => n.dragged = false); const l = hit(v), t = snap(timeAt(v.clientX)); if (l) a.id ? place(a, l, t) : fetchIn(a.path).then(b => place(b, l, t)).catch(e => toast(`Couldn’t open ${a.name}: ${say(e)}`)); });
}
// Clip trimmer: choose the piece to use before it goes on a track.
function trimmer(a) {
  stop(); const D = a.dur; if (!D) return dialog(`<div><h2>${esc(a.name)}</h2><canvas class="pv" id="t-c" width="640" height="400"></canvas><div class="row"><button class="pri" id="t-add">Add to a track</button><button class="ghost" id="d-x">Close</button></div></div>`), thumb($('t-c'), a), void ($('t-add').onclick = e => addMenu(e.currentTarget, a, [0, 4], () => $('dlg').close()));
  let [s, f] = a.range || [0, D], raf; const v = a.kind === 'video';
  dialog(`<div><h2>${esc(a.name)}</h2>${v ? '<video id="t-v" playsinline></video>' : '<audio id="t-v"></audio>'}<div class="trim" id="t-s"><canvas width="1000" height="116"></canvas><div class="dim" id="t-l"></div><div class="dim" id="t-r"></div><div class="rg" id="t-g"><i class="a" tabindex="0" role="slider" aria-label="Start"></i><i class="b" tabindex="0" role="slider" aria-label="End"></i></div><div class="hd" id="t-h"></div></div><p class="note" id="t-n" style="text-align:center;font-variant-numeric:tabular-nums"></p><div class="row"><button id="t-p">${icon('play', 15)}Play piece</button><button class="pri" id="t-add">Add to a track</button><button class="ghost" id="t-all">Use all of it</button><button class="ghost" id="d-x">Close</button></div></div>`);
  const e = $('t-v'), k = $('t-s').firstChild, x = k.getContext('2d'), show = () => { const p = t => t / D * 100 + '%'; $('t-l').style.cssText = `left:0;width:${p(s)}`; $('t-r').style.cssText = `right:0;width:${p(D - f)}`; $('t-g').style.cssText = `left:${p(s)};width:${p(f - s)}`; $('t-n').textContent = `${fmt(s)} to ${fmt(f)}, ${(f - s).toFixed(1)} s of ${D.toFixed(1)} s`; a.range = [s, f]; };
  if (v) { const tw = k.height * cl(a.w / a.h, .5, 1.8); for (let p = 0; p < k.width; p += tw) { const i = a.thumbs[cl(Math.floor((p + tw / 2) / k.width * a.thumbs.length), 0, a.thumbs.length - 1)]; if (i) { const z = Math.max(tw / i.width, k.height / i.height); x.drawImage(i, (i.width - tw / z) / 2, (i.height - k.height / z) / 2, tw / z, k.height / z, p, 0, tw + 1, k.height); } } }
  if (a.peaks) { x.fillStyle = v ? '#fffa' : '#2dd4bf'; for (let i = 0; i < k.width; i += 3) { const h = Math.max(2, Math.min(1, a.peaks[Math.floor(i / k.width * a.peaks.length)] * 3.2) * k.height * (v ? .35 : .85)); x.fillRect(i, v ? k.height - h : (k.height - h) / 2, 2, h); } }
  e.src = a.url; e.currentTime = s; show(); const tick = () => { if (!$('t-h')) return; $('t-h').style.left = e.currentTime / D * 100 + '%'; if (!e.paused && e.currentTime >= f) e.currentTime = s; $('t-p').innerHTML = e.paused ? icon('play', 15) + 'Play piece' : icon('pause', 15) + 'Pause'; raf = requestAnimationFrame(tick); }; tick();
  const set = (w, t) => { if (w === 'a') s = cl(t, 0, f - .1); else f = cl(t, s + .1, D); e.currentTime = w === 'a' ? s : Math.max(s, f - .05); show(); };
  $('t-s').onpointerdown = ev => { const w = $('t-s').getBoundingClientRect(), at = q => cl((q.clientX - w.left) / w.width, 0, 1) * D, h = ev.target.tagName === 'I' && ev.target.className, o = [s, f], t0 = at(ev); ev.preventDefault(); if (h) { e.pause(); drag(ev, q => set(h, (h === 'a' ? o[0] : o[1]) + (q.clientX - ev.clientX) / w.width * D)); } else if (ev.target.id === 't-g') { let mv = 0; drag(ev, q => { if (Math.abs(q.clientX - ev.clientX) < 4 && !mv) return; mv = 1; const d = cl(at(q) - t0, -o[0], D - o[1]); s = o[0] + d; f = o[1] + d; e.currentTime = s; show(); }, q => { if (!mv) e.currentTime = at(q); }); } else e.currentTime = t0; };
  $('t-g').querySelectorAll('i').forEach(i => i.onkeydown = q => { const d = { ArrowLeft: -.1, ArrowRight: .1 }[q.key]; if (d) { q.preventDefault(); set(i.className, (i.className === 'a' ? s : f) + d * (q.shiftKey ? 10 : 1)); } });
  $('t-p').onclick = () => { if (e.paused) { if (e.currentTime < s || e.currentTime >= f - .05) e.currentTime = s; e.play().catch(() => { }); } else e.pause(); }; $('t-all').onclick = () => { s = 0; f = D; show(); }; $('t-add').onclick = q => addMenu(q.currentTarget, a, [s, f], () => $('dlg').close());
  $('dlg').addEventListener('close', () => { cancelAnimationFrame(raf); e.pause(); e.removeAttribute('src'); $('dlg').innerHTML = ''; }, { once: true });
}

/* ---------- drawing ---------- */
const cv = $('cv'), cx = cv.getContext('2d'); let boxes = [];
function size() { const [a, b] = RATIOS[doc.ratio], k = 640 / Math.min(a, b), w = Math.round(a * k), h = Math.round(b * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
const on = (c, t) => t >= c.start - 1e-6 && t < end(c) - 1e-6;
const props = (c, t) => { const lt = t - c.start, D = len(c), o = evaluate([{ def: { base: c.look || {}, keys: [] } }, ...c.fx], lt, D); o.opacity *= c.op ?? 1; o.rot += c.rot || 0; if (c.fadeIn) o.opacity *= cl(lt / c.fadeIn, 0, 1); if (c.fadeOut) o.opacity *= cl((D - lt) / c.fadeOut, 0, 1); return o; };
// pic(clip, asset, sourceTime) gives the picture to draw, so preview and export share this.
function draw(x, W, H, t, pic) {
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const hit = [];
  for (const l of ['main', ...OV]) { if (l !== 'main' && doc.off[l]) continue; for (const c of doc.clips) if (c.lane === l && on(c, t)) {
    const o = props(c, t); let b;
    if (c.kind === 'text') { const k = c.cap ? capAt(c, t) : c; if (!k) continue; b = drawText(x, W, H, k, o); } else if (c.kind === 'shape') b = drawShape(x, W, H, c, o, cl((t - c.start) / len(c), 0, 1), end(c) - t);
    else { const a = assets.get(c.a); if (!a) continue; const p = pic(c, a, c.in + (t - c.start) * c.speed); if (p) drawPicture(x, p, p.videoWidth || p.naturalWidth || p.width, p.videoHeight || p.naturalHeight || p.height, W, H, c, o); const k = (c.fit === 'fit' ? Math.min(W / a.w, H / a.h) : Math.max(W / a.w, H / a.h)) * c.zoom; b = { x: W / 2 + c.x * W - a.w * k / 2, y: H / 2 + c.y * H - a.h * k / 2, w: a.w * k, h: a.h * k }; }
    drawFrameLayers(x, W, H, o, t); hit.push({ id: c.id, rot: c.rot || 0, ...b });
  } }
  return hit;
}
const genC = {}; function gen(a, t) { const c = genC[a.n] ||= Object.assign(document.createElement('canvas'), { width: 720, height: 1280 }); const [p, q] = RATIOS[doc.ratio]; const h = Math.round(720 * q / p); if (c.height !== h) c.height = h; drawScene(c.getContext('2d'), a.n, t, 720, h); return c; }
function still(a, t) { return a.kind === 'gen' ? gen(a, t) : a.kind === 'image' ? a.img : null; }
function live(c, a, t) { const s = still(a, t); if (s) return s; const o = a.els.find(o => o.id === c.id); return o && o.e.readyState >= 2 ? o.e : a.thumbs[cl(Math.floor(t / a.dur * a.thumbs.length), 0, a.thumbs.length - 1)]; }
function sync() {
  const use = doc.clips.filter(c => { const a = assets.get(c.a); return a?.els && !(off(c) && c.lane !== 'main') && (on(c, T) || playing && c.start > T && c.start < T + 1.2); }), ids = new Set(use.map(c => c.id));
  for (const c of use) {
    const a = assets.get(c.a); let o = a.els.find(o => o.id === c.id) || a.els.find(o => !ids.has(o.id)) || (a.els.length < 6 ? mkEl(a) : a.els[0]); o.id = c.id;
    const e = o.e, act = on(c, T), want = act ? c.in + (T - c.start) * c.speed : c.in, gap = Math.abs(e.currentTime - want), lt = T - c.start, v = off(c) ? 0 : c.vol;
    e.volume = cl(v * (c.fadeIn ? cl(lt / c.fadeIn, 0, 1) : 1) * (c.fadeOut ? cl((len(c) - lt) / c.fadeOut, 0, 1) : 1), 0, 1); e.muted = !v; if (e.playbackRate !== c.speed) e.playbackRate = c.speed;
    if (playing && act) { if (e.paused) { if (gap > .06) e.currentTime = want; e.play().catch(() => { }); } else if (gap > .3 && !e.seeking) e.currentTime = want; }
    else { if (!e.paused) e.pause(); if (gap > .02 && !e.seeking) e.currentTime = want; }
  }
  for (const a of assets.values()) for (const o of a.els || []) if (!ids.has(o.id) && !o.e.paused) o.e.pause();
}
let need = false, t0 = 0, w0 = 0;
function invalidate() { if (!need) { need = true; requestAnimationFrame(frame); } }
const corners = b => { const X = b.x + b.w / 2, Y = b.y + b.h / 2, r = b.rot * Math.PI / 180, C = Math.cos(r), S = Math.sin(r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const u = p * b.w / 2, v = q * b.h / 2; return [cl(X + u * C - v * S, 9, cv.width - 9), cl(Y + u * S + v * C, 9, cv.height - 9)]; }); };
function frame(now) {
  need = false; if (exporting) return;
  if (playing) { T = t0 + (now - w0) / 1000; if (T >= total()) { T = total(); stop(); } }
  sync(); boxes = draw(cx, cv.width, cv.height, Math.min(T, Math.max(0, total() - .001)), live);
  const b = boxes.find(b => b.id === sel); if (b && !playing) { const p = corners(b); cx.save(); cx.strokeStyle = '#2f5cff'; cx.lineWidth = 3; cx.beginPath(); p.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.closePath(); cx.stroke(); cx.fillStyle = '#fff'; for (const [x, y] of p) { cx.beginPath(); cx.arc(x, y, 8, 0, 7); cx.fill(); cx.stroke(); } cx.restore(); }
  head(); hear(); if (playing) invalidate();
}
function head() { $('time').textContent = `${fmt(T)} / ${fmt(total())}`; const x = gut() + T * pps; $('ph').style.transform = `translateX(${x}px)`; const tl = $('tl'); $('ph').style.visibility = x < tl.scrollLeft + gut() - 1 ? 'hidden' : ''; if (playing && (x > tl.scrollLeft + tl.clientWidth - 40 || x < tl.scrollLeft + gut())) tl.scrollLeft = x - gut() - 20; }
const playIcon = () => { $('play').innerHTML = icon(playing ? 'pause' : 'play', 17); $('play').dataset.tip = playing ? 'Pause' : 'Play'; $('play').setAttribute('aria-label', $('play').dataset.tip); };
function play() {
  if (!total()) return; if (T >= total() - .05) T = 0;
  for (const a of assets.values()) if (a.els) { while (a.els.length < 2) mkEl(a); for (const o of a.els) if (!o.primed) { o.primed = true; o.e.muted = true; o.e.play().then(() => { if (!playing || o.id === null) o.e.pause(); }).catch(() => { }); } }
  playing = true; t0 = T; w0 = performance.now(); playIcon(); invalidate();
}
function stop() { playing = false; playIcon(); invalidate(); }
function seek(t) { T = cl(t, 0, total()); if (playing) { t0 = T; w0 = performance.now(); } invalidate(); }

/* ---------- timeline ---------- */
const nodes = new Map(), gut = () => phone() ? 98 : 132, laneH = l => l === 'main' ? 84 : doc.clips.some(c => c.lane === l) ? 52 : 38;
$('lanes').innerHTML = LANES.map(l => `<div class="lane" data-l="${l}"><div class="lh"><button class="pl" data-none></button><span>${laneName(l)}</span><button data-off="${l}"></button></div><div class="track"></div></div>`).join('');
const laneEl = Object.fromEntries([...document.querySelectorAll('.lane')].map(e => [e.dataset.l, e]));
const laneAt = y => LANES.find(l => { const r = laneEl[l].getBoundingClientRect(); return r.height && y >= r.top && y < r.bottom; }), timeAt = x => Math.max(0, (x - $('tc').getBoundingClientRect().left - gut()) / pps), mark = l => { for (const k of LANES) laneEl[k].classList.toggle('to', k === l); };
$('lanes').addEventListener('click', e => { const l = e.target.closest('[data-off]')?.dataset.off; if (!l) return; if (e.target.closest('[data-off]').dataset.x) return moreLane(group(l), -1); if (doc.off[l]) delete doc.off[l]; else doc.off[l] = true; commit(); });
function timeline() {
  if (!doc) return; const W = Math.max($('tl').clientWidth, gut() + Math.max(total(), longest()) * pps + 220); $('tc').style.width = W + 'px'; const seen = new Set();
  for (const l of LANES) {
    const el = laneEl[l], tr = el.lastElementChild, h = laneH(l), list = lane(l), used = !!list.length, o = !!doc.off[l], b = el.querySelector('[data-off]'), pl = el.querySelector('.pl'), g = l === 'main' ? null : group(l), n = g && shownN(g), spare = g && !used && n > 1 && g.indexOf(l) === n - 1; el.hidden = !!g && g.indexOf(l) >= n; if (el.hidden) continue; { const more = !!g && n < 5 && g.indexOf(l) === n - 1; if (pl.toggleAttribute('data-none', !more) || pl.dataset.tip) { } if (more && !pl.firstChild) { pl.innerHTML = icon('plus', 13); pl.dataset.tip = l[0] === 'o' ? 'Add a layer above' : 'Add an audio track'; pl.setAttribute('aria-label', pl.dataset.tip); pl.onclick = () => moreLane(g); } } b.dataset.x = spare ? 1 : '';
    el.className = `lane${o ? ' off' : ''}${used ? ' used' : ''}`; tr.style.height = h + 'px'; const ic = spare ? 'x' : l[0] === 'o' ? (o ? 'eyeoff' : 'eye') : o ? 'mute' : 'sound'; if (b.dataset.i !== ic) { b.dataset.i = ic; b.innerHTML = icon(ic, 16); b.dataset.tip = spare ? 'Remove empty track' : l[0] === 'o' ? (o ? 'Show layer' : 'Hide layer') : o ? 'Unmute' : 'Mute'; b.setAttribute('aria-label', `${b.dataset.tip}: ${laneName(l)}`); }
    for (const c of list) {
      let n = nodes.get(c.id); if (!n) { n = document.createElement('div'); n.dataset.id = c.id; n.innerHTML = '<canvas></canvas><span></span><i class="a"></i><i class="b"></i>'; nodes.set(c.id, n); }
      if (n.parentNode !== tr) tr.append(n); seen.add(c.id); const w = Math.max(8, len(c) * pps - 1.5), a = assets.get(c.a), pic = c.kind === 'media' && !isA(c);
      n.className = `clip k-${isA(c) ? 'audio' : c.kind}${pic ? ' pic' : ''}${c.id === sel ? ' sel' : ''}${n.classList.contains('drag') ? ' drag' : ''}`; Object.assign(n.style, { left: c.start * pps + 'px', width: w + 'px', top: '3px', height: h - 6 + 'px' });
      const name = (c.kind === 'text' ? c.text.replace(/\n/g, ' ') : c.kind === 'shape' ? SHAPES[c.shape] : a ? a.name : 'Missing file') + (c.fx.length ? `  · ${c.fx.map(f => f.def.name).join(', ')}` : '') + (c.speed !== 1 ? `  · ${c.speed}×` : '') + (c.link ? `  · pinned${c.link.w ? ` to “${c.link.w}”` : ''}` : ''); if (n.children[1].textContent !== name) n.children[1].textContent = name;
      const sig = [w | 0, h, c.in, c.out, a?.thumbs?.length, !!a?.peaks, c.a, isA(c), a?.words?.length].join(); if (n.sig !== sig) { n.sig = sig; strip(n.firstChild, c, a, w, h - 6); }
    }
  }
  for (const [id, n] of nodes) if (!seen.has(id)) { n.remove(); nodes.delete(id); }
  ruler(); head(); $('zoom').value = Math.log(pps / 2) / Math.log(200) * 100; $('zoom').style.setProperty('--p', $('zoom').value + '%');
}
function strip(k, c, a, w, h) {
  const W = k.width = Math.min(3000, Math.max(1, Math.round(w))), x = k.getContext('2d'); k.height = h; if (!a) return; const s = W / w, A = isA(c);
  if (!A) { const pic = t => still(a, t) || a.thumbs[cl(Math.floor(t / a.dur * a.thumbs.length), 0, a.thumbs.length - 1)], tw = h * cl(a.kind === 'gen' ? .6 : a.w / a.h, .5, 1.8); for (let p = 0; p < w; p += tw) { const i = pic(c.in + (p + tw / 2) / w * (c.out - c.in)); if (!i) continue; const iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height, z = Math.max(tw / iw, h / ih); x.drawImage(i, (iw - tw / z) / 2, (ih - h / z) / 2, tw / z, h / z, p * s, 0, tw * s + 1, h); } }
  if (a.peaks) { const H = A ? h * .86 : h * .36; if (!A) { x.fillStyle = '#0c0c0d99'; x.fillRect(0, h - H, W, H); } x.fillStyle = A ? '#2dd4bf99' : '#fffc'; for (let i = 0; i < W; i += 3) { const p = Math.max(1, Math.min(1, (a.peaks[Math.floor((c.in + i / W * (c.out - c.in)) * 100)] || 0) * 3.2) * H); x.fillRect(i, A ? (h - p) / 2 : h - p, 2, p); } }
  // Zoomed in far enough, the words sit under the frames they are said over.
  if (c.lane === 'main' && a.words && w / len(c) >= 85) { x.fillStyle = '#0c0c0dd9'; x.fillRect(0, h - 19, W, 19); x.font = '600 12px Satoshi,sans-serif'; x.fillStyle = '#fff'; let e = -9; for (const [q, b, f] of a.words) { if (f < c.in || b > c.out) continue; const p = (b - c.in) / (c.out - c.in) * W; if (p < e + 5) continue; x.fillText(q, p, h - 6); e = p + x.measureText(q).width; } }
}
// Ten notches per labelled step, with a taller one in the middle. At normal zoom a step is one second, so notches are 0.1 s and the middle is the half second.
function ruler() {
  const r = $('ruler'), tl = $('tl'), W = tl.clientWidth, d = Math.min(2, devicePixelRatio || 1), g = gut(), sx = tl.scrollLeft; r.width = W * d; r.height = 34 * d; r.style.cssText = `width:${W}px;height:34px;transform:translateX(${sx}px)`; const x = r.getContext('2d'); x.scale(d, d); x.font = '600 12px Satoshi,sans-serif';
  const M = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600].find(m => m * pps / 10 >= 4.4) || 600, st = M / 10, from = Math.max(0, Math.floor((sx) / pps / st) - 1); x.strokeStyle = '#27272b'; x.beginPath(); x.moveTo(0, 33.5); x.lineTo(W, 33.5); x.stroke();
  for (let i = from; ; i++) { const p = g + i * st * pps - sx; if (p > W) break; if (p < g - 1) continue; const big = i % 10 === 0, mid = i % 5 === 0; x.fillStyle = big ? '#e4e4e7' : mid ? '#a1a1aa' : '#52525b'; x.fillRect(Math.round(p), big ? 18 : mid ? 23 : 28, big ? 1.5 : 1, 34); if (big || mid && st * 5 * pps > 60) { x.fillStyle = big ? '#a1a1aa' : '#71717a'; const t = i * st; x.fillText(big && M >= 1 ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}` : (t % 60).toFixed(1).replace(/^0/, ''), p + 5, big ? 21 : 21); } }
  x.fillStyle = '#fbbf24'; for (const m of doc.marks || []) { const p = g + m.t * pps - sx; if (p < g - 1 || p > W) continue; x.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, R = i % 2 ? 2.8 : 6.2; x.lineTo(p + R * Math.cos(q), 7 + R * Math.sin(q)); } x.fill(); x.fillRect(p - .5, 13, 1, 21); }
}
$('tl').addEventListener('scroll', () => { ruler(); head(); });
function zoomTo(p, keep = true) { const tl = $('tl'), o = gut() + T * pps - tl.scrollLeft; pps = cl(p, 2, 400); timeline(); if (keep) tl.scrollLeft = gut() + T * pps - o; ruler(); }
function fit() { $('tl').scrollLeft = 0; zoomTo(($('tl').clientWidth - gut() - 40) / Math.max(3, longest()), false); }
let snapAt = null; function snap(t, skip) { let b = t, d = 8 / pps; snapAt = null; for (const p of [0, T, ...doc.clips.filter(c => c !== skip).flatMap(c => [c.start, end(c)])]) if (Math.abs(p - t) < d) { d = Math.abs(p - t); b = snapAt = p; } return b; }
const guide = () => { $('snapline').hidden = snapAt === null; if (snapAt !== null) $('snapline').style.transform = `translateX(${gut() + snapAt * pps}px)`; };
function drag(e, move, up) {
  const id = e.pointerId, m = v => v.pointerId === id && move(v), u = v => { if (v.pointerId !== id) return; removeEventListener('pointermove', m); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); up?.(v); };
  addEventListener('pointermove', m); addEventListener('pointerup', u); addEventListener('pointercancel', u);
}
$('ruler').onpointerdown = e => { const f = v => seek(timeAt(v.clientX)); f(e); drag(e, f); };
$('tc').addEventListener('pointerdown', e => {
  const n = e.target.closest('.clip'); if (!n) { if (e.target.classList.contains('track')) { const x = e.clientX, y = e.clientY; drag(e, () => { }, v => { if (v.type === 'pointerup' && Math.hypot(v.clientX - x, v.clientY - y) < 6) { sel = null; seek(timeAt(v.clientX)); refresh(); } }); } return; }
  if (e.button) return; const c = doc.clips.find(c => c.id === n.dataset.id), was = sel === c.id, x0 = e.clientX, y0 = e.clientY, sc = $('tl').scrollLeft, sy = $('tl').scrollTop, o = copy(c), a = assets.get(c.a), edge = e.target.tagName === 'I' && e.target.className;
  let moved = false, to = c.lane, st = c.start; const max = a?.dur ?? 36000, nb = lane(c.lane).filter(k => k !== c), lo = c.lane === 'main' ? 0 : Math.max(0, ...nb.filter(k => end(k) <= c.start + .001).map(end)), hi = c.lane === 'main' ? Infinity : Math.min(Infinity, ...nb.filter(k => k.start >= end(c) - .001).map(k => k.start));
  const can = l => l && (isA(o) ? l[0] === 'a' : l[0] === 'o' || l === 'main' && c.kind === 'media');
  drag(e, v => {
    if (!moved && Math.hypot(v.clientX - x0, v.clientY - y0) < 5) return; if (e.pointerType === 'touch' && !was && !edge) return;
    if (!moved) { moved = true; sel = c.id; n.classList.add('sel', 'drag'); } const dt = (v.clientX - x0 + $('tl').scrollLeft - sc) / pps, free = !a?.dur;
    if (edge === 'a') { let s = c.lane === 'main' ? o.start + dt : cl(snap(o.start + dt, c), lo, end(o) - .1); const d = cl((s - o.start) * c.speed, free ? -1e9 : -o.in, o.out - o.in - .1 * c.speed); if (free) { c.in = 0; c.out = o.out - o.in - d; } else c.in = o.in + d; if (c.lane !== 'main') c.start = o.start + d / c.speed; layout(); timeline(); }
    else if (edge === 'b') { const t = Math.min(hi, snap(end(o) + dt, c)); c.out = cl(o.in + (t - o.start) * c.speed, o.in + .1 * c.speed, max); layout(); timeline(); }
    else { const l = laneAt(v.clientY); if (can(l)) to = l; const s = Math.max(0, o.start + dt), L = len(c); if (to === 'main') { st = s; snapAt = null; } else { const p = snap(s, c), g = snapAt, q = snap(s + L, c) - L; if (Math.abs(p - s) > 1e-9) { st = p; snapAt = g; } else st = Math.max(0, q); } n.style.transform = `translate(${(st - o.start) * pps}px,${v.clientY - y0 + $('tl').scrollTop - sy}px)`; mark(to); }
    guide(); invalidate();
  }, v => {
    n.classList.remove('drag'); n.style.transform = ''; mark(null); snapAt = null; guide();
    if (!moved) { if (v.type === 'pointerup') { sel = c.id; if (!on(c, T)) seek(c.start + .001); refresh(); } return; }
    if (v.type === 'pointercancel') { Object.assign(c, o); layout(); return refresh(); }
    if (!edge) { if (to === 'main') { const mid = st + len(c) / 2; if (o.lane !== 'main') { if (c.zoom < 1) Object.assign(c, { zoom: 1, x: 0, y: 0, fit: 'fill' }); } c.lane = 'main'; const rest = lane('main').filter(k => k !== c), i = rest.filter(k => k.start + len(k) / 2 < mid).length; doc.clips = [...rest.slice(0, i), c, ...rest.slice(i), ...doc.clips.filter(k => k.lane !== 'main')]; } else { c.lane = to; c.start = st; settle(c); } }
    commit();
  });
});
$('grip').onpointerdown = e => { const h = $('tl').offsetHeight; e.preventDefault(); drag(e, v => { $('edit').style.setProperty('--tlh', cl(h + e.clientY - v.clientY, 130, innerHeight * .68) + 'px'); }); };

/* ---------- edits ---------- */
function split() {
  let c = cur(); if (!c || !on(c, T)) c = lane('main').find(c => on(c, T)) || doc.clips.find(c => on(c, T)); const d = c && T - c.start;
  if (!c || d < .05 || len(c) - d < .05) return toast('Move the playhead over a clip to split it');
  const b = copy(c), at = c.in + d * c.speed; b.id = uid(); c.out = at; b.in = at; b.start = T; if (!assets.get(c.a)?.dur) { b.out -= b.in; b.in = 0; }
  c.fadeOut = 0; b.fadeIn = 0; doc.clips.splice(doc.clips.indexOf(c) + 1, 0, b); sel = b.id; commit();
}
function del() { if (!cur()) return wsel && document.body.dataset.pane === 'words' ? cutSel() : undefined; doc.clips = doc.clips.filter(c => c.id !== sel); sel = null; commit(); }
function dup() { const c = cur(); if (!c) return; const b = copy(c); b.id = uid(); b.start = end(c); doc.clips.splice(doc.clips.indexOf(c) + 1, 0, b); settle(b); sel = b.id; commit(); }

/* ---------- settings panel ---------- */
let editing = false;
function inspector() {
  if (editing) return; const c = cur(), I = $('insp'), a = c && assets.get(c.a), sh = [], fs = {};
  const R = (k, n, lo, hi, st, f = v => v) => { const v = k.startsWith('look.') ? c.look[k.slice(5)] ?? 1 : c[k]; fs[k] = f; sh.push(`<label class="f"><span>${n} <b>${f(v)}</b></span><input type="range" id="i-${k}" data-k="${k}" min="${lo}" max="${hi}" step="${st}" value="${v}" style="--p:${(v - lo) / (hi - lo) * 100}%"></label>`); };
  const S = (k, n, o) => sh.push(`<label class="f">${n}<select id="i-${k}" data-k="${k}">${o.map(([v, t]) => `<option value="${esc(v)}" ${v === c[k] ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`), pc = v => Math.round(v * 100) + '%', sec = v => (+v).toFixed(1) + ' s', deg = v => Math.round(v) + '°';
  if (!c) I.innerHTML = `<h2>Project</h2><label class="f">Shape<select id="i-ratio">${Object.keys(RATIOS).map(r => `<option ${r === doc.ratio ? 'selected' : ''} value="${r}">${r} ${{ '9:16': 'Reels, TikTok, Shorts', '4:5': 'Instagram feed', '1:1': 'Square', '16:9': 'YouTube, LinkedIn' }[r]}</option>`).join('')}</select></label><p class="note">Select a clip to change its size, speed, sound, colour and effects.</p><p class="note">Higher layers sit in front. Drag a block up or down to change its layer, or drag its ends to trim it.</p>`;
  else {
    const A = isA(c), M = c.kind === 'media'; sh.push(`<h2 style="overflow-wrap:anywhere">${c.kind === 'text' ? 'Text' : c.kind === 'shape' ? SHAPES[c.shape] : esc(a?.name || 'Missing file')}</h2>`);
    S('lane', 'Track', [...(M && !A ? ['main'] : []), ...(A ? AU : OV).slice(0, shownN(A ? AU : OV) + 1)].map((l, i, q) => [l, laneName(l) + (i === q.length - 1 && !lane(l).length && l !== c.lane && group(l).indexOf(l) >= shownN(group(l)) ? ' (new)' : '')]));
    if (c.kind === 'text') { sh.push(c.cap ? `<label class="f"><span>Words at a time <b>${c.cap.n}</b></span><input type="range" id="i-capn" min="1" max="8" step="1" value="${c.cap.n}" style="--p:${(c.cap.n - 1) / 7 * 100}%"></label><label class="f">Spoken word<input type="color" id="i-caph" value="${esc(c.cap.hi)}"></label>` : `<label class="f">Words<textarea id="i-text" data-k="text" rows="3">${esc(c.text)}</textarea></label>`); S('font', 'Font', Object.keys(FONTS).map(f => [f, f])); S('style', 'Background', [['shadow', 'Soft shadow'], ['outline', 'Outline'], ['box', 'Solid box'], ['none', 'None']]); sh.push(`<div class="row"><label class="f">Text<input type="color" id="i-color" data-k="color" value="${esc(c.color)}"></label><label class="f">Behind<input type="color" id="i-bg" data-k="bg" value="${esc(c.bg)}"></label></div>`); R('size', 'Size', .03, .4, .005, v => Math.round(v * 1000)); }
    if (c.kind === 'shape') { sh.push(`<label class="f">Colour<input type="color" id="i-color" data-k="color" value="${esc(c.color)}"></label>`); if (!['progress', 'timer'].includes(c.shape)) R('w', 'Width', .02, 1.8, .01, pc); R('h', c.shape === 'timer' ? 'Size' : 'Height', .005, 1.8, .005, pc); if (['rect', 'frame'].includes(c.shape)) R('round', 'Rounded corners', 0, 1, .01, pc); }
    if (M && !A) { S('fit', 'Framing', [['fill', 'Fill the frame'], ['fit', 'Show the whole picture']]); R('zoom', 'Size', .1, 4, .01, pc); if (c.lane !== 'main') R('round', 'Rounded corners', 0, 1, .01, pc); }
    if (a?.dur) { R('speed', 'Speed', .25, 4, .05, v => (+v).toFixed(2) + '×'); if (a.hasAudio !== false) R('vol', 'Volume', 0, 1, .01, pc); if (a.peaks && c.lane === 'main') sh.push('<button id="i-sil">Cut silences</button>'); }
    if (!A) { R('op', 'Opacity', 0, 1, .01, pc); R('rot', 'Rotation', -180, 180, 1, deg); } R('fadeIn', 'Fade in', 0, 3, .1, sec); R('fadeOut', 'Fade out', 0, 3, .1, sec);
    if (M && !A && hasFilter) { sh.push('<div class="sec"><h2>Colour</h2>'); for (const [k, n] of [['bright', 'Brightness'], ['contrast', 'Contrast'], ['sat', 'Saturation']]) R('look.' + k, n, 0, 2, .01, pc); sh.push('</div>'); }
    if (c.lane !== 'main' && !c.cap) { const l = c.link || footage(c.start + .001); if (l) sh.push(`<button id="i-pin" class="${c.link ? 'ghost' : ''}">${icon('pin', 15)}${c.link ? `Unpin${l.w ? ` from “${esc(l.w)}”` : ''}` : l.w ? `Pin to “${esc(l.w)}”` : 'Pin to this frame'}</button>`); }
    if (!A) { sh.push('<div class="sec"><h2>Effects</h2>'); c.fx.forEach((f, i) => sh.push(`<div class="fxi"><div><span>${esc(f.def.name)}</span><button data-rm="${i}" aria-label="Remove ${esc(f.def.name)}">${icon('x', 15)}</button></div><label class="f"><span>Strength <b>${pc(f.amt)}</b></span><input type="range" id="i-fx${i}" data-fx="${i}" min="0" max="2" step=".05" value="${f.amt}" style="--p:${f.amt * 50}%"></label></div>`)); sh.push(`<button id="i-addfx">${icon('spark', 16)}Add effect</button><button id="i-savefx" class="ghost">Save this look as an effect</button></div>`); }
    I.innerHTML = sh.join('');
  }
  I.querySelectorAll('[data-k],[data-fx]').forEach(e => {
    const put = () => { const k = e.dataset.k, v = e.type === 'range' ? +e.value : e.value; if (e.type === 'range') e.style.setProperty('--p', (v - e.min) / (e.max - e.min) * 100 + '%'); if (e.dataset.fx) { c.fx[e.dataset.fx].amt = v; e.parentNode.querySelector('b').textContent = pc(v); } else { k.startsWith('look.') ? c.look[k.slice(5)] = v : c[k] = v; if (fs[k]) e.parentNode.querySelector('b').textContent = fs[k](v); } };
    if (e.dataset.k === 'lane') { e.onchange = () => { const m = c.lane === 'main', t = c.start; doc.clips = doc.clips.filter(k => k !== c); c.lane = e.value; c.start = t; doc.clips.push(c); if (m) { c.fit = 'fit'; c.zoom = Math.min(c.zoom, .5); } else if (c.lane === 'main') Object.assign(c, { zoom: 1, x: 0, y: 0, fit: 'fill' }); settle(c); commit(); }; return; }
    e.oninput = () => { editing = true; put(); if (e.dataset.k === 'speed' && c.lane !== 'main') settle(c); layout(); timeline(); invalidate(); }; e.onchange = () => { editing = true; commit(); editing = false; };
  });
  I.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { c.fx.splice(b.dataset.rm, 1); commit(); });
  const go = (i, f) => { if ($(i)) $(i).onclick = f; };
  if ($('i-capn')) { $('i-capn').onchange = e => { c.cap.n = +e.target.value; commit(); }; $('i-caph').onchange = e => { c.cap.hi = e.target.value; commit(); }; }
  if ($('i-ratio')) $('i-ratio').onchange = e => { doc.ratio = e.target.value; commit(); };
  go('i-addfx', () => { view('effects'); }); go('i-sil', () => silence(c)); go('i-pin', () => { if (c.link) delete c.link; else pinTo(c, 'start', footage(c.start + .001)); commit(); toast(c.link ? 'Pinned. It moves with that moment when you cut.' : 'Unpinned'); });
  go('i-savefx', () => { const b = {}, keys = [], tx = c.kind !== 'media'; for (const p in c.look) if (c.look[p] !== PROPS[p][1]) b[p] = c.look[p]; for (const f of c.fx) { const s = (p, v) => PROPS[p][1] + (v - PROPS[p][1]) * f.amt; for (const p in f.def.base) b[p] = ['scale', 'bright', 'contrast', 'sat', 'opacity'].includes(p) ? (b[p] ?? 1) * s(p, f.def.base[p]) : (b[p] ?? 0) + s(p, f.def.base[p]); for (const k of f.def.keys) keys.push('wave' in k ? { ...k, wave: k.wave * f.amt } : { ...k, from: s(k.p, k.from), to: s(k.p, k.to) }); }
    if (c.fadeIn) keys.push({ p: 'opacity', at: 'in', from: 0, to: 1, dur: c.fadeIn, ease: 'linear' }); if (c.fadeOut) keys.push({ p: 'opacity', at: 'out', from: 1, to: 0, dur: c.fadeOut, ease: 'linear' });
    if (!keys.length && !Object.keys(b).length) return toast('Change the colour or add an effect first'); fxEdit({ name: '', cat: tx ? 'Text' : 'Look', on: tx ? 'text' : 'clip', base: b, keys }); });
}
// Drag on the preview to move the selected thing; drag a corner to resize it.
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect(), k = cv.width / r.width, at = v => [(v.clientX - r.left) * k, (v.clientY - r.top) * k], [x, y] = at(e), sb = boxes.find(b => b.id === sel), grab = sb && corners(sb).some(([p, q]) => Math.hypot(p - x, q - y) < 22 * Math.max(1, k * .8));
  const h = grab ? sb : [...boxes].reverse().find(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h); if (!h) { sel = null; return refresh(); }
  if (sel !== h.id) { sel = h.id; refresh(); } const c = cur(), o = copy(c), X = h.x + h.w / 2, Y = h.y + h.h / 2, d0 = Math.max(12, Math.hypot(x - X, y - Y)); let mv = false;
  drag(e, v => {
    const [p, q] = at(v); if (!mv && Math.hypot(p - x, q - y) < 7) return; mv = true;
    if (grab) { const f = Math.hypot(p - X, q - Y) / d0; if (c.kind === 'text') c.size = cl(o.size * f, .02, .6); else c.zoom = cl(o.zoom * f, .05, 6); }
    else { c.x = o.x + (p - x) / cv.width; c.y = o.y + (q - y) / cv.height; if (Math.abs(c.x) < .015) c.x = 0; if (Math.abs(c.y) < .015) c.y = 0; } invalidate();
  }, () => { if (mv) commit(); });
});
$('tc').addEventListener('dblclick', e => { if (e.target.closest('.clip')) pane('settings', true); }); cv.addEventListener('dblclick', () => { if (cur()) pane('settings', true); });
/* ---------- silence cutting ---------- */
function silence(c) {
  const P = assets.get(c.a).peaks.slice(Math.floor(c.in * 100), Math.ceil(c.out * 100)), s = [...P].map(v => 20 * Math.log10(v + 1e-5)).sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))] ?? -60, th = Math.round(q(.1) + (q(.9) - q(.1)) * .35);
  dialog(`<form><h2>Cut silences</h2><p>Removes the quiet gaps in this clip. You can undo it.</p><label class="f"><span>Counts as silence below <b id="s-tv"></b></span><input type="range" id="s-t" min="-80" max="-10" value="${cl(th, -80, -10)}"></label><label class="f"><span>Only gaps longer than <b id="s-gv"></b></span><input type="range" id="s-g" min=".2" max="2" step=".05" value=".5"></label><p id="s-r"></p><div class="row"><button class="pri" id="s-ok">Cut</button><button type="button" class="ghost" id="d-x">Cancel</button></div></form>`);
  let keep = []; const calc = () => {
    const t = 10 ** (+$('s-t').value / 20), g = +$('s-g').value, pad = .08, L = c.out - c.in, cuts = []; let a = -1; $('s-tv').textContent = $('s-t').value + ' dB'; $('s-gv').textContent = g.toFixed(2) + ' s';
    for (let i = 0; i <= P.length; i++) { if (i < P.length && P[i] < t) { if (a < 0) a = i; } else if (a >= 0) { if ((i - a) / 100 >= g) cuts.push([a ? a / 100 + pad : 0, i >= P.length ? L : i / 100 - pad]); a = -1; } }
    keep = []; let p = 0; for (const [x, y] of cuts) { if (x - p > .06) keep.push([p, x]); p = y; } if (L - p > .06) keep.push([p, L]);
    const cut = L - keep.reduce((s, [x, y]) => s + y - x, 0); $('s-r').textContent = cuts.length ? `${cuts.length} ${cuts.length > 1 ? 'gaps' : 'gap'}, ${cut.toFixed(1)} s removed` : 'No gaps found at this level'; $('s-ok').disabled = !cuts.length || !keep.length;
  };
  $('s-t').oninput = $('s-g').oninput = calc; calc();
  $('dlg').firstChild.onsubmit = e => { e.preventDefault(); const i = doc.clips.indexOf(c); doc.clips.splice(i, 1, ...keep.map(([x, y], n) => ({ ...copy(c), id: uid(), in: c.in + x, out: c.in + y, fadeIn: n ? 0 : c.fadeIn, fadeOut: n === keep.length - 1 ? c.fadeOut : 0 }))); sel = null; $('dlg').close(); commit(); };
}
function dialog(h) { $('dlg').innerHTML = h; if (!$('dlg').open) $('dlg').showModal(); if ($('d-x')) $('d-x').onclick = () => $('dlg').close(); }

/* ---------- export ---------- */
let exporting = false, dl = null; const useDl = window.claude?.use ? window.claude.use('downloads').then(d => dl = d).catch(() => null) : Promise.resolve(null);
async function saveFile(name, data) {
  await Promise.race([useDl, new Promise(r => setTimeout(r, 5000))]);
  if (dl) { try { await dl.save({ filename: name, data }); toast('Saved'); } catch (e) { toast(e.code === 'declined' ? 'Not saved' : e.code === 'host_unavailable' ? 'This app can’t save files. Open the editor in a browser.' : e.code === 'too_large' ? 'Too large to save here. Try 720p.' : 'Couldn’t save the file. Try again.'); } return; }
  if (window.claude) return toast('Saving isn’t available in this view'); const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = name; a.click();
}
// Changes length without changing pitch (overlap-add with best-match alignment).
function stretch(chs, sp, sr) {
  const N = Math.round(sr * .06) & ~1, hop = N / 2, S = Math.round(sr * .012), n = chs[0].length, L = Math.max(1, Math.floor(n / sp)), out = chs.map(() => new Float32Array(L + N)), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), m = chs[0]; let prev = 0;
  for (let o = 0; o < L; o += hop) {
    let p = Math.round(o * sp); if (o) { let best = -1e9, bp = p; const tgt = prev + hop; for (let d = -S; d <= S; d += 8) { const q = p + d; if (q < 0 || q + hop >= n || tgt + hop >= n) continue; let s = 0; for (let i = 0; i < hop; i += 12) s += m[q + i] * m[tgt + i]; if (s > best) { best = s; bp = q; } } p = bp; } prev = p;
    chs.forEach((c, k) => { for (let i = 0; i < N && p + i < n; i++) out[k][o + i] += c[p + i] * (o === 0 && i < hop ? 1 : win[i]); });
  }
  return out.map(o => o.subarray(0, L));
}
async function mixAudio(mb, D, off) {
  const list = doc.clips.filter(c => c.vol > 0 && !doc.off[c.lane] && assets.get(c.a)?.dur && assets.get(c.a).hasAudio !== false && c.start < D); if (!list.length) return null;
  const SR = 48000, ac = new OfflineAudioContext(2, Math.ceil(D * SR), SR), full = new Map(); let any = 0;
  for (const c of list) {
    if (off()) return null; const a = assets.get(c.a); await a.ready; let chs, sr;
    if (a.at) {
      for await (const { buffer: b, timestamp: t } of new mb.AudioBufferSink(a.at).buffers(c.in, c.out)) {
        sr ||= b.sampleRate; const n = Math.ceil((c.out - c.in) * sr); chs ||= [new Float32Array(n), new Float32Array(n)]; const at = Math.round((t - c.in) * sr), s0 = Math.max(0, -at);
        for (const k of [0, 1]) { const d = b.getChannelData(Math.min(k, b.numberOfChannels - 1)); const e = Math.min(d.length, n - at); if (e > s0) chs[k].set(d.subarray(s0, e), at + s0); }
      }
    } else { try { if (!full.has(a.id)) full.set(a.id, await ac.decodeAudioData(await a.file.arrayBuffer())); const b = full.get(a.id); sr = b.sampleRate; chs = [0, 1].map(k => b.getChannelData(Math.min(k, b.numberOfChannels - 1)).slice(c.in * sr, c.out * sr)); } catch { if (a.hasAudio) throw Error(`The sound in ${a.name} can’t be read in this browser. Mute that clip or convert it to MP4.`); continue; } }
    if (!chs?.[0].length) continue; if (Math.abs(c.speed - 1) > .001) chs = stretch(chs, c.speed, sr);
    const b = ac.createBuffer(2, chs[0].length, sr); chs.forEach((d, k) => b.copyToChannel(d, k)); const s = ac.createBufferSource(), g = ac.createGain(), S = c.start, E = end(c), v = c.vol; s.buffer = b; s.connect(g).connect(ac.destination);
    const fi = Math.max(.004, c.fadeIn), fo = Math.max(.004, c.fadeOut), m = Math.min(S + fi, E - .004), m2 = Math.max(m, E - fo); g.gain.setValueAtTime(0, S); g.gain.linearRampToValueAtTime(v, m); g.gain.setValueAtTime(v, m2); g.gain.linearRampToValueAtTime(0, E); s.start(S); s.stop(E); any++;
  }
  return any ? ac.startRendering() : null;
}
async function render(short, fps, prog, off) {
  const mb = await media(), [p, q] = RATIOS[doc.ratio], k = short / Math.min(p, q), W = Math.round(p * k / 2) * 2, H = Math.round(q * k / 2) * 2, D = total(), n = Math.max(1, Math.round(D * fps)), bitrate = Math.round(W * H * fps * .13);
  for (const c of doc.clips) if (c.a && !assets.has(c.a)) throw Error('A clip on the timeline is missing its file.');
  await Promise.all(doc.clips.map(c => assets.get(c.a)?.ready));
  if (!('VideoEncoder' in window)) throw Error('This browser can’t make videos. Use a recent Chrome, Edge or Safari.');
  const codec = await mb.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate }); if (!codec) throw Error('This device can’t encode at this size. Try 720p.');
  prog(0, 'Mixing sound'); const mix = await mixAudio(mb, D, off); if (off()) return;
  const C = document.createElement('canvas'); C.width = W; C.height = H; const x = C.getContext('2d'), out = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() }), vs = new mb.CanvasSource(C, { codec, bitrate, keyFrameInterval: 2 });
  out.addVideoTrack(vs, { frameRate: fps }); let as;
  if (mix) { const ac = await mb.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 }); if (!ac) throw Error('This browser can’t encode sound. Use a recent Chrome, Edge or Safari.'); as = new mb.AudioBufferSource({ codec: ac, bitrate: 192000 }); out.addAudioTrack(as); }
  await out.start(); if (as) { const S = 48000 * 5; for (let i = 0; i < mix.length; i += S) { const l = Math.min(S, mix.length - i), b = new AudioBuffer({ numberOfChannels: 2, length: l, sampleRate: 48000 }); for (const k of [0, 1]) b.copyToChannel(mix.getChannelData(k).subarray(i, i + l), k); await as.add(b); } as.close(); }
  const open = new Map(), times = Array.from({ length: n }, (_, i) => i / fps), src = (c, t) => c.in + (t - c.start) * c.speed;
  try {
    for (let i = 0; i < n; i++) {
      if (off()) { await out.cancel(); return; } const t = times[i], pics = new Map();
      for (const c of doc.clips) {
        const a = assets.get(c.a); if (!a || a.kind !== 'video' || isA(c) || c.lane !== 'main' && doc.off[c.lane]) continue; if (!on(c, t)) { if (open.has(c.id)) { open.get(c.id).end?.(); open.delete(c.id); } continue; }
        if (!open.has(c.id)) {
          if (a.vt) { const w = Math.max(a.w, a.h) > 1920 ? { width: Math.round(a.w * 1920 / Math.max(a.w, a.h)) } : {}, it = new mb.CanvasSink(a.vt, { poolSize: 3, ...w }).canvasesAtTimestamps(times.filter(t => on(c, t)).map(t => cl(src(c, t), a.v0, Math.max(a.v0, c.out - .001)))); let l = null; open.set(c.id, { next: async () => { const r = await it.next(); if (r.value) l = r.value.canvas; return l; }, end: () => it.return?.() }); }
          else { const e = document.createElement('video'); e.muted = true; e.playsInline = true; e.src = a.url; await once(e, 'loadeddata'); open.set(c.id, { next: async s => { if (Math.abs(e.currentTime - s) > .001) { e.currentTime = Math.min(s, a.dur - .02); await once(e, 'seeked'); } return e; }, end: () => { e.removeAttribute('src'); e.load(); } }); }
        }
        pics.set(c.id, await open.get(c.id).next(src(c, t)));
      }
      draw(x, W, H, t, (c, a, s) => still(a, s) || pics.get(c.id)); await vs.add(t, 1 / fps); if (i % 5 === 0) { prog(i / n, 'Making video'); await new Promise(r => setTimeout(r)); }
    }
  } finally { for (const o of open.values()) o.end?.(); }
  prog(1, 'Finishing'); vs.close(); await out.finalize(); return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), codec };
}
function exportPane() {
  stop(); $('pe').innerHTML = `<form><p class="note">${fmt(total())} long, ${doc.ratio}. It’s made on this device, so keep this page open until it finishes.</p><div class="row"><label class="f">Quality<select id="x-q"><option value="1080">1080p</option><option value="720">720p, faster</option></select></label><label class="f">Frames per second<select id="x-f"><option>30</option><option>24</option><option>60</option></select></label></div><div class="row"><button class="pri">Make MP4</button></div></form>`;
  $('pe').firstChild.onsubmit = async e => {
    e.preventDefault(); const q = +$('x-q').value, f = +$('x-f').value; let off = false; exporting = true; const was = performance.now();
    dialog('<div><h2 id="x-s">Starting</h2><div class="bigp"><i id="x-p"></i></div><p id="x-e"></p><div><button id="d-x">Cancel</button></div></div>'); const cancel = () => { off = true; }; $('dlg').addEventListener('close', cancel, { once: true });
    try {
      const r = await render(q, f, (p, s) => { if (!$('x-p')) return; $('x-p').style.width = p * 100 + '%'; $('x-s').textContent = s; const el = (performance.now() - was) / 1000; if (p > .08) $('x-e').textContent = `About ${Math.ceil(el / p * (1 - p))} s left`; }, () => off); exporting = false; invalidate(); if (!r) return toast('Export cancelled');
      $('dlg').removeEventListener('close', cancel); const u = URL.createObjectURL(r.blob); window.__out = r.blob; dialog(`<div><h2>Your video is ready</h2><video controls playsinline src="${u}"></video><p>${mbs(r.blob.size)}${['avc', 'hevc'].includes(r.codec) ? '' : '. This browser used the ' + esc(r.codec.toUpperCase()) + ' format, which some apps reject. Chrome or Safari on a computer gives the most compatible file.'}</p><div class="row"><button class="pri" id="x-save">Save video</button><button class="ghost" id="d-x">Close</button></div></div>`);
      $('x-save').onclick = () => saveFile((doc.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'video') + '.mp4', r.blob); $('dlg').addEventListener('close', () => { $('dlg').innerHTML = ''; URL.revokeObjectURL(u); }, { once: true });
    } catch (err) { exporting = false; invalidate(); if (off) return; dialog(`<div><h2>The export stopped</h2><p>${esc(err.message || 'Something went wrong.')}</p><p>Your project is unchanged.</p><div><button class="ghost" id="d-x">Close</button></div></div>`); }
  };
}

/* ---------- saved projects (this browser only) ---------- */
let idbP; const idb = () => idbP ||= new Promise((y, n) => { const r = indexedDB.open('video-editor', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('files', { keyPath: 'key' }); }; r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
const tx = async (m, f) => { const d = await idb(); return new Promise((y, n) => { const t = d.transaction(['projects', 'files'], m), r = f(t.objectStore('projects'), t.objectStore('files')); t.oncomplete = () => y(r?.result); t.onerror = t.onabort = () => n(t.error); }); };
// Every change saves by itself about a second later: into the project folder when one is open, otherwise with its media in this browser.
let queue = Promise.resolve(); const save = () => queue = queue.then(F.disk.mode === 'desk' ? saveFolder : saveHere);
async function saveHere() {
  if (isSample() || !doc.clips.length && !doc.media.length && !savedId) return; const id = savedId || uid(), used = [...new Set([...doc.media, ...doc.clips.map(c => c.a)].filter(Boolean))].map(i => assets.get(i)).filter(a => a?.file), was = JSON.stringify(doc);
  saving = true; status(); try {
    const have = new Set(await tx('readonly', (p, f) => f.getAllKeys())); await tx('readwrite', (p, f) => { for (const a of used) { const key = id + '/' + a.id; if (!have.has(key)) f.put({ key, id: a.id, name: a.name, file: a.file }); }
      p.put({ id, name: doc.name, updated: Date.now(), doc: copy(doc), files: [...used.map(a => a.id), ...Object.keys(lost)], paths: paths(), size: used.reduce((s, a) => s + a.file.size, 0) }); });
    const gone = [...have].filter(k => k.startsWith(id + '/') && !lost[k.slice(id.length + 1)] && !used.some(a => k === id + '/' + a.id) && !undo.length); if (gone.length) await tx('readwrite', (p, f) => gone.forEach(k => { f.delete(k); })); remember(id); if (savedId !== id) named(id); drop('draft'); dirty = was !== last; sick = ''; navigator.storage?.persist?.();
  } catch (e) { sick = e?.name === 'QuotaExceededError' ? 'This browser is out of space. Delete an old project, or work from a folder.' : 'This browser couldn’t keep the project. Work from a folder, or save the project file.'; toast(sick); }
  saving = false; status();
}
function named(id) { AI?.rekey(id); savedId = id; dropLog('draft'); keepLog(); if (document.body.dataset.pane === 'projects') projectsPane(); }
let sT; function autosave() { clearTimeout(sT); if (!isSample()) sT = setTimeout(save, 900); }
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty && !isSample()) { clearTimeout(sT); save(); } });

/* ---------- project folder ---------- */
// 05_main/project.json holds the whole timeline and points at its media by path inside the folder, so the folder can sit in OneDrive and open anywhere.
let lost = {}, wrote = '', mtime = 0, lastFolder = ''; const paths = () => ({ ...Object.fromEntries(Object.entries(lost).map(([i, f]) => [i, f.path])), ...Object.fromEntries([...assets.values()].filter(a => a.path).map(a => [a.id, a.path])) }), ROOTS = 'ved-folders', roots = () => { try { return JSON.parse(localStorage.getItem(ROOTS)) || []; } catch { return []; } }, setRoots = L => { try { localStorage.setItem(ROOTS, JSON.stringify(L.slice(0, 6))); } catch { } };
function projectFile() { const used = new Set([...doc.media, ...doc.clips.map(c => c.a)]); return JSON.stringify({ app: 'video-editor', format: 1, id: savedId || uid(), name: doc.name, saved: new Date().toISOString(), files: { ...lost, ...Object.fromEntries([...assets.values()].filter(a => a.file && used.has(a.id)).map(a => [a.id, { path: a.path || F.stageFor(a.kind) + '/' + a.name, kind: a.kind, size: a.file.size, seconds: a.dur ?? null }])) }, doc, history: log }, null, 1); }
async function saveFolder() {
  if (!F.disk.root || isSample()) return; const was = JSON.stringify(doc); saving = true; status(); try {
    if (!savedId) named(uid()); const T0 = await F.scanOne(F.PROJECT); if (T0 && mtime && Math.abs(T0.mtimeMs - mtime) > 5) { const now = await F.text(F.PROJECT); if (now !== wrote) { saving = false; return clash(now); } }
    const j = projectFile(); await F.put(F.PROJECT, j); wrote = j; mtime = (await F.scanOne(F.PROJECT)).mtimeMs; if (!F.find(F.PROJECT)) { await F.scan(); sideKey = ''; side(); } dirty = was !== last; sick = '';
  } catch (e) { sick = `Couldn’t save to the folder: ${say(e)}`; toast(sick); } saving = false; status();
}
const say = e => { const m = String(e?.message || e); return /^EPERM/.test(m) ? 'access isn’t allowed. Press Allow access in Media.' : /^ENOENT/.test(m) ? 'it isn’t there any more.' : /^ENOSPC/.test(m) ? 'the disk is full.' : m.replace(/^[A-Z]+: /, '').slice(0, 140); };
let clashing = false, denied = false; function clash(now) { if (clashing) return; clashing = true; status(); dialog(`<div><h2>This project changed somewhere else</h2><p>Another computer, or another window, saved ${esc(F.PROJECT)} after you opened it here.</p><div class="row"><button class="pri" id="c-t">Open that version</button><button id="c-m">Keep mine</button></div><p class="note">The one you don’t choose is kept beside it in 05_main.</p></div>`); $('dlg').addEventListener('cancel', e => clashing && e.preventDefault()); const end = async (mine) => { $('dlg').close(); const d = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-'); try { await F.put(`05_main/project ${d} ${mine ? 'other' : 'mine'}.json`, mine ? now : projectFile()); clashing = false; if (mine) { mtime = 0; await save(); } else { dirty = false; await openFolder(F.disk.root); } } catch (e) { clashing = false; toast(say(e)); } }; $('c-t').onclick = () => end(false); $('c-m').onclick = () => end(true); }
// Opens the project in the current folder: reads the project file, then loads each file it uses.
async function loadFolder() {
  let j = null; const t = await F.text(F.PROJECT); if (t) try { j = JSON.parse(t); if (j.app !== 'video-editor' || !Array.isArray(j.doc?.clips)) throw 0; } catch { throw Error('05_main/project.json isn’t a project this editor can read. It was left as it is.'); }
  const miss = {}, desk = F.disk.mode === 'desk'; if (!j) { lost = {}; wrote = ''; mtime = 0; reset({ name: F.disk.name, ratio: doc.ratio, media: [], off: {}, clips: [] }, null); remember(null); return 0; }
  const E = Object.entries(j.files || {}); let n = 0; for (const [id, f] of E) { n++; const hit = F.find(f.path) || (L => L.length === 1 ? L[0] : null)(F.disk.files.filter(x => x.name === f.path.split('/').pop() && x.size === f.size)); if (!hit) { miss[id] = f; continue; } if (assets.get(id)?.path === hit.path && assets.get(id).file?.size === hit.size) continue; busy(`Opening ${n} of ${E.length}: ${hit.name}`); try { const a = await loadAsset(await F.read(hit.path, p => busy(`Opening ${n} of ${E.length}: ${hit.name}, ${Math.round(p * 100)}%`)), id, hit.name); a.path = hit.path; } catch { miss[id] = f; } }
  lost = miss; wrote = t; mtime = desk ? (await F.scanOne(F.PROJECT))?.mtimeMs || 0 : 0; if (desk) F.keepCopy(F.PROJECT, '05_main/project.previous.json').catch(() => { }); reset(j.doc, String(j.id || uid())); if (Array.isArray(j.history) && !log.length) { log = j.history.slice(-400); keepLog(); } for (const a of assets.values()) wordsFor(a); return Object.keys(miss).length;
}
const busy = t => { $('busy').hidden = !t; $('busy').textContent = t || ''; };
async function openFolder(root) {
  if (dirty && !isSample()) { clearTimeout(sT); await save(); } stop(); busy('Opening the folder'); const old = !isSample() && F.disk.mode !== 'desk' && doc.clips.length ? { doc: copy(doc), id: savedId } : null; try {
    if (root === undefined) { root = await F.choose(); if (!root) return busy(); } await F.open(root); const has = F.find(F.PROJECT); if (!has && !await arrange(old)) { F.close(); return busy(); } if (has) { if (F.staged() < 5) await F.setUp(); const m = await loadFolder(); if (m) toast(`${m} ${m > 1 ? 'files are' : 'file is'} missing. See Media.`); else toast(`Opened ${F.disk.name}`); } setRoots([root, ...roots().filter(x => x !== root)]); try { localStorage.setItem('ved-folder', root); } catch { } remember(null); fit(); pane('media', true);
  } catch (e) { if (F.disk.mode === 'desk' && !doc.clips.some(c => assets.get(c.a)?.path)) F.close(); denied = /^EPERM/.test(e.message); toast(`Couldn’t open that folder: ${say(e)}`); } busy(); sideKey = ''; side(); status();
}
// First time in a folder: shows what will be made there, and offers to bring the open project along.
function arrange(old) { busy(); return new Promise(ok => { let done = false; const names = F.STAGES.map(([s, n]) => `<li><b>${s}</b> ${n}</li>`).join(''); dialog(`<div><h2>Set up ${esc(F.disk.name)}</h2><p>These folders go inside it. Files already there stay where they are.</p><ul class="st5">${names}</ul><div class="row">${old ? `<button class="pri" id="a-b">Set up and bring “${esc(old.doc.name)}”</button><button id="a-n">Start empty</button>` : '<button class="pri" id="a-n">Set up</button>'}<button class="ghost" id="d-x">Cancel</button></div></div>`); $('dlg').addEventListener('close', () => { if (!done) ok(false); }, { once: true });
  const go = async bring => { done = true; $('dlg').close(); try { busy('Setting up'); await F.setUp(); if (bring) { const L = [...assets.values()].filter(a => a.file && (doc.media.includes(a.id) || doc.clips.some(c => c.a === a.id))); let n = 0; for (const a of L) { busy(`Copying ${++n} of ${L.length}: ${a.name}`); a.path = await F.bring(a.file, F.stageFor(a.kind), a.name); } lost = {}; wrote = ''; mtime = 0; dirty = true; for (const a of L) if (a.words) keepWords(a); await save(); } else { await loadFolder(); await save(); } ok(true); } catch (e) { toast(say(e)); ok(false); } }; if ($('a-b')) $('a-b').onclick = () => go(true); $('a-n').onclick = () => go(false); }); }
// Brings a file from the folder into the project, once.
const coming = new Map(); function fetchIn(path) { const a = [...assets.values()].find(a => a.path === path); if (a) { if (!doc.media.includes(a.id)) { doc.media.push(a.id); commit(); } return Promise.resolve(a); } if (coming.has(path)) return coming.get(path); const p = (async () => { const f = F.find(path); if (!f) throw Error(`There is no ${path}`); busy(`Opening ${f.name}`); try { const id = Object.keys(lost).find(i => lost[i].path === path), a = await loadAsset(await F.read(path, q => busy(`Opening ${f.name}, ${Math.round(q * 100)}%`)), id, f.name); a.path = path; delete lost[a.id]; if (isSample()) { doc = { name: F.disk.name, ratio: doc.ratio, off: {}, media: [], clips: [] }; sel = null; T = 0; } if (!doc.media.includes(a.id)) doc.media.push(a.id); commit(); hearNew(a); return a; } finally { busy(); coming.delete(path); } })(); coming.set(path, p); return p; }
async function shelve(a, made) { if (F.disk.mode !== 'desk' || a.path || !a.file) return; try { busy(`Copying ${a.name} into ${F.stageFor(a.kind, made)}`); a.path = await F.bring(a.file, F.stageFor(a.kind, made), a.name); autosave(); } catch (e) { toast(`Couldn’t copy ${a.name} into the folder: ${say(e)}`); } busy(); sideKey = ''; side(); share(); }
async function rescan() { try { await F.scan(); if (Object.keys(lost).length) { for (const [id, f] of Object.entries(lost)) if (F.find(f.path)) { const a = await loadAsset(await F.read(f.path), id, f.path.split('/').pop()); a.path = f.path; delete lost[id]; } refresh(); } sideKey = ''; side(); share(); } catch (e) { toast(say(e)); } }
async function shift(from, to) { const p = await F.move(from, to); for (const a of assets.values()) if (a.path === from) { a.path = p; a.name = p.split('/').pop(); } for (const f of Object.values(lost)) if (f.path === from) f.path = p; note1(`Moved ${from} to ${p}`); return p; }
const peeks = new Map(); let peeking = 0; function peekAt(f, k) { const key = f.path + f.size; if (peeks.has(key)) { const i = peeks.get(key); if (i) paint(k, i); return; } if (F.disk.mode !== 'desk' || peeking > 1 || f.kind === 'audio' || peeks.size > 150) return; peeking++; peeks.set(key, null); F.peek(f.path).then(i => { if (i) { peeks.set(key, i); paint(k, i); } }).catch(() => { }).finally(() => { peeking--; for (const n of document.querySelectorAll('.mi[data-path]')) { const g = F.find(n.dataset.path); if (g && !peeks.has(g.path + g.size)) { peekAt(g, n.firstChild); break; } } }); }
const paint = (k, i) => { const x = k.getContext('2d'), z = Math.max(k.width / i.naturalWidth, k.height / i.naturalHeight); x.drawImage(i, (k.width - i.naturalWidth * z) / 2, (k.height - i.naturalHeight * z) / 2, i.naturalWidth * z, i.naturalHeight * z); };
let shut = new Set(['05_main']);
// The media menu as the folder itself: one section a stage, with its files.
function folderBar() { const d = F.disk; if (!d.mode) return (denied ? '<button id="fo-ask">Allow access</button>' : '') + (d.can || d.install === 'available' || d.install === 'installed' ? `<button class="fo" id="fo-open">${icon('folder', 18)}<span><b>Work from a folder</b><small>${d.can ? 'OneDrive or any folder on this computer' : 'Install the editor as an app to use your own folders'}</small></span></button>` : `<button class="fo" id="fo-pick">${icon('folder', 18)}<span><b>Open a project folder</b><small>Read only here. To save into it, install the editor from the Claude desktop app.</small></span></button>`); return `<div class="fo on">${icon('folder', 18)}<span><b>${esc(d.name)}</b><small>${d.mode === 'desk' ? 'Saves here by itself' : 'Read only in a browser'}</small></span>${d.mode === 'desk' ? `<button class="ib" id="fo-show" data-tip="Show in Finder" aria-label="Show in Finder">${icon('out', 14)}</button>` : ''}${d.mode === 'desk' ? `<button class="ib" id="fo-re" data-tip="Look for new files" aria-label="Look for new files">${icon('refresh', 16)}</button>` : ''}</div>${sick && /allowed/.test(sick) ? '<button id="fo-ask">Allow access</button>' : ''}${Object.keys(lost).length ? `<p class="note gone">Missing: ${Object.values(lost).map(f => esc(f.path)).join(', ')}. Put ${Object.keys(lost).length > 1 ? 'them' : 'it'} back, then press refresh.</p>` : ''}`; }
function folderTiles(tile) { const by = new Map([...assets.values()].filter(a => a.path).map(a => [a.path, a])), L = F.disk.files, extra = [...new Set(L.map(f => f.stage))].filter(s => !F.STAGES.some(([k]) => k === s)), loose = doc.media.map(i => assets.get(i)).filter(a => a && !a.path); return [...F.STAGES, ...extra.map(s => [s, s ? '' : 'Loose files'])].map(([s, n]) => { const G = L.filter(f => f.stage === s); if (!G.length && !F.STAGES.some(([k]) => k === s)) return ''; let dir = s; return `<details class="stg" data-s="${esc(s)}" ${shut.has(s) || !G.length ? '' : 'open'}><summary>${esc(s || n)}${s && n ? `<small>${n}</small>` : ''}<i>${G.length}</i></summary><div class="grid">${G.map(f => { const h = f.dir !== dir ? `<h4>${esc(f.dir.slice(s.length + 1) || s)}</h4>` : ''; dir = f.dir; const a = by.get(f.path); return h + (a ? tile(a) : f.kind === 'file' ? `<div class="ff" title="${esc(f.path)}">${esc(f.name)}</div>` : `<div class="mi raw" data-path="${esc(f.path)}"><canvas width="264" height="156"></canvas><span class="du">${icon(f.kind === 'audio' ? 'music' : f.kind === 'image' ? 'image' : 'film', 13)}${mbs(f.size)}</span><button class="ad" aria-label="Add ${esc(f.name)} to a track">${icon('plus', 17)}</button><button class="nm" title="${esc(f.path)}">${esc(f.name)}</button></div>`); }).join('') || '<p class="note">Empty</p>'}</div></details>`; }).join('') + (loose.length ? `<details class="stg" open><summary>Not in the folder<i>${loose.length}</i></summary><div class="grid">${loose.map(tile).join('')}</div></details>` : ''); }
async function startFolder() { await F.start(); sideKey = ''; side(); if (document.body.dataset.pane === 'projects') projectsPane(); let last0 = ''; try { last0 = localStorage.getItem('ved-folder') || ''; } catch { } if (last0 && F.disk.can && await F.allowed() && !undo.length) await openFolder(last0); }
$('dir').onchange = async e => { const L = [...e.target.files]; e.target.value = ''; if (!L.length) return; if (dirty && !isSample()) await save(); stop(); busy('Opening the folder'); try { await F.openPicked(L); const has = F.find(F.PROJECT); if (has) { const j = JSON.parse(await F.text(F.PROJECT)), here = await tx('readonly', p => p.get(String(j.id))).catch(() => null), newer = here && here.updated > Date.parse(j.saved) + 5000; if (newer && !await ask2('This browser has a newer copy', `The project file in the folder was saved ${new Date(j.saved).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}. This browser saved it later.`, 'Open the folder’s copy', 'Open the newer copy')) { await openSaved(here); } else { const m = await loadFolder(); dirty = true; autosave(); toast(m ? `${m} ${m > 1 ? 'files are' : 'file is'} missing. See Media.` : `Opened ${F.disk.name}`); } } else { toast('No project file in 05_main yet, so here are the folder’s files'); if (isSample()) { reset({ name: F.disk.name, ratio: doc.ratio, media: [], off: {}, clips: [] }, null); } } fit(); pane('media', true); } catch (x) { F.close(); toast(`Couldn’t open that folder: ${say(x)}`); } busy(); sideKey = ''; side(); };
const ask2 = (h, p, y, n) => new Promise(ok => { let v = false; dialog(`<div><h2>${esc(h)}</h2><p>${esc(p)}</p><div class="row"><button class="pri" id="q-n">${esc(n)}</button><button id="q-y">${esc(y)}</button></div></div>`); $('q-y').onclick = () => { v = true; $('dlg').close(); }; $('q-n').onclick = () => $('dlg').close(); $('dlg').addEventListener('close', () => ok(v), { once: true }); });

const remember = id => { try { id ? localStorage.setItem('ved-last', id) : localStorage.removeItem('ved-last'); } catch { } }, drop = id => tx('readwrite', (p, f) => { p.delete(id); f.delete(IDBKeyRange.bound(id + '/', id + '/\uffff')); }).catch(() => { });
async function openSaved(p) { let bad = 0; for (const f of p.files) if (!assets.has(f)) try { const r = await tx('readonly', (_, s) => s.get(p.id + '/' + f)); await loadAsset(r.file, r.id, r.name); } catch { bad++; } const d = p.id === 'draft'; for (const [i, q] of Object.entries(p.paths || {})) if (assets.has(i)) assets.get(i).path = F.disk.mode ? q : undefined; lost = {}; reset(p.doc, d ? null : p.id); if (d) { dirty = true; autosave(); } else drop('draft'); if (!d) remember(p.id); if (bad) toast(`${bad} file${bad > 1 ? 's' : ''} couldn’t be opened`); return bad; }
async function resume() { try { const id = localStorage.getItem('ved-last'), p = id && await tx('readonly', s => s.get(id)); if (!p) return; if (isSample() && !undo.length && !await openSaved(p)) toast('Picked up where you left off'); } catch { } }
function logPane() {
  const B = $('p-log'); if (!B || isSample()) return; if (B.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; const M = doc.marks || [], open = [...B.querySelectorAll('details')].map(d => d.open), E = [...log].reverse();
  B.innerHTML = `<details class="log" ${open[0] === false ? '' : 'open'}><summary>Highlights (${M.length})</summary><ol>${M.map(m => `<li class="mk"><button data-t="${m.t}">${fmt(m.t)}</button><input type="text" data-m="${esc(m.id)}" maxlength="140" placeholder="What happens here?" aria-label="Note for ${fmt(m.t)}" value="${esc(m.note)}"></li>`).join('') || '<li><small>Press the star, or M, to mark a moment.</small></li>'}</ol></details><details class="log" ${open[1] ? 'open' : ''}><summary>Edit history (${log.length})</summary><ol>${E.slice(0, 100).map(e => `<li>${esc(e.what)}<small>${e.by === 'Claude' ? 'Claude' : 'You'}, ${new Date(e.t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></li>`).join('') || '<li><small>Your edits are listed here as you make them.</small></li>'}</ol></details>`;
  B.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { grow(false); seek(+b.dataset.t); }); B.querySelectorAll('[data-m]').forEach(i => i.onchange = () => { const m = doc.marks.find(m => m.id === i.dataset.m); if (m) { m.note = i.value.trim(); commit(); } });
}
async function projectsPane() {
  let list = [], est = {}; try { list = (await tx('readonly', p => p.getAll())).filter(p => p.id !== 'draft').sort((a, b) => b.updated - a.updated); est = await navigator.storage?.estimate?.() || {}; } catch { }
  const P = $('pp'); P.innerHTML = `<label class="f phn">Project name<input type="text" id="p-name" maxlength="60" value="${esc(doc.name)}"></label><div id="p-log"></div><div class="row"><button id="p-new" class="pri">New project</button>${F.disk.can ? `<button id="p-fo">${icon('folder', 15)}Open folder</button>` : ''}<button class="ghost" id="p-file">Save project file</button></div>${F.disk.can ? roots().map(q => `<div class="pj"><div>${esc(q.split('/').pop())}<small>${esc(q)}${F.disk.root === q ? ', open now' : ''}</small></div><button data-r="${esc(q)}">Open</button></div>`).join('') : ''}${list.map(p => `<div class="pj"><div>${esc(p.name)}<small>${new Date(p.updated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}, ${mbs(p.size)}${p.id === savedId ? ', open now' : ''}</small></div><button data-o="${esc(p.id)}">Open</button><button class="ghost" data-d="${esc(p.id)}">Delete</button></div>`).join('') || ''}<p class="note">${F.disk.mode === 'desk' ? `This project saves into ${esc(F.disk.name)}/05_main by itself.` : 'Projects save by themselves in this browser, with their media, on this device only.'}${est.quota ? ` Using ${mbs(est.usage || 0)}, about ${mbs(est.quota - est.usage)} free.` : ''}</p><p class="note">Claude can read your timeline and file names to suggest edits. It gets stills only when you attach them, and never your footage.</p>`; logPane(); $('p-name').onchange = e => { doc.name = e.target.value.trim() || 'Untitled'; commit(); };
  const settle1 = async () => { clearTimeout(sT); if (dirty && !isSample()) await save(); if (F.disk.mode) { F.close(); for (const a of assets.values()) delete a.path; try { localStorage.removeItem('ved-folder'); } catch { } } lost = {}; sick = ''; }; if ($('p-fo')) $('p-fo').onclick = () => openFolder(); P.querySelectorAll('[data-r]').forEach(b => b.onclick = () => openFolder(b.dataset.r)); $('p-file').onclick = () => { if (isSample()) return toast('Start a project first'); saveFile('project.json', projectFile()); };
  $('p-new').onclick = async () => { await settle1(); reset({ name: 'New project', ratio: doc.ratio, media: [], off: {}, clips: [] }, null); drop('draft'); dropLog('draft'); log = []; remember(null); pane('edit'); };
  P.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
    await settle1(); const p = list.find(p => p.id === b.dataset.o); b.textContent = 'Opening…'; const bad = await openSaved(p); pane('edit'); if (bad) toast(`${bad} file${bad > 1 ? 's' : ''} couldn’t be opened`);
  });
  P.querySelectorAll('[data-d]').forEach(b => hold(b, async () => { const p = list.find(p => p.id === b.dataset.d); clearTimeout(sT); await tx('readwrite', (ps, f) => { dropLog(p.id); ps.delete(p.id); for (const x of p.files) { f.delete(p.id + '/' + x); f.delete('words/' + x); } f.delete(IDBKeyRange.bound(p.id + '/', p.id + '/\uffff')); }); if (savedId === p.id && F.disk.mode !== 'desk') { savedId = null; dirty = false; remember(null); reset({ name: 'New project', ratio: doc.ratio, media: [], off: {}, clips: [] }, null); } projectsPane(); }));
}
function reset(d, id) { stop(); doc = migrate(d); savedId = id; sel = null; T = 0; undo = []; redo = []; layout(); last = JSON.stringify(doc); dirty = false; const used = new Set([...doc.media, ...doc.clips.map(c => c.a)]); for (const [k, a] of assets) if (a.file && !used.has(k)) { URL.revokeObjectURL(a.url); a.input?.dispose?.(); assets.delete(k); } openLog(logKey()); rev++; share(); refresh(); fit(); AI?.load(savedId || 'draft'); }


/* ---------- words ---------- */
// Transcripts belong to a media file, not to the project, so undo and other projects never lose them. They come from WhisperX:
// dropped in as its .json file, or put in the artifact's private data by Claude, where they are matched by file name.
let wordDocs = [], inbox = null, wsel = null, wq = '', wKey = '', wHit = 0, wVer = 0, spokenKey = '', spokenList = [], capKey = '', capList = [];
const stem = n => String(n || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '').trim().toLowerCase();
async function wordsFor(a) { if (a.words || a.kind === 'image' || a.kind === 'gen') return; fromDocs(a); if (a.words) return; try { const r = await tx('readonly', (p, f) => f.get('words/' + a.id)); if (Array.isArray(r?.words) && !a.words) { a.words = r.words; a.sounds = r.sounds; wVer++; wordsIn(); return; } } catch { } if (a.path && F.disk.mode) try { const j = JSON.parse(await F.text(wordPath(a)) || 'null'); if (j && !a.words) { a.words = parseWords(j); a.sounds = cleanSounds(j.sounds); wVer++; wordsIn(); } } catch { } }
const wordPath = a => `05_main/words/${a.id}.json`, cleanSounds = L => Array.isArray(L) ? L.filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[2] > x[1]).slice(0, 400) : undefined;
function keepWords(a) { tx('readwrite', (p, f) => f.put({ key: 'words/' + a.id, words: a.words, sounds: a.sounds })).catch(() => { }); if (a.path && F.disk.mode === 'desk') F.put(wordPath(a), JSON.stringify({ file: a.path, t: a.words.map(([w, s, e]) => `${w}\t${s}\t${e}`).join('\n'), sounds: a.sounds || [] })).catch(() => { }); }
function fromDocs(a) { if (!a.dur) return; const d = wordDocs.filter(d => stem(d.file) === stem(a.name)).sort((x, y) => (y.at || 0) - (x.at || 0))[0]; if (!d || a.wordsAt >= (d.at || 0) && a.words) return; const L = parseWords(d); if (L.length && L.at(-1)[1] <= a.dur + 1) { a.wordsAt = d.at || 0; setWords(a, L, true); } }
function setWords(a, L, quiet) { a.words = L; wVer++; keepWords(a); if (!isSample()) note1(`Added the words for ${a.name}`); wordsIn(); if (!quiet) toast(`${L.length} words matched to ${a.name}`); }
function wordsIn() { wKey = ''; if (!doc) return; timeline(); inspector(); wordsPane(); invalidate(); share(); }
async function wordFile(f) {
  let L = []; try { L = parseWords(JSON.parse(await f.text())); } catch { } if (!L.length) return toast('That file has no word timings. In WhisperX, choose JSON output with alignment on.');
  const all = doc.media.map(i => assets.get(i)).filter(a => a?.dur), fits = a => L.at(-1)[1] <= a.dur + 1, a = all.find(a => stem(a.name) === stem(f.name)) || (all.filter(fits).length === 1 ? all.filter(fits)[0] : null);
  if (!a) return toast(all.length ? `Name the file like its video, for example ${stem(all[0].name)}.json` : 'Import the video first, then its words'); if (!fits(a)) return toast(`Those words run longer than ${a.name}`); setWords(a, L); pane('words', true);
}
// Every word still in the video, in the order it is heard, with timeline times.
function spoken() {
  const m = lane('main'), k = wVer + m.map(c => [c.a, c.in, c.out, c.speed].join()).join(';'); if (k === spokenKey) return spokenList; spokenKey = k; const S = [];
  for (const c of m) { const L = assets.get(c.a)?.words; if (!L) continue; L.forEach(([w, s, e, p], i) => { const q = (s + e) / 2; if (q >= c.in && q < c.out) S.push({ w, a: c.a, i, src: s, s: c.start + Math.max(0, s - c.in) / c.speed, e: c.start + (Math.min(e, c.out) - c.in) / c.speed, p }); }); }
  return spokenList = S;
}
// The nth place a phrase is heard in the finished video.
function said(q, n = 1, media) { const S = spoken().filter(x => !media || x.a === media), h = findWords(S.map(x => [x.w]), q ?? '')[(n || 1) - 1]; return h && { ...S[h[0]], end: S[h[1]].e, text: S.slice(h[0], h[1] + 1).map(x => x.w).join(' ').replace(/[.,!?;:]+$/, '') }; }
function speech() { const o = {}; let left = 60000; for (const i of doc.media) { const L = assets.get(i)?.words; if (!L || left < 200) continue; o[i] = lines(L, Math.min(24000, left)); left -= o[i].join('').length; } return Object.keys(o).length ? o : undefined; }
function capAt(c, t) { const S = spoken(), k = spokenKey + '|' + c.cap.n; if (k !== capKey) { capKey = k; capList = capCards(S, c.cap.n); } const g = capList.find(g => t >= g.s - .02 && t < g.e); if (!g) return null; let hi = -1; g.w.forEach((x, i) => { if (t >= x.s - .02) hi = i; }); return { ...c, text: g.w.map(x => x.w).join(' '), hi, hic: c.cap.hi }; }
function captions(o = {}) { let c = doc.clips.find(c => c.cap); if (!spoken().length) throw Error('The words of this video aren’t known yet'); if (!c) { c = newClip('o1', 'text', null, Math.max(1, total()), { ...TEXT, text: 'Captions', size: .075, style: 'outline', y: .27, cap: { n: 4, hi: '#ffd60a' } }); doc.clips.push(c); settle(c); c.start = 0; } if (Number.isFinite(o.words)) c.cap.n = cl(Math.round(o.words), 1, 12); if (/^#[0-9a-f]{6}$/i.test(o.color)) c.cap.hi = o.color; layout(); return c; }
// Takes ranges of source time out of a file's clips on the main track. The first piece keeps the clip's id.
function cutSource(a, R) {
  R = merge(R); let cut = 0; for (const c of lane('main').filter(c => c.a === a)) {
    let P = [[c.in, c.out]]; for (const [x, y] of R) P = P.flatMap(([s, e]) => y <= s || x >= e ? [[s, e]] : [[s, x], [y, e]].filter(([p, q]) => q - p > .1)); if (P.length === 1 && P[0][0] === c.in && P[0][1] === c.out) continue;
    cut += (c.out - c.in - P.reduce((n, [s, e]) => n + e - s, 0)) / c.speed; doc.clips.splice(doc.clips.indexOf(c), 1, ...P.map(([x, y], n) => ({ ...copy(c), id: n ? uid() : c.id, in: x, out: y, fadeIn: n ? 0 : c.fadeIn, fadeOut: n === P.length - 1 ? c.fadeOut : 0 })));
  } layout(); return cut;
}
function cutIdx(a, I) { const L = assets.get(a).words, D = assets.get(a).dur, R = []; I = [...new Set(I)].sort((x, y) => x - y); for (let n = 0; n < I.length; n++) { let m = n; while (I[m + 1] === I[m] + 1) m++; R.push(span(L, I[n], I[m], D)); n = m; } return cutSource(a, R); }
function cutSel() { if (!wsel) return; const { a, i, j } = wsel, t = T, n = cutIdx(a, Array.from({ length: j - i + 1 }, (_, k) => i + k)); wsel = null; if (!n) return refresh(); commit(); seek(Math.min(t, total())); toast(`Cut ${n.toFixed(1)} s. Undo brings it back.`); }
// Puts cut words back: a new piece where they belong, joined to its neighbours when they touch.
function restore() {
  const { a, i, j } = wsel, A = assets.get(a), [x, y] = span(A.words, i, j, A.dur), M = lane('main').filter(c => c.a === a), before = M.filter(c => c.in < x + .05).at(-1), after = M.find(c => c.in >= x - .05 && c !== before), like = before || after; if (!like) return toast('Add that clip to the main track first');
  const s = Math.max(x, before && before.out < y ? before.out > x - .12 ? before.out : x : x), e = after && after.in < y + .12 && after.in > s ? after.in : y; if (e - s < .03) return; const c = { ...copy(like), id: uid(), in: s, out: e, fadeIn: 0, fadeOut: 0 }, at = doc.clips.indexOf(like) + (before ? 1 : 0); doc.clips.splice(at, 0, c);
  for (let n = 0; n < doc.clips.length - 1; n++) { const p = doc.clips[n], q = doc.clips[n + 1]; if (p.lane === 'main' && q.lane === 'main' && p.a === q.a && p.a === a && Math.abs(p.out - q.in) < .002 && p.speed === q.speed && JSON.stringify([p.fx, p.look, p.zoom, p.x, p.y]) === JSON.stringify([q.fx, q.look, q.zoom, q.x, q.y])) { p.out = q.out; p.fadeOut = q.fadeOut; doc.clips.splice(n + 1, 1); n--; } }
  commit(); const S = spoken().find(w => w.a === a && w.i === i); if (S) seek(S.s + .01); toast('Put back');
}
function tidyUp() {
  const src = [...new Set(lane('main').map(c => c.a))].filter(i => assets.get(i)?.words), G = src.map(i => { const a = assets.get(i), t = tidy(a.words, a.dur), used = r => lane('main').some(c => c.a === i && r[0] < c.out - .05 && r[1] > c.in + .05); return { i, pauses: t.pauses.filter(used), fillers: t.fillers.filter(f => used(f.cut)), takes: t.takes.filter(f => used(f.cut)) }; }), all = k => G.flatMap(f => f[k].map(x => ({ a: f.i, x }))), P = all('pauses'), U = all('fillers'), K = all('takes'), sec = R => R.reduce((n, [a, b]) => n + b - a, 0).toFixed(1);
  if (!P.length && !U.length && !K.length) return toast('Nothing to tidy: no long pauses, ums or repeated takes'); const row = (id, on, t, s = '') => `<label class="ck"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${t}${s ? `<small>${s}</small>` : ''}</span></label>`;
  dialog(`<form><h2>Tidy speech</h2>${P.length ? row('w-p', true, `${P.length} long ${P.length > 1 ? 'pauses' : 'pause'}`, `${sec(P.map(p => p.x))} s of quiet`) : ''}${U.length ? row('w-u', true, `${U.length} filler ${U.length > 1 ? 'words' : 'word'}`, [...new Set(U.map(u => u.x.word))].map(esc).join(', ')) : ''}${K.map((k, n) => row('w-k' + n, k.x.sure, `Repeated take: “${esc(k.x.text)}”`, `Then you say “${esc(k.x.kept)}…”`)).join('')}<div class="row"><button class="pri">Cut</button><button type="button" class="ghost" id="d-x">Cancel</button></div></form>`);
  $('dlg').firstChild.onsubmit = e => { e.preventDefault(); let n = 0; const ck = i => $(i)?.checked, R = [...(ck('w-p') ? P.map(p => ({ a: p.a, r: p.x })) : []), ...(ck('w-u') ? U.map(p => ({ a: p.a, r: p.x.cut })) : []), ...K.filter((k, i) => ck('w-k' + i)).map(p => ({ a: p.a, r: p.x.cut }))]; for (const i of src) n += cutSource(i, R.filter(x => x.a === i).map(x => x.r)); $('dlg').close(); wsel = null; commit(); toast(n ? `Cut ${n.toFixed(1)} s. Undo brings it back.` : 'Nothing was cut'); };
}
function wordsPane() {
  if (document.body.dataset.pane !== 'words' || !doc) return; const B = $('wp'), main = [...new Set(lane('main').map(c => c.a))].map(i => assets.get(i)).filter(a => a?.dur), list = main.length ? main : doc.media.map(i => assets.get(i)).filter(a => a?.dur), S = spoken(), inn = new Set(S.map(x => x.a + x.i)), cap = doc.clips.find(c => c.cap);
  const key = [spokenKey, wVer, [...hearing.keys()], list.map(a => a.id), !!cap, sel, JSON.stringify(wsel)].join('|'); if (key === wKey) return; wKey = key; const had = document.activeElement?.id === 'w-q', y = $('pb').scrollTop, some = list.some(a => a.words?.length), c = cur();
  B.innerHTML = `${some ? `<div class="wt"><input type="search" id="w-q" placeholder="Find a word or phrase" aria-label="Find a word or phrase" value="${esc(wq)}"><div class="row"><button id="w-cap">${icon('cc', 16)}${cap ? 'Edit captions' : 'Captions'}</button><button id="w-tidy">${icon('magic', 15)}Tidy speech</button><span id="w-n" class="note"></span></div></div>` : ''}${list.map(a => `${list.length > 1 || !a.words ? `<h3>${esc(a.name)}</h3>` : ''}${a.words && !a.words.length ? '<p class="note">No speech found.</p>' : a.words ? `<p class="ws" data-a="${esc(a.id)}">${a.words.map(([w], i) => `<span data-i="${i}"${inn.has(a.id + i) ? '' : ' class="out"'}>${esc(w)}</span>`).join(' ')}</p>` : hearing.has(a.id) ? `<p class="note hr"><span data-h="${esc(a.id)}">${esc(hearing.get(a.id).say)}</span></p>` : `<button class="pri" data-l="${esc(a.id)}">${icon('sound', 16)}Listen for words and sounds</button>`}${a.sounds?.length ? `<div class="snd"><b>Sounds</b>${a.sounds.filter(x => x[0] !== 'Speech').map(([n, s, e]) => `<button data-a="${esc(a.id)}" data-s="${s}">${esc(n)}<small>${fmt(s)}</small></button>`).join('') || '<small>Only speech</small>'}</div>` : ''}`).join('') || '<p class="note">Import a video with speech, then its words show here.</p>'}${list.some(a => !a.words) ? `<p class="note">Runs on this device, in English.${listening.have ? '' : ' The first time downloads 157 MB.'}</p>` : ''}${wsel ? `<div class="wa">${inn.has(wsel.a + wsel.i) ? `<button id="w-cut">${icon('split', 14)}Cut</button><button id="w-star">${icon('star', 14)}Highlight</button><button id="w-title">${icon('text', 14)}Title</button>${c && c.lane !== 'main' && !c.cap ? `<button id="w-pin">${icon('pin', 14)}Pin clip here</button>` : ''}<button id="w-roll">${icon('film', 14)}B-roll</button>` : '<button id="w-back">Put back</button>'}</div>` : ''}`;
  const go = (i, f) => { if ($(i)) $(i).onclick = f; }, at = () => S.find(x => x.a === wsel.a && x.i === wsel.i), txt = () => assets.get(wsel.a).words.slice(wsel.i, wsel.j + 1).map(x => x[0]).join(' ').replace(/[.,!?;:]+$/, ''), here = () => { const x = at(); return { a: x.a, t: x.src, w: txt().slice(0, 80), d: 0 }; };
  go('w-cap', () => { try { const c = captions(); sel = c.id; commit(); pane('settings', true); } catch (e) { toast(e.message); } }); go('w-tidy', tidyUp); B.querySelectorAll('[data-l]').forEach(b => b.onclick = () => hearIt(assets.get(b.dataset.l)).catch(() => { })); B.querySelectorAll('.snd button').forEach(b => b.onclick = () => { const t = +b.dataset.s, c = lane('main').find(c => c.a === b.dataset.a && t < c.out && t + .01 >= c.in) || lane('main').find(c => c.a === b.dataset.a && c.out > t); if (c) { stop(); seek(c.start + Math.max(0, t - c.in) / c.speed + .01); } else toast('That part isn’t on the timeline'); }); go('w-cut', cutSel); go('w-back', restore);
  go('w-star', () => { const x = at(), m = mkMark(x.s, txt()); m.link = { ...here(), at: m.t = x.s }; (doc.marks ||= []).push(m); doc.marks.sort((a, b) => a.t - b.t); commit(); toast('Highlighted'); });
  go('w-roll', () => { const x = at(), m = mkMark(x.s, 'B-roll: ' + txt()); m.link = { ...here(), at: m.t = x.s }; (doc.marks ||= []).push(m); doc.marks.sort((a, b) => a.t - b.t); commit(); toast('Marked for B-roll. In Claude, ask “make my B-roll”.'); });
  go('w-title', () => { const x = at(), e = S.find(q => q.a === wsel.a && q.i === wsel.j) || x, k = newClip('o1', 'text', null, Math.max(1.2, e.e - x.s + .5), { ...TEXT, text: txt(), size: .12, y: -.1, start: x.s, fx: [starter('Pop')] }); k.link = here(); doc.clips.push(k); settle(k); k.start = x.s; k.link.at = x.s; sel = k.id; commit(); seek(x.s + .3); toast('Title pinned to those words'); });
  go('w-pin', () => { const x = at(), k = cur(); k.start = x.s; k.link = { ...here(), at: x.s }; commit(); seek(x.s + .05); toast(`Pinned to “${txt()}”`); });
  if ($('w-q')) { $('w-q').oninput = e => { wq = e.target.value; wHit = -1; hunt(); }; $('w-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); hunt(e.shiftKey ? -1 : 1); } }; if (had) { $('w-q').focus(); } } hunt(); shade(); $('pb').scrollTop = y; wNow = null; hear();
}
function shade() { const B = $('wp'); B.querySelectorAll('.on').forEach(n => n.classList.remove('on')); if (wsel) { const p = B.querySelector(`[data-a="${CSS.escape(wsel.a)}"]`); if (p) for (let i = wsel.i; i <= wsel.j; i++) p.children[i]?.classList.add('on'); } }
function hunt(step) {
  const B = $('wp'), H = []; B.querySelectorAll('.hit').forEach(n => n.classList.remove('hit')); if (!$('w-n')) return; if (!wq.trim()) { $('w-n').textContent = ''; return; }
  for (const p of B.querySelectorAll('.ws')) for (const [i, j] of findWords(assets.get(p.dataset.a).words, wq, true)) { H.push({ a: p.dataset.a, i, j, p }); for (let k = i; k <= j; k++) p.children[k].classList.add('hit'); }
  $('w-n').textContent = H.length ? `${H.length} found` : 'Not said'; if (step && H.length) { wHit = ((wHit ?? -1) + step + H.length) % H.length; const { a, i, j } = H[wHit]; pick(a, i, j); $('wp').querySelector(`[data-a="${CSS.escape(a)}"]`)?.children[i].scrollIntoView({ block: 'center' }); }
}
function pick(a, i, j = i) { wsel = { a, i, j }; const x = spoken().find(x => x.a === a && x.i === i); if (x) { stop(); seek(x.s + .01); } if (cur()?.lane === 'main') sel = null; refresh(); }
$('wp').addEventListener('pointerdown', e => {
  const n = e.target.closest('.ws span'); if (!n || e.button) return; const a = n.parentNode.dataset.a, i = +n.dataset.i; if (e.shiftKey && wsel?.a === a) { e.preventDefault(); return pick(a, Math.min(i, wsel.i), Math.max(i, wsel.j)); } if (e.pointerType !== 'touch') e.preventDefault(); let j = i, mv = false;
  const x0 = e.clientX, y0 = e.clientY; drag(e, v => { if (e.pointerType === 'touch') return; const m = document.elementFromPoint(v.clientX, v.clientY)?.closest?.('.ws span'); if (m && m.parentNode.dataset.a === a && +m.dataset.i !== j) { j = +m.dataset.i; mv = true; wsel = { a, i: Math.min(i, j), j: Math.max(i, j) }; shade(); } }, v => { if (v.type !== 'pointerup' || e.pointerType === 'touch' && Math.hypot(v.clientX - x0, v.clientY - y0) > 8) return; if (!mv && wsel?.a === a && wsel.i === i && wsel.j === i) { wsel = null; return refresh(); } pick(a, Math.min(i, j), Math.max(i, j)); });
});
// Lights up the word being heard.
let wNow = null; function hear() { if (document.body.dataset.pane !== 'words') return; const S = spoken(); let lo = 0, hi = S.length; while (lo < hi) { const m = lo + hi >> 1; if (S[m].s <= T + .02) lo = m + 1; else hi = m; } const x = S[lo - 1], n = x && T < x.e + .3 ? $('wp').querySelector(`[data-a="${CSS.escape(x.a)}"]`)?.children[x.i] : null; if (n === wNow) return; wNow?.classList.remove('now'); wNow = n; if (n) { n.classList.add('now'); if (playing) { const r = n.getBoundingClientRect(), b = $('pb').getBoundingClientRect(); if (r.bottom > b.bottom - 60 || r.top < b.top + 90) n.scrollIntoView({ block: 'center' }); } } }
// Finished B-roll or sound that Claude left for this editor: { asset, name, project_id?, at_word?: { phrase, nth, media, offset }, start?, lane?, clip?: { fields } }.
let taking = false; async function receive(docs) {
  if (taking || !docs.length) return; taking = true; for (const d of docs) { const e = copy(d.data()); if (e.failed || !/^[\w-]+$/.test(e.asset || '')) continue; if (e.project_id ? e.project_id !== logKey() : isSample()) continue;
    try { const r = await fetch('/_blob/' + e.asset); if (!r.ok) throw Error('download ' + r.status); const b = await r.blob(), a = await bridge.addAsset(new File([b], String(e.name || 'B-roll.mp4').slice(0, 80), { type: b.type || 'video/mp4' })); await inbox.doc(d.id).delete(); let f = [];
      if (e.at_word || Number.isFinite(e.start)) { const lane = LANES.includes(e.lane) ? e.lane : a.kind === 'audio' ? 'a1' : 'o1'; f = bridge.apply([{ op: 'add', at_word: e.at_word, clip: { fit: 'fill', zoom: 1, vol: a.kind === 'audio' ? .7 : 0, ...e.clip, kind: 'media', a: a.id, lane, in: 0, out: a.dur ?? 4, start: +e.start || 0 } }]).failed; }
      toast(f.length ? `${a.name} is in your media. ${f[0].replace(/^op \d+: /, '')}.` : `Claude added ${a.name}`); } catch (x) { inbox.doc(d.id).set({ ...e, failed: String(x?.message || x).slice(0, 200) }).catch(() => { }); toast('Claude sent a clip, but it couldn’t be opened here'); } }
  taking = false;
}

// Listens to a file on this device: the words said, and what the sounds are.
const hearing = new Map(); function hearNew(a) { if (listening.have && a.dur && a.dur < 1800 && !a.words && !hearing.has(a.id)) hearIt(a).catch(() => { }); }
function hearIt(a) { if (hearing.has(a.id)) return hearing.get(a.id).job; const h = { say: 'Starting' }, tell = t => { h.say = t; const n = document.querySelector(`[data-h="${CSS.escape(a.id)}"]`); if (n) n.textContent = t; }; hearing.set(a.id, h); wKey = ''; wordsPane(); h.job = (async () => { try { await a.ready; if (!a.hasAudio) throw Error(`${a.name} has no sound track`); if (!a.at) throw Error('This browser can’t read that sound track. Convert it to MP4 first.'); const r = await listen(a, await media(), tx, tell); a.sounds = r.sounds; const L = parseWords({ t: r.words.map(w => w.join('\t')).join('\n') }); setWords(a, L, true); toast(L.length ? `Heard ${L.length} words in ${a.name}` : `No speech in ${a.name}`); return a; } catch (e) { const m = e.message === 'download' ? 'The speech tools couldn’t be downloaded. Check your connection and try again.' : e.message === 'worker' ? 'Listening stopped. The file may be too long for this device.' : /has no sound|can’t read/.test(e.message) ? e.message : 'Couldn’t listen to that file here'; toast(m); throw Error(m); } finally { hearing.delete(a.id); wKey = ''; wordsPane(); share(); } })(); return h.job; }

/* ---------- effects library ---------- */
let AI = null, mine = [], store = null, cat = 'All', cards = [];
const LS = 'video-editor-effects', all = () => [...mine, ...STARTERS];
async function connect() {
  try { mine = JSON.parse(localStorage.getItem(LS) || '[]').map(d => ({ ...clean(d), id: String(d.id) })); } catch { } library();
  if (!window.claude?.use) return; const db = await window.claude.use('db').catch(() => null); if (!db) return note(); store = db.collection('effects'); link = db.collection('live'); logs = db.collection('projects'); db.collection('words').onSnapshot(s => { wordDocs = s.docs.map(d => d.data()); for (const a of assets.values()) fromDocs(a); }, () => { }); inbox = db.collection('incoming'); inbox.onSnapshot(s => receive(s.docs), () => { }); share(); if (log.length) keepLog(); link.doc('edit').onSnapshot(d => { const e = d.exists ? copy(d.data()) : null; if (e?.id !== asked?.id) offer(e); }, () => { });
  store.onSnapshot(s => { mine = s.docs.map(d => ({ ...clean(d.data()), id: d.id, at: +d.data().at || 0 })).sort((a, b) => b.at - a.at); library(); }, () => { store = null; note(); });
}
function note() { $('libnote').textContent = 'New effects are being kept in this browser only. Use Export library to back them up.'; }
async function putFx(d) { const id = d.id || uid(), v = { ...clean(d), at: d.at || Date.now() }; if (store) await store.doc(id).set(v); else { mine = [{ ...v, id }, ...mine.filter(m => m.id !== id)]; try { localStorage.setItem(LS, JSON.stringify(mine)); } catch { } library(); } return id; }
async function dropFx(id) { if (store) await store.doc(id).delete(); else { mine = mine.filter(m => m.id !== id); try { localStorage.setItem(LS, JSON.stringify(mine)); } catch { } library(); } }
const works = (d, c) => c && !isA(c) && (d.on === 'both' || (d.on === 'text') === (c.kind !== 'media') || c.kind === 'shape');
function library() {
  const q = $('q').value.toLowerCase(), c = cur(); $('cats').innerHTML = ['All', 'Saved by you', ...CATS].map(k => `<button class="${k === cat ? 'on' : ''}">${k}</button>`).join(''); [...$('cats').children].forEach(b => b.onclick = () => { cat = b.textContent; library(); });
  if (c) $('libnote').textContent = `Choose an effect for “${c.kind === 'text' ? c.text : c.kind === 'shape' ? SHAPES[c.shape] : assets.get(c.a)?.name || 'clip'}”.`; else if (store || !window.claude) $('libnote').textContent = 'Select a clip, then apply an effect.';
  const list = all().filter(d => (cat === 'All' || (cat === 'Saved by you' ? !d.starter : d.cat === cat)) && (d.name + ' ' + d.note + ' ' + d.cat).toLowerCase().includes(q)); io.disconnect(); cards = [];
  $('cards').innerHTML = list.map(d => `<article class="card"><canvas width="320" height="200"></canvas><div><h2>${esc(d.name)}</h2><p>${esc(d.note || d.cat)}</p>${d.source ? `<p>From: ${esc(d.source)}</p>` : ''}<div class="row"><button class="pri" data-x="use" ${c && !works(d, c) ? 'disabled' : ''}>Apply</button><button class="ib" data-x="edit" data-tip="${d.starter ? 'Customise' : 'Edit'}" aria-label="${d.starter ? 'Customise' : 'Edit'} ${esc(d.name)}">${icon('pencil', 15)}</button>${d.starter ? '' : '<button class="ghost" data-x="del">Delete</button>'}</div></div></article>`).join('') || `<p class="empty">${cat === 'Saved by you' ? 'Nothing saved yet. Customise an effect below “All”, or build one with New effect.' : 'No effects match.'}</p>`;
  $('cards').querySelectorAll('.card').forEach((n, i) => { const d = list[i], k = n.firstChild, x = n.querySelector('[data-x=del]'); if (x) hold(x, () => dropFx(d.id).catch(() => toast('Couldn’t delete it'))); cards.push({ d, k, vis: false }); io.observe(k); n.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.x === 'edit') return fxEdit(d.starter ? { ...d, id: null, name: d.name + ' (mine)' } : d);
    if (b.dataset.x === 'del') return;
    const c = cur(); if (!c) { view('edit'); return toast('Select a clip on the timeline first'); } c.fx.push({ def: { ...clean(d), id: d.id }, amt: 1 }); view('edit'); commit(); seek(c.start); play(); toast(`${d.name} added`); }; });
}
const io = new IntersectionObserver(es => { for (const e of es) { const c = cards.find(c => c.k === e.target); if (c) c.vis = e.isIntersecting; } }), pvS = document.createElement('canvas'); pvS.width = 480; pvS.height = 300;
function demo(k, d, t) {
  const x = k.getContext('2d'), W = k.width, H = k.height, D = 2.4, lt = t % (D + .5) < D ? t % (D + .5) : D - .001, o = evaluate([{ def: d }], lt, D), txt = d.on === 'text' || d.cat === 'Text'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); drawScene(pvS.getContext('2d'), txt ? 2 : d.name.length % 2, lt + 1, 480, 300);
  if (txt) { x.drawImage(pvS, 0, 0, W, H); drawText(x, W, H, { text: 'Your title', size: .24, font: 'Anton', style: 'shadow', color: '#fff' }, o); } else drawPicture(x, pvS, 480, 300, W, H, {}, o); drawFrameLayers(x, W, H, o, lt);
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let lastL = 0, looping = 0; function libLoop(n) { if (n && looping && n - looping < 5) return; looping = n; if (document.body.dataset.pane !== 'effects') return; if (!$('dlg').open && n - lastL > 32) { lastL = n; for (const c of cards) if (c.vis && !(calm && c.drawn)) { c.drawn = 1; demo(c.k, c.d, calm ? 1.2 : n / 1000); } } requestAnimationFrame(libLoop); }

function fxEdit(d0) {
  const d = { ...clean(d0), id: d0.id, at: d0.at, name: d0.name || '' }; let live = true; const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${Array.isArray(n) ? n[0] : n}</option>`).join(''), WHEN = { in: 'At the start', out: 'At the end', all: 'Whole clip', wave: 'Wobbles', base: 'Stays on' };
  let rows = [...Object.entries(d.base).map(([p, v]) => ({ p, when: 'base', to: v })), ...d.keys.map(k => 'wave' in k ? { p: k.p, when: 'wave', from: k.wave, to: k.freq } : { ...k, when: k.at })];
  const build = () => { const b = {}, ks = []; for (const r of rows) r.when === 'base' ? b[r.p] = r.to : r.when === 'wave' ? ks.push({ p: r.p, wave: r.from, freq: r.to }) : ks.push({ p: r.p, at: r.when, from: r.from, to: r.to, dur: r.dur, ease: r.ease }); return { ...clean({ ...d, base: b, keys: ks }), id: d.id, at: d.at }; };
  dialog(`<form><h2>${d.id ? 'Edit effect' : 'Save an effect'}</h2><canvas class="pv" id="e-pv" width="480" height="300"></canvas><label class="f">Name<input type="text" id="e-name" maxlength="60" required value="${esc(d.name)}"></label><div class="row"><label class="f">Category<select id="e-cat">${CATS.map(c => `<option ${c === d.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label class="f">Works on<select id="e-on">${opt({ clip: 'Clips', text: 'Text', both: 'Both' }, d.on)}</select></label></div><h2>What changes</h2><div id="e-rows" style="display:grid;gap:8px"></div><div><button type="button" id="e-add">Add a change</button></div><label class="f">Notes<input type="text" id="e-note" maxlength="400" value="${esc(d.note)}"></label><label class="f">Where you saw it<input type="text" id="e-src" maxlength="300" placeholder="Link or creator" value="${esc(d.source)}"></label><div class="row"><button class="pri" id="e-ok">Save to library</button><button type="button" class="ghost" id="d-x">Cancel</button></div></form>`);
  const draw = () => {
    $('e-rows').innerHTML = rows.map((r, i) => { const N = (k, l, st = .01) => `<label>${l}<input type="number" step="${st}" data-i="${i}" data-f="${k}" value="${+(+r[k]).toFixed(3)}"></label>`; return `<div class="key"><label>Property<select data-i="${i}" data-f="p">${opt(PROPS, r.p)}</select></label><label>When<select data-i="${i}" data-f="when">${opt(WHEN, r.when)}</select></label>${r.when === 'base' ? N('to', 'Value') : r.when === 'wave' ? N('from', 'Amount', .001) + N('to', 'Times a second', .1) : N('from', 'From') + N('to', 'To') + (r.when === 'all' ? '' : N('dur', 'Seconds', .05)) + `<label>Movement<select data-i="${i}" data-f="ease">${opt(EASES, r.ease)}</select></label>`}<button type="button" data-r="${i}">Remove</button></div>`; }).join('');
    $('e-rows').querySelectorAll('[data-f]').forEach(e => e.oninput = () => { const r = rows[e.dataset.i], f = e.dataset.f; r[f] = e.type === 'number' ? +e.value : e.value; if (f === 'when' || f === 'p') { const id = PROPS[r.p][1]; if (r.when === 'wave') { if (f === 'when') { r.from = .02; r.to = 3; } } else if (r.when === 'base') { if (f === 'p') r.to = id; } else { r.from ??= id; r.to ??= id; r.dur ??= .5; r.ease ??= 'out'; if (f === 'p') { r.from = r.to = id; } } draw(); } });
    $('e-rows').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rows.splice(b.dataset.r, 1); draw(); });
  };
  if (!rows.length) rows.push({ p: 'scale', when: 'in', from: .6, to: 1, dur: .5, ease: 'back' }); draw(); $('e-add').onclick = () => { rows.push({ p: 'opacity', when: 'in', from: 0, to: 1, dur: .4, ease: 'out' }); draw(); };
  const s0 = performance.now(), loop = n => { if (!live || !$('e-pv')) return; demo($('e-pv'), { ...build(), on: $('e-on').value, cat: $('e-cat').value }, (n - s0) / 1000); requestAnimationFrame(loop); }; requestAnimationFrame(loop); $('dlg').addEventListener('close', () => live = false, { once: true });
  $('dlg').firstChild.onsubmit = async e => { e.preventDefault(); if (!rows.length) return toast('Add at least one change'); $('e-ok').disabled = true; try { await putFx({ ...build(), name: $('e-name').value.trim(), cat: $('e-cat').value, on: $('e-on').value, note: $('e-note').value, source: $('e-src').value }); $('dlg').close(); toast('Saved to your library'); } catch { $('e-ok').disabled = false; toast('Couldn’t save it. Try again.'); } };
}
$('fxexport').onclick = () => saveFile('effects-library.json', JSON.stringify({ format: 'effects-library', version: 1, effects: all().map(d => ({ ...clean(d), starter: !!d.starter })) }, null, 2));
$('fximport').onclick = () => $('jfile').click(); $('jfile').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()), l = (Array.isArray(j) ? j : j.effects || [j]).filter(d => d && !d.starter && (d.keys || d.base)); for (const d of l) await putFx({ ...clean(d) }); toast(l.length ? `${l.length} imported` : 'No new effects in that file'); } catch { toast('That file isn’t an effects library'); } e.target.value = ''; };
$('fxnew').onclick = () => fxEdit({ name: '', cat: 'Motion', on: 'clip' }); $('q').oninput = library;


/* ---------- working with Claude ---------- */
// The page writes the timeline (never footage) to live/state. Claude reads it from the chat and leaves a suggestion in live/edit:
// { id, note, name?, ratio?, off?, clips: [...] } with clips in the same format. Nothing changes until it is applied here.
const state = () => copy({ rev, project_id: logKey(), highlights: (doc.marks || []).map(m => ({ at: +m.t.toFixed(2), note: m.note, ...(m.link?.w ? { word: m.link.w } : {}) })), speech: speech(), sounds_heard: Object.fromEntries(doc.media.map(i => assets.get(i)).filter(a => a?.sounds?.length).map(a => [a.id, a.sounds.slice(0, 80)])), ...(F.disk.mode ? { folder: { name: F.disk.name, can_change: F.disk.mode === 'desk', stages: F.STAGES.map(s => s[0]), files: F.disk.files.slice(0, 400).map(f => ({ path: f.path, kind: f.kind, mb: +(f.size / 1e6).toFixed(1), ...(m => m ? { media: m.id } : {})([...assets.values()].find(a => a.path === f.path)) })), missing: Object.values(lost).map(f => f.path) } } : {}), recent_edits: log.slice(-15).map(e => ({ by: e.by, what: e.what })), updated: Date.now(), playhead: +T.toFixed(2), length: +total().toFixed(2), project: { name: doc.name, ratio: doc.ratio, off: doc.off, clips: doc.clips.map(c => ({ ...c, fx: c.fx.map(f => ({ name: f.def.name, amt: f.amt })) })) }, effects: all().map(d => d.name), media: doc.media.map(i => assets.get(i)).filter(Boolean).map(a => ({ id: a.id, name: a.name, kind: a.kind, dur: a.dur ?? null, w: a.w, h: a.h, sound: loud(a) })) });

const highlightQuiet = (t, note) => { const L = doc.marks ||= [], m = L.find(m => Math.abs(m.t - t) < .12); if (m) m.note = note || m.note; else L.push(mkMark(t, note)); L.sort((a, b) => a.t - b.t); };
// What the Claude panel may do to the project.
const bridge = {
  toast, putFx, hasFolder: () => !!F.disk.mode, chat: o => chat(o), kit, kitCode, findKit, kitSay, state: () => { const s = state(); if (cur()) s.selected = sel; s.saved_effects = mine.slice(0, 40).map(d => ({ name: d.name, base: d.base, keys: d.keys })); return s; }, snapshot: () => last,
  restore(j) { doc = JSON.parse(j); if (!cur()) sel = null; commit(); },
  apply(ops) {
    const failed = []; let done = 0; ops = Array.isArray(ops) ? ops : []; const at = (c, i, t) => { const m = lane('main').filter(k => k !== c), n = Number.isFinite(i) ? cl(i, 0, m.length) : Number.isFinite(t) ? m.filter(k => k.start + len(k) / 2 <= t).length : m.length; doc.clips = [...m.slice(0, n), c, ...m.slice(n), ...doc.clips.filter(k => k.lane !== 'main' && k !== c)]; layout(); };
    ops.forEach((o, i) => { try {
      let pin = null; if (o.at_word) { const q = o.at_word, h = said(q.phrase ?? q.word, q.nth, q.media); if (!h) throw Error(`“${q.phrase ?? q.word}” isn’t said in the video`); pin = { a: h.a, t: h.src, w: h.text, d: +q.offset || 0 }; const t = Math.max(0, h.s + pin.d); o = { ...o, at: t, start: t, clip: o.clip && { ...o.clip, start: t } }; }
      const c = doc.clips.find(c => c.id === o.id), put = k => { if (k.kind === 'media' && !assets.has(k.a)) throw Error('unknown media id'); return k; };
      if (o.op === 'add') { const w = o.clip || {}, k = put(fixClip({ ...w, id: uid(), lane: w.lane || (w.kind === 'media' || !w.kind ? 'main' : 'o1') })); if (k.lane === 'main') at(k, o.index, w.start); else { doc.clips.push(k); settle(k); if (pin) { k.start = o.at; k.link = { ...pin, at: o.at }; } layout(); } }
      else if (o.op === 'pin') { if (!c || c.lane === 'main') throw Error('only layer and audio clips can be pinned'); if (pin) { c.start = o.at; settle(c); c.start = o.at; c.link = { ...pin, at: o.at }; } else { const l = footage(c.start + .001); if (!l) throw Error('no footage under it'); pinTo(c, 'start', l); } layout(); }
      else if (o.op === 'unpin') { if (!c) throw Error('no clip with that id'); delete c.link; }
      else if (o.op === 'cut_words') { const L = spoken(), H = findWords(L.map(x => [x.w]), o.phrase), G = o.all ? H : H.slice((o.nth || 1) - 1, o.nth || 1); if (!G.length) throw Error(`“${o.phrase}” isn’t said in the video`); const by = new Map(); for (const [x, y] of G) for (let z = x; z <= y; z++) { const w = L[z]; if (!by.has(w.a)) by.set(w.a, []); by.get(w.a).push(w.i); } for (const [a, I] of by) cutIdx(a, I); }
      else if (o.op === 'cut_source') { if (!assets.has(o.media) || !(o.to > o.from)) throw Error('needs media, from and to'); cutSource(o.media, [[+o.from, +o.to]]); }
      else if (o.op === 'captions') { captions(o); }
      else if (o.op === 'highlight') { if (!Number.isFinite(o.at)) throw Error('needs at'); highlightQuiet(o.at, String(o.note || '').slice(0, 140)); }
      else if (o.op === 'unhighlight') { const n = (doc.marks || []).length; doc.marks = (doc.marks || []).filter(m => Math.abs(m.t - o.at) > .12); if (doc.marks.length === n) throw Error('no highlight there'); }
      else if (o.op === 'project') { if (o.name) doc.name = String(o.name).slice(0, 60); if (RATIOS[o.ratio]) doc.ratio = o.ratio; }
      else if (!c) throw Error('no clip with that id');
      else if (o.op === 'remove') doc.clips = doc.clips.filter(k => k !== c);
      else if (o.op === 'update' || o.op === 'move') { const set = o.op === 'move' ? { ...(o.lane ? { lane: o.lane } : {}), ...(Number.isFinite(o.start) ? { start: o.start } : {}) } : o.set || {}, was = c.lane, k = put(fixClip({ ...c, ...set, id: c.id, look: { ...c.look, ...set.look } })); Object.assign(c, k); if (c.lane === 'main') { if (was !== 'main' || o.op === 'move') at(c, o.index, o.start ?? c.start); else layout(); } else settle(c); }
      else if (o.op === 'split') { const d = o.at - c.start; if (!(d > .05 && len(c) - d > .05)) throw Error('split time is outside the clip'); const b = copy(c), p = c.in + d * c.speed; b.id = uid(); c.out = p; b.in = p; b.start = o.at; if (!assets.get(c.a)?.dur) { b.out -= b.in; b.in = 0; } c.fadeOut = b.fadeIn = 0; doc.clips.splice(doc.clips.indexOf(c) + 1, 0, b); layout(); }
      else throw Error('unknown op'); done++;
    } catch (e) { failed.push(`op ${i + 1}: ${e.message}`); } });
    if (done) { if (!cur()) sel = null; view('edit'); asClaude(commit); } return { done, failed, length: +total().toFixed(2), clips: doc.clips.map(c => ({ id: c.id, lane: c.lane, what: c.kind === 'text' ? c.text.slice(0, 30) : c.kind === 'shape' ? c.shape : assets.get(c.a)?.name, start: +c.start.toFixed(2), end: +end(c).toFixed(2) })) };
  },
  tidySpeech(o) { const n = {}; let cut = 0; for (const i of new Set(lane('main').map(c => c.a))) { const a = assets.get(i); if (!a?.words) continue; const t = tidy(a.words, a.dur, cl(+o.longer_than || .6, .25, 5)), R = [...(o.pauses === false ? [] : t.pauses), ...(o.fillers === false ? [] : t.fillers.map(f => f.cut)), ...(o.repeats ? t.takes.filter(k => k.sure || o.repeats === 'all').map(k => k.cut) : [])]; cut += cutSource(i, R); n.possible_repeats = [...(n.possible_repeats || []), ...t.takes.map(k => ({ media: i, from: k.cut[0], to: k.cut[1], earlier: k.text, later: k.kept }))]; } if (n.possible_repeats === undefined) throw Error('The words of this video aren’t known yet'); view('edit'); asClaude(commit); return { removed: +cut.toFixed(1), ...n }; },
  async hear(ids) { const L = (ids?.length ? ids : doc.media).map(i => assets.get(i)).filter(a => a?.dur && (!a.words || !a.sounds)), out = {}; for (const a of L) { try { await hearIt(a); } catch (e) { out[a.id] = { failed: e.message }; } } for (const i of ids?.length ? ids : doc.media) { const a = assets.get(i); if (a?.words && !out[i]) out[i] = { name: a.name, speech: lines(a.words, 16000), sounds: a.sounds || [] }; } return out; },
  async useFile(p) { if (!F.disk.mode) throw Error('No project folder is open'); const a = await fetchIn(F.inside(String(p))); await a.ready; return { media: a.id, name: a.name, kind: a.kind, seconds: a.dur ?? null, speech: a.words?.length ? lines(a.words, 8000) : undefined }; },
  async moveFiles(L) { if (F.disk.mode !== 'desk') throw Error('Files can only be moved in the installed app with a folder open'); const ok = [], failed = []; who = 'Claude'; try { for (const m of L.slice(0, 200)) try { ok.push({ from: m.from, to: await shift(String(m.from), String(m.to)) }); } catch (e) { failed.push(`${m.from}: ${say(e)}`); } } finally { who = 'you'; } await F.scan(); if (ok.length) { dirty = true; autosave(); } sideKey = ''; side(); share(); return { moved: ok, failed }; },
  findWords(q) { const S = spoken(); return findWords(S.map(x => [x.w]), q).slice(0, 60).map(([i, j], n) => ({ nth: n + 1, start: +S[i].s.toFixed(2), end: +S[j].e.toFixed(2), media: S[i].a, source: S[i].src, around: S.slice(Math.max(0, i - 4), j + 5).map(x => x.w).join(' ') })); },
  cutPauses(id, g) {
    const c = doc.clips.find(c => c.id === id), a = c && assets.get(c.a); if (!c || c.lane !== 'main') throw Error('That clip isn’t on the main track'); if (!a?.peaks) throw Error('That clip has no sound to go by'); const seg = [];
    for (const [s, e] of loud(a)) { const x = Math.max(c.in, s - .08), y = Math.min(c.out, e + .1); if (y - x < .1) continue; const p = seg.at(-1); if (p && x - p[1] < g - .18) p[1] = y; else seg.push([x, y]); }
    if (!seg.length) throw Error('No clear sound in that clip'); if (seg[0][0] - c.in < g) seg[0][0] = c.in; if (c.out - seg.at(-1)[1] < g) seg.at(-1)[1] = c.out; const removed = c.out - c.in - seg.reduce((s, [x, y]) => s + y - x, 0), whole = seg.length === 1 && removed < .02; if (whole) return { gaps: 0, removed: 0 };
    doc.clips.splice(doc.clips.indexOf(c), 1, ...seg.map(([x, y], n) => ({ ...copy(c), id: n ? uid() : c.id, in: x, out: y, fadeIn: n ? 0 : c.fadeIn, fadeOut: n === seg.length - 1 ? c.fadeOut : 0 }))); view('edit'); asClaude(commit); return { gaps: Math.max(1, seg.length - 1), removed: +(removed / c.speed).toFixed(1), clips: seg.length };
  },
  applyFx(d, ids, old, mine) { const on = doc.clips.filter(c => ids.includes(c.id) && !isA(c)); for (const c of on) { const f = { def: { ...clean(d), id: d.id }, amt: 1 }, i = old ? c.fx.findIndex(f => f.def.name.toLowerCase() === String(old).toLowerCase()) : -1; if (i >= 0) c.fx[i] = f; else c.fx.push(f); } if (on.length) mine ? commit() : asClaude(commit); return on.length; },
  async addAsset(f) { if (isSample()) { doc = { name: 'New project', ratio: doc.ratio, off: {}, media: [], clips: [] }; sel = null; T = 0; } const a = await loadAsset(f); doc.media.push(a.id); asClaude(commit); shelve(a, true); return a; },
  placeAudio(a, t, v) { const c = newClip('a1', 'media', a.id, a.dur, { start: Math.max(0, t), vol: cl(Number.isFinite(v) ? v : .7, 0, 1) }); doc.clips.push(c); settle(c); commit(); return { clip: c.id, lane: c.lane, start: c.start }; },
  fxCard(d) { const n = document.createElement('div'); n.className = 'ac'; n.innerHTML = `<canvas width="320" height="180"></canvas><div class="row"><b></b><button class="pri">Apply</button><button>Adjust</button></div>`; n.querySelector('b').textContent = d.name; const k = n.firstChild, t0 = performance.now(), loop = t => { if (!n.isConnected && t - t0 > 1000) return; if (n.offsetParent) demo(k, d, calm ? 1.2 : (t - t0) / 1000); setTimeout(() => requestAnimationFrame(loop), 30); }; requestAnimationFrame(loop); const [x, y] = n.querySelectorAll('button'); x.onclick = () => { const c = cur(); if (!c || isA(c)) return toast('Select a clip first'); this.applyFx(d, [c.id], null, true); seek(c.start); play(); toast(`${d.name} added`); }; y.onclick = () => fxEdit(mine.find(m => m.id === d.id) || d); return n; },
  soundCard(a, placed) { const n = document.createElement('div'); n.className = 'ac'; n.innerHTML = `<div class="row"><button class="ib" aria-label="Play sound">${icon('play', 16)}</button><b></b><button class="pri">${placed ? 'Add again' : 'Add at playhead'}</button></div>`; n.querySelector('b').textContent = a.name.replace(/\.wav$/, ''); const [p, q] = n.querySelectorAll('button'), e = new Audio(a.url); e.onended = e.onpause = () => { p.innerHTML = icon('play', 16); }; p.onclick = () => { if (e.paused) { e.currentTime = 0; e.play().catch(() => { }); p.innerHTML = icon('pause', 16); } else e.pause(); }; q.onclick = () => { if (!assets.has(a.id)) return toast('That sound was in another project'); this.placeAudio(a, T); toast('Added to an audio track'); }; return n; },
  // A sheet of up to nine stills, made only when the user turns on Frames.
  async sheet() {
    const D = total(), src = D ? null : doc.media.map(i => assets.get(i)).find(a => a?.kind === 'video'); if (!D && !src) return null; const L = D || src.dur, n = Math.min(9, Math.max(1, Math.ceil(L))), [p, q] = RATIOS[doc.ratio], w = p > q ? 480 : 300, h = src ? Math.round(w * src.h / src.w) : Math.round(w * q / p), col = Math.min(3, n), S = document.createElement('canvas'); S.width = w * col; S.height = h * Math.ceil(n / col); const x = S.getContext('2d'), F = document.createElement('canvas'); F.width = w; F.height = h; const fx = F.getContext('2d'), mb = await media().catch(() => null), sinks = new Map();
    const grab = async (a, t) => { if (a.kind !== 'video') return null; await a.ready; if (mb && a.vt) { if (!sinks.has(a.id)) sinks.set(a.id, new mb.CanvasSink(a.vt, { width: Math.min(a.w, 640) })); const r = await sinks.get(a.id).getCanvas(Math.max(a.v0, t)).catch(() => null); if (r) return r.canvas; } return a.thumbs[cl(Math.floor(t / a.dur * a.thumbs.length), 0, a.thumbs.length - 1)]; };
    for (let i = 0; i < n; i++) { const t = (i + .5) / n * L; if (src) { const c = await grab(src, t); fx.fillRect(0, 0, w, h); if (c) fx.drawImage(c, 0, 0, w, h); } else { const pics = new Map(); for (const c of doc.clips) if (c.kind === 'media' && !isA(c) && on(c, t)) pics.set(c.id, await grab(assets.get(c.a) || {}, c.in + (t - c.start) * c.speed)); draw(fx, w, h, t, (c, a, s) => still(a, s) || pics.get(c.id)); } const X = i % col * w, Y = Math.floor(i / col) * h; x.drawImage(F, X, Y); x.fillStyle = '#000c'; x.fillRect(X, Y, 62, 24); x.fillStyle = '#fff'; x.font = '600 15px sans-serif'; x.fillText(t.toFixed(1) + ' s', X + 7, Y + 17); }
    return { what: src ? `the unplaced file ${src.name}` : 'the finished video', blob: await new Promise(r => S.toBlob(r, 'image/jpeg', .85)) };
  }
};
let link = null, shT, asked = null;
function share() { clearTimeout(shT); if (!link || isSample()) return; shT = setTimeout(() => link.doc('state').set(state()).catch(() => { }), 1500); }
// Where there is sound in a file, so pauses can be cut without hearing it.
function loud(a) { if (!a.peaks) return null; if (a.loud) return a.loud; const P = a.peaks, s = [...P].sort((x, y) => x - y), t = Math.max(.004, s[Math.floor(s.length * .1)] * 2.5), out = []; let b = -1, q = 0; for (let i = 0; i <= P.length; i++) { if (i < P.length && P[i] > t) { if (b < 0) b = i; q = i; } else if (b >= 0 && (i - q > 30 || i === P.length)) { if (q - b > 5) out.push([b / 100, q / 100]); b = -1; } } return a.loud = out.slice(0, 300); }
function offer(e) {
  asked = e; $('ask').hidden = !e; if (!e) return; $('ask').innerHTML = `${icon('spark', 18)}<p><b>Claude suggests an edit.</b> ${esc(e.note || '')}</p><button class="pri" id="ask-y">Apply</button><button class="ghost" id="ask-n">Dismiss</button>`; const done = () => { offer(null); link?.doc('edit').delete().catch(() => { }); };
  $('ask-n').onclick = done; $('ask-y').onclick = () => { stop(); const n = Array.isArray(e.clips) ? e.clips.map(k => { const w = doc.clips.find(c => c.id === k.id); return fixClip({ ...(w || {}), ...k, fx: k.fx ?? w?.fx }); }).filter(c => c.kind !== 'media' || assets.has(c.a)) : doc.clips, miss = (e.clips?.length || 0) - (e.clips ? n.length : 0); doc.clips = n; if (e.name) doc.name = String(e.name).slice(0, 60); if (RATIOS[e.ratio]) doc.ratio = e.ratio; if (e.off) doc.off = Object.fromEntries(LANES.filter(l => e.off[l]).map(l => [l, true])); for (const c of doc.clips) { settle(c); if (c.a && !doc.media.includes(c.a)) doc.media.push(c.a); } if (Array.isArray(e.highlights)) { doc.marks = []; for (const m of e.highlights) if (Number.isFinite(m?.at)) highlightQuiet(m.at, String(m.note || '').slice(0, 140)); } sel = null; view('edit'); asClaude(commit); done(); toast(miss ? `Applied, but ${miss} ${miss > 1 ? 'clips use' : 'clip uses'} a file that isn’t open` : 'Applied. Undo brings the old version back.'); };
}

/* ---------- small parts from the UI/UX Library ---------- */
// Tab Pill Glide: the front edge moves first and the back edge catches up.
function tabs(el, index) {
  const pill = el.firstElementChild; let was = -1; const place = go => { const b = [...el.querySelectorAll('button')], i = index(b), t = b[i]; if (!t || !t.offsetWidth) { pill.style.opacity = 0; b.forEach(x => x.setAttribute('aria-selected', false)); was = -1; return; } pill.style.opacity = 1; const d = '.32s cubic-bezier(.22,1,.36,1)'; pill.style.transition = go && was >= 0 ? i > was ? `right ${d},left ${d} .1s` : `left ${d},right ${d} .1s` : 'none'; pill.style.left = t.offsetLeft + 'px'; pill.style.right = el.clientWidth - t.offsetLeft - t.offsetWidth + 'px'; b.forEach((x, j) => x.setAttribute('aria-selected', j === i)); was = i; };
  new ResizeObserver(() => place()).observe(el); return { place };
}
// Origin-Aware Menu: grows out of the button that opened it.
let owner = null; const closeMenu = () => { menuEl.classList.remove('open'); owner = null; };
function menu(btn, items) {
  if (owner === btn) return closeMenu(); const m = menuEl; if (m.parentNode !== host()) host().append(m); m.innerHTML = items.map((t, i) => t === '-' ? '<hr>' : `<button role="menuitem" data-i="${i}">${esc(t[0])}</button>`).join(''); m.querySelectorAll('button').forEach(b => b.onclick = () => { closeMenu(); items[b.dataset.i][1](); });
  m.classList.remove('open'); m.style.transition = 'none'; const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, x = cl(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8), below = r.bottom + 8 + h < innerHeight, y = below ? r.bottom + 6 : Math.max(8, r.top - h - 6); m.style.left = x + 'px'; m.style.top = y + 'px'; m.style.transformOrigin = `${r.left + r.width / 2 - x}px ${below ? -8 : h + 8}px`; void m.offsetWidth; m.style.transition = ''; m.classList.add('open'); owner = btn; m.querySelector('button')?.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', e => { if (owner && !menuEl.contains(e.target) && !owner.contains(e.target)) closeMenu(); }, true);
document.addEventListener('keydown', e => { if (!owner) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const o = owner; closeMenu(); o.focus(); } else if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const b = [...menuEl.querySelectorAll('button')]; b[(b.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); } }, true);
// Hold to Confirm: fills while pressed, drains if released early.
function hold(b, fn) {
  b.classList.add('hold'); b.innerHTML = `<b></b><span>${b.textContent}</span>`; const f = b.firstChild; let p = 0, dir = 0, at = 0, raf = 0; const tick = t => { p = cl(p + dir * (t - at) / 1000 / (dir > 0 ? .8 : .35), 0, 1); at = t; f.style.transform = `scaleX(${p})`; if (p >= 1) { dir = 0; return fn(); } if (p > 0 || dir > 0) raf = requestAnimationFrame(tick); }, go = d => { dir = d; at = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  b.onpointerdown = e => { if (!e.button) go(1); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (dir > 0) { if (p < .5) toast('Press and hold to delete'); go(-1); } }; b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); go(1); } }; b.onkeyup = () => dir > 0 && go(-1); b.oncontextmenu = e => e.preventDefault();
}
// Toolbar tips with the shortcut drawn as a key.
let tipT; const tip = b => { const t = $('tip'); clearTimeout(tipT); if (!b) return t.classList.remove('on'); tipT = setTimeout(() => { t.innerHTML = esc(b.dataset.tip) + (b.dataset.key ? `<kbd>${esc(b.dataset.key)}</kbd>` : ''); const r = b.getBoundingClientRect(); t.style.left = cl(r.left + r.width / 2 - t.offsetWidth / 2, 6, innerWidth - t.offsetWidth - 6) + 'px'; t.style.top = (r.top > 60 ? r.top - t.offsetHeight - 8 : r.bottom + 8) + 'px'; t.classList.add('on'); }, 350); };
document.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') tip(e.target.closest?.('[data-tip]')); }); document.addEventListener('pointerdown', () => tip(null));

/* ---------- controls ---------- */
const mac = /Mac|iP/.test(navigator.platform || ''), ctl = mac ? '⌘' : 'Ctrl ';
for (const [i, ic, t, k] of [['split', 'split', 'Split at playhead', 'S'], ['dup', 'copy', 'Duplicate', 'D'], ['del', 'trash', 'Delete', 'Del'], ['mark', 'star', 'Highlight this moment', 'M'], ['undo', 'undo', 'Undo', ctl + 'Z'], ['redo', 'redo', 'Redo', ctl + (mac ? '⇧Z' : 'Y')], ['zout', 'minus', 'Zoom out', ''], ['zin', 'plus', 'Zoom in', ''], ['zfit', 'fit', 'Fit everything', 'F']]) { const b = $(i); b.innerHTML = icon(ic); b.dataset.tip = t; if (k) b.dataset.key = k; b.setAttribute('aria-label', t); }
$('nav').insertAdjacentHTML('beforeend', [['edit', 'Edit', 'pencil'], ['media', 'Media', 'image'], ['text', 'Text', 'text'], ['words', 'Words', 'words'], ['elements', 'Elements', 'elements'], ['effects', 'Effects', 'magic'], ['settings', 'Settings', 'gear'], 0, ['projects', 'Projects', 'folder'], ['export', 'Export', 'export']].map(t => t ? `<button id="${{ projects: 'projects', export: 'export' }[t[0]] || 'tab-' + t[0]}" data-p="${t[0]}" data-tip="${t[1]}" aria-label="${t[1]}">${icon(t[2], 17)}</button>` : '<s></s>').join(''));
$('pclose').innerHTML = icon('x', 15); $('pclose').onclick = () => pane('edit'); $('pfull').onclick = () => { grow(!isFull()); if (document.body.dataset.pane === 'effects') library(); }; $('fximport').innerHTML = icon('upload', 16); $('fxexport').innerHTML = icon('export', 16);
const nav = tabs($('nav'), b => b.findIndex(x => x.dataset.p === document.body.dataset.pane)); $('nav').querySelectorAll('button').forEach(b => b.onclick = () => pane(b.dataset.p));
const chat = o => { document.body.classList.toggle('chat', o); if (o) { if (!matchMedia('(pointer:coarse)').matches) $('ai-t').focus({ preventScroll: true }); } else $('ai-open').focus({ preventScroll: true }); }; $('ai-open').innerHTML = icon('chat', 20); $('ai-open').onclick = () => chat(true); addEventListener('keydown', e => { if (e.key === 'Escape' && !$('dlg').open) document.body.classList.contains('chat') ? chat(false) : isFull() ? grow(false) : 0; });
$('file').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await addFiles(f); };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); const r = $('tl').getBoundingClientRect(); mark(e.clientY > r.top && !isFull() ? laneAt(e.clientY) : null); }); addEventListener('dragleave', e => { if (!e.relatedTarget) { document.body.classList.remove('over'); mark(null); } });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); mark(null); if (exporting) return; const r = $('tl').getBoundingClientRect(), l = !isFull() && e.clientY > r.top && laneAt(e.clientY); addFiles(e.dataTransfer.files, l ? { lane: l, t: isSample() ? 0 : timeAt(e.clientX) } : null); });
$('play').onclick = () => playing ? stop() : play(); $('split').onclick = split; $('del').onclick = del; $('dup').onclick = dup; $('mark').onclick = () => { if (total()) toast(highlight() ? 'Highlighted. Name it in Projects.' : 'Highlight removed'); }; $('undo').onclick = () => step(undo, redo); $('redo').onclick = () => step(redo, undo);
$('zin').onclick = () => zoomTo(pps * 1.4); $('zout').onclick = () => zoomTo(pps / 1.4); $('zfit').onclick = fit; $('zoom').oninput = e => zoomTo(2 * 200 ** (e.target.value / 100)); $('tl').addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomTo(pps * Math.exp(-e.deltaY / 300)); } }, { passive: false });
grow(false); $('pname').onchange = e => { doc.name = e.target.value.trim() || 'Untitled'; commit(); };
addEventListener('keydown', e => {
  if ($('dlg').open || isFull() || owner || /^(TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.tagName === 'INPUT' && e.target.type !== 'range') return; const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (m && k === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); } else if (m && k === 'y') { e.preventDefault(); step(redo, undo); } else if (m) return;
  else if (k === ' ') { e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); playing ? stop() : play(); } else if (k === 's') split(); else if (k === 'd') dup(); else if (k === 'm') $('mark').click(); else if (k === 'f') fit(); else if (k === '/') { e.preventDefault(); chat(true); } else if (k === 'delete' || k === 'backspace') { e.preventDefault(); del(); } else if ((k === 'arrowleft' || k === 'arrowright') && e.target.type !== 'range') { e.preventDefault(); stop(); seek(T + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30)); }
});
addEventListener('keyup', e => { if (e.key === ' ' && e.target.tagName === 'BUTTON' && !$('dlg').open && !isFull()) e.preventDefault(); });
new ResizeObserver(() => { timeline(); invalidate(); }).observe($('tl'));
sample(); last = JSON.stringify(doc); T = 4.6; playIcon(); refresh(); fit(); { const m = laneEl.main; $('tl').scrollTop = Math.max(0, m.offsetTop + m.offsetHeight + 60 - $('tl').clientHeight); } AI = initAI(bridge); connect(); for (const a of assets.values()) wordsFor(a); resume().finally(startFolder); loadKit().then(due => { sideKey = ''; side(); if (due) syncKit(true); });
Promise.all(Object.entries(FONTS).map(([f, w]) => document.fonts.load(`${w} 40px "${f}"`))).then(() => { nav.place(); timeline(); invalidate(); }, () => { });
