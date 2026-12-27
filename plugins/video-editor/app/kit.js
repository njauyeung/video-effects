// The user's own UI/UX Library on GitHub (njauyeung/ui-ux-library).
// The page can't fetch GitHub directly, so live reads go through the viewer's Firecrawl connector. library.json beside this file is the starting copy.
import { use, local } from './env.js';
const RAW = 'https://raw.githubusercontent.com/njauyeung/ui-ux-library/main/', KEY = 'ved-kit';
export const kit = { items: [], at: 0, fresh: new Set(), live: false, updated: '' };
let mcp = null, codes = new Map();
const tidy = e => ({ id: String(e.id || '').slice(0, 80), title: String(e.title || e.id || '').slice(0, 80), cat: String(e.cat || e.category || 'other').slice(0, 30), desc: String(e.desc || e.description || '').slice(0, 300), src: String(e.src || e.source || '').slice(0, 60), file: /^[\w./-]+$/.test(e.file || '') && !String(e.file).includes('..') ? e.file : '' });
async function read(path) {
  if (!mcp) throw { code: 'server_not_connected' };
  const r = await mcp.callTool('Firecrawl', 'firecrawl_scrape', { url: RAW + path, formats: ['rawHtml'], maxAge: 0, objective: 'Read the user’s own UI library from GitHub for their video editor' }, { cache: false });
  const dig = v => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return null; } } if (!v || typeof v !== 'object') return null; if (typeof v.rawHtml === 'string') return v; for (const k of ['data', 'result', 'structuredContent']) { const d = dig(v[k]); if (d) return d; } return null; };
  let d = dig(r.payload); for (const b of r.result?.content || r.content || []) d ||= dig(b.text ?? b.resource?.text); if (!d) throw { code: 'unreadable' }; if (d.metadata?.statusCode >= 400) throw { code: 'missing' }; return d.rawHtml;
}
export async function loadKit() {
  let own = null; try { own = JSON.parse(localStorage.getItem(KEY)); } catch { }
  try { const j = await (await fetch('library.json')).json(); kit.items = j.items.map(tidy); kit.updated = j.updated; } catch { }
  if (own?.items?.length) { kit.items = own.items.map(tidy); kit.at = own.at; kit.updated = own.updated; }
  mcp = await use('mcp').catch(() => null) || null; kit.live = !!mcp;
  // After the first refresh by hand, it checks GitHub again by itself once a day.
  return !!mcp && !!kit.at && Date.now() - kit.at > 864e5;
}
export async function refreshKit() {
  const j = JSON.parse(await read('library.json')), list = (j.elements || []).filter(e => e.category !== 'charts').map(tidy).filter(e => e.id); if (!list.length) throw { code: 'unreadable' };
  const had = new Set(kit.items.map(e => e.id)); kit.fresh = new Set(list.filter(e => !had.has(e.id)).map(e => e.id)); const gone = [...had].filter(i => !list.some(e => e.id === i)).length; kit.items = list; kit.at = Date.now(); kit.updated = String(j.updated || ''); codes.clear(); try { localStorage.setItem(KEY, JSON.stringify({ at: kit.at, updated: kit.updated, items: list })); } catch { } return { added: kit.fresh.size, removed: gone };
}
// The source of one piece, trimmed of imports and comments.
export async function kitCode(id) {
  const e = kit.items.find(e => e.id === id); if (!e) throw Error('No piece with that id'); if (codes.has(id)) return codes.get(id);
  const s = (await read(e.file || `app/src/components/kokonutui/${encodeURIComponent(e.id)}.tsx`)).replace(/base64,[A-Za-z0-9+/=]{80,}/g, 'base64,…').replace(/^import[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\n{3,}/g, '\n\n').slice(0, 26000); codes.set(id, s); return s;
}
export const kitSay = c => ({ server_not_connected: local ? 'This is the saved copy of your library' : 'Connect Firecrawl in your Claude settings to read your library live', not_granted: 'Firecrawl isn’t allowed for this page', not_in_manifest: 'Firecrawl isn’t allowed for this page', approval_required: 'That needed your approval', needs_reauth: 'Reconnect Firecrawl in your Claude settings', rate_limited: 'Too many requests. Try again in a minute.', missing: 'That file isn’t in the repo', blocked_by_policy: 'Firecrawl isn’t available to this page' })[c] || 'Couldn’t reach your GitHub library just now';
export const findKit = q => { const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); return kit.items.filter(e => w.every(x => `${e.title} ${e.cat} ${e.desc} ${e.id}`.toLowerCase().includes(x))); };
// A web search through the same connector, for finding music and sounds.
export async function webSearch(query) {
  if (!mcp) throw Error('Connect Firecrawl in Claude to search for audio'); const r = await mcp.callTool('Firecrawl', 'firecrawl_search', { query, limit: 8, sources: ['web'], domainTools: false, lane: 'instant', objective: 'Find free music or sound effects to download for a video' }, { cache: false });
  const dig = v => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return null; } } if (!v || typeof v !== 'object') return null; if (Array.isArray(v.web)) return v.web; for (const k of ['data', 'result', 'structuredContent']) { const d = dig(v[k]); if (d) return d; } return null; };
  let d = dig(r.payload); for (const b of r.result?.content || r.content || []) d ||= dig(b.text ?? b.resource?.text); return (d || []).filter(x => typeof x.url === 'string').map(x => ({ url: x.url, title: String(x.title || x.url).slice(0, 160), description: String(x.description || '') }));
}
