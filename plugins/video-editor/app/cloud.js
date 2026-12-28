// OneDrive through the Microsoft 365 connector, for when the editor is open inside Claude and has no folder on the computer.
// It can make a project's folders, keep its project file there, and load and save effects. Footage is too large to send this way.
import { use } from './env.js';
import { names, mainName, fxFile } from './folder.js';
const S = 'Microsoft 365'; let mcp = null; export const cloud = { on: false, at: null, err: '' };
// The Videos folder comes from the artifact's private data: live/onedrive = { drive, path, homes }. path is where Videos sits from the
// top of the drive. homes names the folder of a project that was set up outside the editor: { project id: { name } }.
// The folders inside are looked up by name, so they can be moved or remade.
export async function link(c) { cloud.at = c?.drive && c.path ? { ...c, name: c.path.split('/').pop() } : null; if (!cloud.at) { cloud.on = false; return false; } mcp ||= await use('mcp').catch(() => null); return cloud.on = !!mcp; }
async function call(tool, input) { const r = await mcp.callTool(S, tool, input), B = r?.result?.content || r?.content || []; const t = B.map(b => b.text || b.resource?.text || '').filter(Boolean).join('\n'); return t || (typeof r?.payload === 'string' ? r.payload : JSON.stringify(r?.payload ?? '')); }
export const say = e => e?.say || ({ server_not_connected: 'Microsoft 365 isn’t connected in your Claude.', not_granted: 'OneDrive isn’t allowed for this page. You can allow it from the artifact’s Permissions menu.' })[e?.code] || 'OneDrive didn’t answer. Try again.';
const entry = /^(.+) \((folder|[^()]*?), ?([\d,.]+) ?bytes?\) (file:\/\/\/\S+)$/gm;
const where = parts => `file:///${cloud.at.drive}/${[...cloud.at.path.split('/'), ...parts].map(encodeURIComponent).join('/')}`;
export async function list(id) { const t = await call('read_resource', { uri: Array.isArray(id) ? where(id) : `file:///${cloud.at.drive}/${id}` }); return [...t.matchAll(entry)].map(m => ({ name: m[1], folder: m[2] === 'folder', size: +m[3].replace(/\D/g, ''), uri: m[4], id: m[4].split('/').pop() })); }
const json = t => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); return JSON.parse(t.slice(a, b + 1)); }, idOf = t => /itemId: (\S+)/.exec(t)?.[1];
let ids = null; async function place() { if (ids) return ids; const a = await list([]), f = (L, n) => L.find(x => x.folder && x.name === n)?.id, as = f(a, 'assets'), pr = f(a, 'projects'), in1 = as ? await list(as) : [], fx = f(in1, 'effects'); if (!as || !pr || !fx) throw { say: 'Your Videos folder in OneDrive has no assets, assets/effects or projects folder yet. If they are on your computer, OneDrive may still be syncing.' }; return ids = { assets: as, projects: pr, effects: fx, transitions: f(in1, 'transitions') }; }
const dirFor = async d => { await place(); return d.cat !== 'Transition' ? ids.effects : ids.transitions ||= await folder(ids.assets, 'transitions'); };
// A project's folder that already exists, by name.
export async function homeOf(name) { const L = await list(['projects', name]), m = L.find(x => x.folder && x.name === mainName); if (!m) throw Error('no drafts folder'); return { drive: cloud.at.drive, root: m.id, main: m.id, name }; }
// Effects are read once and remembered until their file changes size, or everything is read again with fresh.
export async function effects(fresh) {
  let old = {}; if (!fresh) try { old = JSON.parse(localStorage.getItem('ved-cloud-fx2')) || {}; } catch { } const both = async () => { const p = await place(), A = (await list(p.effects)).map(f => ({ ...f, dir: 'effects' })); return p.transitions ? [...A, ...(await list(p.transitions)).map(f => ({ ...f, dir: 'transitions' }))] : A; }, L = (await both()).filter(f => f.name !== 'removed' && (f.folder || /\.json$/i.test(f.name))), out = {}, todo = []; for (const f of L) { const k = f.id + '/' + f.size; if (old[k]) out[k] = old[k]; else todo.push([k, f]); }
  const read = async f => { if (!f.folder) return json(await call('read_resource', { uri: f.uri })); try { return json(await call('read_resource', { uri: where(['assets', f.dir, f.name, f.name + '.json']) })); } catch { } const j = (await list(f.id)).find(x => /\.json$/i.test(x.name)); if (!j) throw 0; return json(await call('read_resource', { uri: j.uri })); };
  await Promise.all([0, 1, 2, 3].map(async () => { let q; while (q = todo.shift()) try { out[q[0]] = { file: q[1].name, item: q[1].id, d: await read(q[1]) }; } catch { } })); try { localStorage.setItem('ved-cloud-fx2', JSON.stringify(out)); } catch { } return Object.values(out);
}
const up = (parentItemId, filename, content) => call('sharepoint_upload_file', { driveId: cloud.at.drive, parentItemId, filename, ...(typeof content === 'string' ? { content } : { contentBase64: b64(content) }), conflictBehavior: 'replace' }), b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const folder = async (parentItemId, name) => { const i = idOf(await call('sharepoint_create_folder', { driveId: cloud.at.drive, parentItemId, name })); if (!i) throw Error('folder'); return i; };
// An effect's folder holds its settings and a short preview.
export async function putFx(d, item, film) { const n = fxFile(d), at = item || (await list(await dirFor(d))).find(f => f.folder && f.name === n)?.id || await folder(await dirFor(d), n), was = item ? (await list(at)).find(f => /\.json$/i.test(f.name))?.name.replace(/\.json$/i, '') : ''; await up(at, (was || n) + '.json', JSON.stringify(d, null, 1)); if (film && film.length < 1e6) await up(at, (was || n) + '.mp4', film); }
export const dropFx = item => call('sharepoint_delete_item', { driveId: cloud.at.drive, itemId: item });
export async function newProject(name) { const n = name.trim().replace(/[\\/:*?"<>|#%]/g, '-').replace(/^[. ]+|[. ]+$/g, '').slice(0, 100), mk = folder; const { projects } = await place(); if ((await list(projects)).some(f => f.name.toLowerCase() === n.toLowerCase())) throw { say: `There is already a project called ${n}.` }; const root = await mk(projects, n), ids = {}; for (const s of names) ids[s] = await mk(root, s); return { drive: cloud.at.drive, root, main: ids[mainName], name: n }; }
export const putProject = (home, text) => up(home.main, 'project.json', text), putDoc = (home, name, text) => up(home.main, name, text);
// The running list of what the user likes, beside the shared assets.
const LOG = 'video-preferences.md';
export async function getPrefs() { try { const t = await call('read_resource', { uri: where(['assets', LOG]) }); return t.slice(Math.max(0, t.indexOf('# Video preferences'))); } catch (e) { if (/not.?found/i.test(String(e?.message))) return ''; throw e; } }
export async function getMoves() { try { const t = await call('read_resource', { uri: where(['assets', 'transitions', 'transitions.md']) }); return t.slice(Math.max(0, t.indexOf('# Transitions'))); } catch (e) { if (/not.?found/i.test(String(e?.message))) return ''; throw e; } }
export const putMoves = async t => up(await dirFor({ cat: 'Transition' }), 'transitions.md', t);
export const putPrefs = async t => up((await place()).assets, LOG, t);
