// Turns the difference between two versions of a project into plain sentences, for the edit log.
const at = s => `${Math.floor(s / 60)}:${(Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`, len = c => (c.out - c.in) / c.speed, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const lane = l => l === 'main' ? 'Main' : (l[0] === 'o' ? 'Layer ' : 'Audio ') + l[1], WORDS = { vol: 'volume', zoom: 'size', size: 'size', x: 'position', y: 'position', rot: 'rotation', op: 'opacity', round: 'corners', fit: 'framing', fadeIn: 'fade in', fadeOut: 'fade out', look: 'colour', color: 'colour', bg: 'background', font: 'font', style: 'style', w: 'width', h: 'height', set: 'pictures' };
// name(clip) and file(id) give readable names. Returns [{ what, key }]; key lets repeated tweaks to one thing collapse into one line.
export function describe(a, b, name, file) {
  const out = [], say = (what, key = what) => out.push({ what, key }), A = new Map(a.clips.map(c => [c.id, c])), B = new Map(b.clips.map(c => [c.id, c])), add = b.clips.filter(c => !A.has(c.id)), gone = a.clips.filter(c => !B.has(c.id)), used = new Set();
  if (a.name !== b.name) say(`Renamed the project to “${b.name}”`, 'name'); if (a.ratio !== b.ratio) say(`Changed the shape to ${b.ratio}`, 'ratio');
  const inn = (b.media || []).filter(i => !(a.media || []).includes(i)), rem = (a.media || []).filter(i => !(b.media || []).includes(i)); if (inn.length) say(inn.length > 3 ? `Imported ${inn.length} files` : `Imported ${inn.map(file).join(', ')}`); if (rem.length) say(`Removed ${rem.length > 3 ? rem.length + ' files' : rem.map(file).join(', ')} from media`);
  for (const c of b.clips) { // pieces cut from a clip that is still there
    const o = A.get(c.id); if (!o || !c.a) continue; const bits = add.filter(k => !used.has(k) && k.a === c.a && k.lane === c.lane && k.in >= o.in - .001 && k.out <= o.out + .001); if (!bits.length || o.out - c.out < .01 && o.in === c.in) continue;
    bits.forEach(k => used.add(k)); used.add(c); const cut = len(o) - len(c) - bits.reduce((s, k) => s + len(k), 0); say(cut > .05 ? `Cut ${cut.toFixed(1)} s out of ${name(c)}, leaving ${bits.length + 1} pieces` : `Split ${name(c)} at ${at(bits[0].start)}`);
  }
  for (const c of gone.length > 4 ? [] : gone) say(`Removed ${name(c)} from ${lane(c.lane)}`); if (gone.length > 4) say(`Removed ${gone.length} clips`);
  const fresh = add.filter(k => !used.has(k)); if (fresh.length > 4) say(`Added ${fresh.length} clips`); else for (const c of fresh) say(`Added ${name(c)} to ${lane(c.lane)} at ${at(c.start)}`);
  let few = 0; for (const c of b.clips) {
    const o = A.get(c.id); if (!o || used.has(c) || ++few > 60) continue; const n = name(c), k = c.id;
    if (o.lane !== c.lane) say(`Moved ${n} to ${lane(c.lane)}`, k + 'lane'); else if (c.lane !== 'main' && !c.cap && !(c.link && o.link && Math.abs(c.link.d - o.link.d) < .01 && c.link.t === o.link.t) && Math.abs(o.start - c.start) > .01 && o.in === c.in && o.out === c.out) say(`Moved ${n} to ${at(c.start)}`, k + 'move');
    if (c.link && (!o.link || o.link.t !== c.link.t || o.link.a !== c.link.a)) say(`Pinned ${n} to ${c.link.w ? `“${c.link.w}”` : 'its frame'}`, k + 'pin'); else if (o.link && !c.link) say(`Unpinned ${n}`, k + 'pin'); if (c.cap && o.cap && !same(o.cap, c.cap)) say('Changed the captions', k + 'cap');
    if (!c.cap && (o.in !== c.in || o.out !== c.out)) say(`Trimmed ${n} to ${len(c).toFixed(1)} s`, k + 'trim'); if (o.speed !== c.speed) say(`Set the speed of ${n} to ${c.speed}×`, k + 'speed'); if (o.text !== c.text) say(`Changed text to “${String(c.text).replace(/\s+/g, ' ').slice(0, 60)}”`, k + 'text');
    const f = o.fx.map(x => x.def.name), g = c.fx.map(x => x.def.name); g.filter(x => !f.includes(x)).forEach(x => say(`Added the effect ${x} to ${n}`)); f.filter(x => !g.includes(x)).forEach(x => say(`Removed the effect ${x} from ${n}`)); if (same(f, g) && !same(o.fx, c.fx)) say(`Adjusted ${g.join(', ')} on ${n}`, k + 'amt');
    const w = [...new Set(Object.keys(WORDS).filter(p => !same(o[p], c[p])).map(p => WORDS[p]))]; if (w.length) say(`Changed the ${w.join(' and ')} of ${n}`, k + w.join());
  }
  const order = d => d.clips.filter(c => c.lane === 'main' && A.has(c.id) && B.has(c.id)).map(c => c.id).join(); if (order(a) !== order(b) && !out.length) say('Reordered the main track');
  const M = d => d.marks || []; for (const m of M(b)) { const o = M(a).find(k => k.id === m.id); if (!o) say(`Highlighted ${at(m.t)}${m.note ? `: ${m.note}` : ''}`); else if (o.note !== m.note) say(`Named the highlight at ${at(m.t)} “${m.note}”`, m.id); } for (const m of M(a)) if (!M(b).some(k => k.id === m.id)) say(`Removed the highlight at ${at(m.t)}`);
  for (const l of Object.keys({ ...a.off, ...b.off })) if (!a.off?.[l] !== !b.off?.[l]) say(`${b.off?.[l] ? l[0] === 'o' ? 'Hid' : 'Muted' : l[0] === 'o' ? 'Showed' : 'Unmuted'} ${lane(l)}`, 'off' + l);
  return out;
}
