// A project that lives in a folder on the person's computer. Two ways in:
// desk: the editor installed as an app from the Claude desktop app. It reads and writes the folder itself.
// pick: a browser. The folder is chosen once and can only be read, so the project file is downloaded by hand.
const NOW = { stages: [['01_raw', 'Footage, sound and pictures'], ['02_references', 'What it should look like'], ['03_drafts', 'The timeline and first cuts'], ['04_exports', 'Finished videos']], main: '03_drafts', final: '04_exports', audio: '01_raw' };
const EARLIER = [
  { stages: [['01_raw', 'Footage, photos and graphics'], ['02_audio', 'Music, voice and sounds'], ['03_main', 'The project file'], ['04_final', 'Drafts and finished videos']], main: '03_main', final: '04_final', audio: '02_audio' },
  { stages: [['01_raw', 'Raw footage'], ['02_b-roll', 'B-roll'], ['03_graphics', 'Graphics'], ['04_audio', 'Audio'], ['05_main', 'Project file']], main: '05_main', final: '05_main', audio: '04_audio', image: '03_graphics', made: '02_b-roll' }
];
let L0 = NOW; export let STAGES = NOW.stages, MAIN = NOW.main, PROJECT = MAIN + '/project.json', FINAL = NOW.final;
// Projects made with an earlier set of folders keep them.
function plan() { L0 = find(NOW.main + '/project.json') ? NOW : EARLIER.find(l => find(l.main + '/project.json')) || NOW; STAGES = L0.stages; MAIN = L0.main; PROJECT = MAIN + '/project.json'; FINAL = L0.final; }
export const draftsIn = () => L0 === NOW ? NOW.main : FINAL;
// The Videos folder: assets holds what every project shares, projects holds one folder for each video.
export const SHARED = [['audio', 'Sounds and music'], ['videos', 'Clips any project can use'], ['graphics', 'Logos and overlays'], ['fonts', 'Fonts'], ['effects', 'Effects'], ['transitions', 'Transitions']], lib = { home: '', root: '', files: [], fx: [], picked: null };
const TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };
export const typeOf = n => TYPES[/\.([^.]+)$/.exec(n)?.[1].toLowerCase()] || '', kindOf = n => typeOf(n).split('/')[0] || 'file', stageFor = (kind, made) => (made && L0.made) || (kind === 'image' && L0.image) || (kind === 'audio' ? L0.audio : '01_raw');
const leaf = p => p.split('/').pop(), up = p => p.split('/').slice(0, -1).join('/');
// Nothing outside the chosen folder can be named.
export function inside(p) { p = String(p ?? '').trim().replace(/^\.?\//, '').replace(/\/+$/, ''); if (!p || /[\\\0]/.test(p) || p.split('/').some(s => !s.trim() || s === '.' || s === '..' || s.startsWith('.'))) throw Error(`“${p}” isn’t a path inside the project folder`); return p; }
const clean = n => n.replace(/[\\/:*?"<>|\0]/g, '-').replace(/^\.+/, '').slice(0, 120) || 'file';

import { use } from './env.js';
let D = null; // the desktop API
export const desk = () => D;
export const disk = { mode: null, root: '', name: '', files: [], picked: null, install: null, can: false };
export async function start() { try { D = await use('desktop'); } catch { } disk.can = !!D?.fs; if (!disk.can && D?.install) { try { disk.install = await D.install.state(); } catch { } } if (disk.can) icon().catch(() => { }); return disk; }
async function icon() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#0c0c0d'; x.beginPath(); x.roundRect(20, 20, 216, 216, 50); x.fill(); x.fillStyle = '#3a3a42'; x.beginPath(); x.roundRect(58, 84, 88, 34, 9); x.roundRect(110, 162, 88, 34, 9); x.fill(); x.fillStyle = '#2f5cff'; x.beginPath(); x.roundRect(58, 123, 140, 34, 9); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(125, 62, 7, 142, 4); x.fill(); await D.app.dock.setIcon(c.toDataURL('image/png')); }
export const allowed = async () => disk.can && await D.permissions.state('full-access').catch(() => '') === 'granted';
export async function getApp() { const s = disk.install; return s === 'installed' && D.install.open ? D.install.open() : D.install.request(); }
export const askAgain = () => D.permissions.manage();
// line hears each line as it comes, from both outputs; child hands over the process so it can be stopped.
export const run = (cmd, args, { line, child } = {}) => new Promise((ok, no) => { let o = '', e = ''; const p = D.childProcess.spawn(cmd, args), cut = f => { let b = ''; return d => { b += d; const L = b.split(/[\r\n]+/); b = L.pop(); for (const l of L) if (l) f(l); }; }, a = line && cut(line), z = line && cut(line); child?.(p); p.stdout.on('data', d => { o += d; a?.(d); }); p.stderr.on('data', d => { e = (e + d).slice(-20000); z?.(d); }); p.on('error', no); p.on('close', c => c ? no(Error(e.trim() || cmd + ' stopped')) : ok(o)); });
const at = (p, root = disk.root) => root + '/' + p;

export async function choose(what = 'Choose your project folder. OneDrive is under Locations.') {
  const os = await D.os.platform(); let p = '';
  try { if (os === 'darwin') p = await run('/usr/bin/osascript', ['-e', 'tell me to activate', '-e', `POSIX path of (choose folder with prompt "${what}")`]); else if (os === 'win32') p = await run('powershell', ['-NoProfile', '-STA', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; if ($d.ShowDialog() -eq "OK") { $d.SelectedPath }']); else p = await run('zenity', ['--file-selection', '--directory']); }
  catch (e) { if (/cancel|-128/i.test(e.message)) return ''; throw e; } return p.trim().replace(/\\/g, '/').replace(/(.)\/+$/, '$1');
}
export async function open(root) { const s = await D.fs.stat(root); if (!s.isDirectory) throw Error('Not a folder'); Object.assign(disk, { mode: 'desk', root, name: leaf(root), picked: null }); await scan(); if (await isLib(up(up(root)))) await openLib(up(up(root))).catch(() => { }); return disk; }
export function openPicked(list) { const m = new Map(); let name = ''; for (const f of list) { const p = f.webkitRelativePath.split('/'); name = p.shift(); if (p.length && !p.some(s => s.startsWith('.'))) m.set(p.join('/'), f); } Object.assign(disk, { mode: 'pick', root: '', name, picked: m }); return scan().then(() => disk); }
export function close() { Object.assign(disk, { mode: null, root: '', name: '', files: [], picked: null }); plan(); }
export const staged = () => disk.dirs?.filter(d => STAGES.some(([s]) => s === d)).length || 0;
export async function setUp() { for (const [s] of STAGES) await D.fs.mkdir(at(s), { recursive: true }); await scan(); }

export async function scan() {
  const out = [], dirs = new Set(), file = (path, size, mtime) => ({ path, name: leaf(path), dir: up(path), stage: path.includes('/') ? path.split('/')[0] : '', kind: kindOf(path), size, mtime });
  if (disk.mode === 'pick') for (const [p, f] of disk.picked) { out.push(file(p, f.size, f.lastModified)); if (p.includes('/')) dirs.add(p.split('/')[0]); }
  else { const walk = async (rel, deep) => { const L = await D.fs.readdir(rel ? at(rel) : disk.root), F = []; for (const e of L) { if (e.name.startsWith('.') || e.isSymbolicLink || out.length > 3000) continue; const p = rel ? rel + '/' + e.name : e.name; if (e.isDirectory) { if (!rel) dirs.add(e.name); if (deep < 5) await walk(p, deep + 1).catch(() => { }); } else if (e.isFile) F.push(p); } for (let i = 0; i < F.length; i += 16) await Promise.all(F.slice(i, i + 16).map(async p => { try { const s = await D.fs.stat(at(p)); out.push(file(p, s.size, s.mtimeMs)); } catch { } })); }; await walk('', 0); }
  disk.dirs = [...dirs]; disk.files = out.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })); plan(); return disk.files;
}
export const scanOne = p => D.fs.stat(at(p)).catch(e => { if (/^ENOENT/.test(e.message)) return null; throw e; });
export const find = p => disk.files.find(f => f.path === p);
// Big files are read in pieces, because one read has a size limit.
let tmp;
export async function read(path, tell, root = disk.root) {
  path = inside(path); if (root === disk.root && disk.mode === 'pick') { const f = disk.picked.get(path); if (!f) throw Error('missing'); return new File([f], leaf(path), { type: f.type || typeOf(path) }); }
  const size = (await D.fs.stat(at(path, root))).size, B = [], whole = async () => { B.push(await D.fs.readFile(at(path, root))); }; let big = size >= 24e6;
  if (!big) try { await whole(); } catch (e) { if (!/^EFBIG/.test(e.message)) throw e; big = true; }
  if (big) {
    const win = await D.os.platform() === 'win32'; tmp ||= `${(await D.os.tmpdir()).replace(/\/$/, '')}/video-editor-${Math.random().toString(36).slice(2)}`; let step = 16; const MB = 1048576;
    for (let o = 0; o < size;) { const t = tmp + '-' + Math.random().toString(36).slice(2); if (win) { await whole(); break; } try { await run('/bin/dd', [`if=${at(path, root)}`, `of=${t}`, 'bs=1048576', `skip=${o / MB}`, `count=${step}`]); const b = await D.fs.readFile(t); if (!b.length) throw Error('empty read'); B.push(new Blob([b])); o += b.length; tell?.(Math.min(1, o / size)); if (b.length < step * MB) break; } catch (e) { if (!/^EFBIG/.test(e.message) || step === 1) throw e; step /= 4; } finally { D.fs.rm(t, { force: true }).catch(() => { }); } }
  }
  const f = new File(B, leaf(path), { type: typeOf(path) }); if (f.size !== size) throw Error('The file changed while it was being read'); return f;
}
export async function text(path) { return disk.mode === 'pick' ? (disk.picked.has(path) ? disk.picked.get(path).text() : null) : await D.fs.exists(at(path)) ? D.fs.readFile(at(path), 'utf8') : null; }
export async function put(path, s) { path = inside(path); await D.fs.mkdir(at(up(path)), { recursive: true }); const t = at(up(path) + '/.' + leaf(path) + '.tmp'); await D.fs.writeFile(t, s, 'utf8'); await D.fs.rename(t, at(path)); }
export async function keepCopy(from, to) { await D.fs.copyFile(at(inside(from)), at(inside(to))); }
async function free(path) { const m = /^(.*?)(\.[^./]*)?$/.exec(path); let p = path, n = 2; while (await D.fs.exists(at(p))) p = `${m[1]} ${n++}${m[2] || ''}`; return p; }
// Copies an imported file into its stage. A file that is already there, by name and size, is used as it is.
export async function bring(f, stage, name = f.name) {
  const want = stage + '/' + clean(name), same = find(want); if (same?.size === f.size) return want; await D.fs.mkdir(at(stage), { recursive: true }); const p = await free(want), t = at(stage + '/.' + leaf(p) + '.part'), N = 8388608; await D.fs.writeFile(t, new Uint8Array(0));
  for (let o = 0; o < f.size; o += N) await D.fs.appendFile(t, new Uint8Array(await f.slice(o, o + N).arrayBuffer())); await D.fs.rename(t, at(p)); await scan(); return p;
}
export async function move(from, to) { from = inside(from); to = inside(to); const f = find(from); if (!f) throw Error(`There is no ${from}`); if (/\.[^./]+$/.test(from) && !/\.[^./]+$/.test(leaf(to))) to += '/' + leaf(from); if (from === to) return to; if (from.startsWith(MAIN + '/')) throw Error('The project file and transcripts stay in ' + MAIN); if (await D.fs.exists(at(to))) throw Error(`${to} already exists`); await D.fs.mkdir(at(up(to)), { recursive: true }); await D.fs.rename(at(from), at(to)); return to; }
export const reveal = p => D.shell.showItemInFolder(p ? at(p) : disk.root);
// Finder's own previews, so a clip shows its picture before it is opened.
export async function peek(path, root = disk.root) { if (!disk.can || !root || await D.os.platform() !== 'darwin') return null; const d = `${(await D.os.tmpdir()).replace(/\/$/, '')}/video-editor-peek-${Math.random().toString(36).slice(2)}`; await D.fs.mkdir(d, { recursive: true }); try { await run('/usr/bin/qlmanage', ['-t', '-s', '264', '-o', d, at(path, root)]); const i = new Image(); i.src = 'data:image/png;base64,' + await D.fs.readFile(`${d}/${leaf(path)}.png`, 'base64'); await i.decode(); return i; } finally { D.fs.rm(d, { recursive: true, force: true }).catch(() => { }); } }

/* ---------- the shared Videos folder ---------- */
const isLib = async root => !!root && await D.fs.exists(root + '/assets/effects').catch(() => false);
export async function openLib(root) { const s = await D.fs.stat(root); if (!s.isDirectory) throw Error('Not a folder'); for (const [n] of SHARED) await D.fs.mkdir(at('assets/' + n, root), { recursive: true }); await D.fs.mkdir(at('projects', root), { recursive: true }); lib.home = root; lib.root = root + '/assets'; lib.picked = null; try { localStorage.setItem('ved-lib', root); } catch { } return scanLib(); }
export async function lastLib() { let r = ''; try { r = localStorage.getItem('ved-lib') || ''; } catch { } if (r && !lib.root && await isLib(r)) await openLib(r); return lib.home; }
export function pickLib(list) { const m = new Map(); for (const f of list) { const p = f.webkitRelativePath.split('/').slice(1); if (p[0] === 'assets') p.shift(); if (SHARED.some(([n]) => n === p[0]) && !p.some(s => s.startsWith('.'))) m.set(p.join('/'), f); } if (![...m.keys()].some(p => p.startsWith('effects/'))) return false; lib.home = lib.root = ''; lib.picked = m; sort([...m].map(([p, f]) => [p, f.size])); return true; }
function sort(L) { const row = ([path, size]) => ({ path, name: leaf(path), dir: up(path), stage: path.split('/')[0], kind: kindOf(path), size }); lib.fx = L.filter(([p]) => /^(?:effects|transitions)\/(?!removed\/)(?:[^/]+\/)?[^/]+\.json$/i.test(p)).map(row); lib.files = L.filter(([p]) => !/^(effects|transitions)\//.test(p)).map(row).sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })); }
export async function scanLib() { if (!lib.root) return lib; const out = [], walk = async (rel, deep) => { for (const e of await D.fs.readdir(at(rel, lib.root))) { if (e.name.startsWith('.') || e.isSymbolicLink || out.length > 2000) continue; const p = rel + '/' + e.name; if (e.isDirectory) { if (deep < 4 && p !== 'effects/removed') await walk(p, deep + 1).catch(() => { }); } else if (e.isFile) out.push(p); } }; for (const [n] of SHARED) await walk(n, 0).catch(() => { }); const L = []; for (let i = 0; i < out.length; i += 16) await Promise.all(out.slice(i, i + 16).map(async p => { try { L.push([p, (await D.fs.stat(at(p, lib.root))).size]); } catch { } })); sort(L); return lib; }
export const libFile = async (path, tell) => { path = inside(path); if (lib.picked) { const f = lib.picked.get(path); if (!f) throw Error('missing'); return new File([f], leaf(path), { type: f.type || typeOf(path) }); } return read(path, tell, lib.root); };
export const fxFile = d => clean(d.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().toLowerCase().replace(/ +/g, '-') || 'effect') ; // an effect's folder and file name
export async function putLib(path, s) { path = inside(path); const p = at(path, lib.root), t = at(up(path) + '/.' + leaf(path) + '.tmp', lib.root); await D.fs.mkdir(at(up(path), lib.root), { recursive: true }); await D.fs.writeFile(t, s, 'utf8'); await D.fs.rename(t, p); }
export async function putLibBytes(path, b) { path = inside(path); await D.fs.mkdir(at(up(path), lib.root), { recursive: true }); await D.fs.writeFile(at(path, lib.root), b); }
// Removed effects are put aside, not erased.
export async function dropLib(path) { path = inside(path); await D.fs.mkdir(at('effects/removed', lib.root), { recursive: true }); const own = path.split('/').length > 2 ? up(path) : path; await D.fs.rename(at(own, lib.root), at(`effects/removed/${Date.now()} ${leaf(own)}`, lib.root)); }
export async function newProject(name) { const n = clean(name.trim()), root = at('projects/' + n, lib.home); if (await D.fs.exists(root)) throw Error(`There is already a project called ${n}`); for (const [s] of NOW.stages) await D.fs.mkdir(at(s, root), { recursive: true }); return root; }
// Every export is kept, numbered as it evolves.
export async function keepFinal(blob, name, draft) { const to = draft ? draftsIn() : FINAL, base = clean(name) + (draft ? ' draft' : ''), n = Math.max(0, ...disk.files.filter(f => f.stage === to && f.name.startsWith(base + ' v')).map(f => +/ v(\d+)\.[^.]+$/.exec(f.name)?.[1] || 0)) + 1; return bring(new File([blob], `${base} v${n}.mp4`), to); }
const TLOG = 'transitions/transitions.md'; export const getMoves = async () => lib.picked ? await lib.picked.get(TLOG)?.text() || '' : !lib.root || !await D.fs.exists(at(TLOG, lib.root)) ? '' : D.fs.readFile(at(TLOG, lib.root), 'utf8'), putMoves = t => putLib(TLOG, t);
const LOG = 'video-preferences.md'; export const getPrefs = async () => lib.picked || !lib.root || !await D.fs.exists(at(LOG, lib.root)) ? '' : D.fs.readFile(at(LOG, lib.root), 'utf8'), putPrefs = t => putLib(LOG, t);
export const names = NOW.stages.map(s => s[0]), mainName = NOW.main;
