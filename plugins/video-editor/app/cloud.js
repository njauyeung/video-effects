// OneDrive through the Microsoft 365 connector, for when the editor is open inside Claude and has no folder on the computer.
// It can make a project's folders, keep its project file there, and load and save effects. Footage is too large to send this way.
import { names, fxFile } from './folder.js';
const S = 'Microsoft 365'; let mcp = null; export const cloud = { on: false, at: null, err: '' };
// The Videos folder comes from the artifact's private data: live/onedrive = { drive, videos, effects, name }.
export async function link(c) { cloud.at = c?.drive && c.videos ? c : null; if (!cloud.at) { cloud.on = false; return false; } mcp ||= await window.claude?.use?.('mcp').catch(() => null); return cloud.on = !!mcp; }
async function call(tool, input) { const r = await mcp.callTool(S, tool, input), B = r?.result?.content || r?.content || []; const t = B.map(b => b.text || b.resource?.text || '').filter(Boolean).join('\n'); return t || (typeof r?.payload === 'string' ? r.payload : JSON.stringify(r?.payload ?? '')); }
export const say = e => ({ server_not_connected: 'Microsoft 365 isn’t connected in your Claude.', not_granted: 'OneDrive isn’t allowed for this page. You can allow it from the artifact’s Permissions menu.' })[e?.code] || 'OneDrive didn’t answer. Try again.';
const entry = /^(.+) \((folder|[^()]*?), ?([\d,.]+) ?bytes?\) (file:\/\/\/\S+)$/gm;
export async function list(id) { const t = await call('read_resource', { uri: `file:///${cloud.at.drive}/${id}` }); return [...t.matchAll(entry)].map(m => ({ name: m[1], folder: m[2] === 'folder', size: +m[3].replace(/\D/g, ''), uri: m[4], id: m[4].split('/').pop() })); }
const json = t => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); return JSON.parse(t.slice(a, b + 1)); }, idOf = t => /itemId: (\S+)/.exec(t)?.[1];
// Effects are read once and remembered until their file changes size, or everything is read again with fresh.
export async function effects(fresh) {
  let old = {}; if (!fresh) try { old = JSON.parse(localStorage.getItem('ved-cloud-fx')) || {}; } catch { } const L = (await list(cloud.at.effects)).filter(f => !f.folder && /\.json$/i.test(f.name)), out = {}, todo = []; for (const f of L) { const k = f.id + '/' + f.size; if (old[k]) out[k] = old[k]; else todo.push([k, f]); }
  await Promise.all([0, 1, 2, 3].map(async () => { let q; while (q = todo.shift()) try { out[q[0]] = { file: q[1].name, item: q[1].id, d: json(await call('read_resource', { uri: q[1].uri })) }; } catch { } })); try { localStorage.setItem('ved-cloud-fx', JSON.stringify(out)); } catch { } return Object.values(out);
}
const up = (parentItemId, filename, content) => call('sharepoint_upload_file', { driveId: cloud.at.drive, parentItemId, filename, content, conflictBehavior: 'replace' });
export const putFx = d => up(cloud.at.effects, fxFile(d), JSON.stringify(d, null, 1));
export const dropFx = item => call('sharepoint_delete_item', { driveId: cloud.at.drive, itemId: item });
export async function newProject(name) { const n = name.trim().replace(/[\\/:*?"<>|#%]/g, '-').replace(/^[. ]+|[. ]+$/g, '').slice(0, 100), mk = async (p, q) => { const i = idOf(await call('sharepoint_create_folder', { driveId: cloud.at.drive, parentItemId: p, name: q })); if (!i) throw Error('folder'); return i; }; if ((await list(cloud.at.videos)).some(f => f.name.toLowerCase() === n.toLowerCase())) throw { say: `There is already a folder called ${n}.` }; const root = await mk(cloud.at.videos, n), ids = {}; for (const s of names) ids[s] = await mk(root, s); return { drive: cloud.at.drive, root, main: ids['03_main'], name: n }; }
export const putProject = (home, text) => up(home.main, 'project.json', text);
