// The running list of transitions: ones that are ready to use, and ones seen somewhere that still need building.
// It is kept as a table in assets/transitions/transitions.md, so it can be read and edited anywhere.
const COL = ['name', 'status', 'what', 'use', 'seen', 'added'], HEAD = '| Transition | Status | What happens | Best for | Seen in | Added |\n|---|---|---|---|---|---|';
export const READY = 'Ready', TODO = 'To build', keyOf = n => String(n || '').trim().toLowerCase();
const one = (v, n = 400) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), cell = v => one(v).replace(/\\/g, '\\\\').replace(/\|/g, '\\|') || '-';
export const row = r => ({ name: one(r.name, 60), status: r.status === READY ? READY : TODO, what: one(r.what), use: one(r.use, 200), seen: one(r.seen, 300), added: /^\d{4}-\d\d-\d\d$/.test(r.added) ? r.added : new Date().toLocaleDateString('en-CA') });
const isHead = l => /^\|\s*transition\s*\|\s*status\s*\|/i.test(l);
export function parse(md) {
  const L = String(md || '').split('\n'), i = L.findIndex(isHead), out = []; if (i < 0) return out;
  for (let k = i + 2; k < L.length && L[k].trim().startsWith('|'); k++) { const c = L[k].trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map(v => v.trim().replace(/\\([\\|])/g, '$1')).map(v => v === '-' ? '' : v); if (c[0]) out.push(row(Object.fromEntries(COL.map((n, j) => [n, c[j]])))); }
  return out;
}
const INTRO = '# Transitions\n\nEvery transition worth keeping. **Ready** ones have a folder here and are in the editor. **To build** ones were seen somewhere and still need making.\n';
// Only the table is rewritten. Anything written above or below it stays.
export function write(md, rows) {
  const T = [HEAD, ...[...rows].sort((a, b) => (a.status !== READY) - (b.status !== READY) || a.name.localeCompare(b.name)).map(r => `| ${COL.map(n => cell(r[n])).join(' | ')} |`)].join('\n'), L = String(md || '').split('\n'), i = L.findIndex(isHead);
  if (i < 0) return `${(String(md || '').trim() || INTRO.trim())}\n\n${T}\n`; let e = i; while (e < L.length && L[e].trim().startsWith('|')) e++;
  return [...L.slice(0, i), T, ...L.slice(e)].join('\n').replace(/\n*$/, '\n');
}
// first wins where both say something; second fills the gaps and adds what is new.
export function join(first, second, gone = []) { const m = new Map(first.map(r => [keyOf(r.name), { ...r }])), no = new Set(gone.map(keyOf)); for (const r of second) { const k = keyOf(r.name), a = m.get(k); if (a) { for (const n of COL) if (!a[n]) a[n] = r[n]; } else if (!no.has(k)) m.set(k, { ...r }); } return [...m.values()]; }
