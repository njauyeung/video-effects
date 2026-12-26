// A project that lives in a folder on the person's computer. Two ways in:
// desk: the editor installed as an app from the Claude desktop app. It reads and writes the folder itself.
// pick: a browser. The folder is chosen once and can only be read, so the project file is downloaded by hand.
export const STAGES = [['01_raw', 'Raw footage'], ['02_b-roll', 'B-roll'], ['03_graphics', 'Graphics'], ['04_audio', 'Audio'], ['05_main', 'Project file']], MAIN = '05_main', PROJECT = '05_main/project.json';
const TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac' };
export const typeOf = n => TYPES[/\.([^.]+)$/.exec(n)?.[1].toLowerCase()] || '', kindOf = n => typeOf(n).split('/')[0] || 'file', stageFor = (kind, made) => kind === 'audio' ? '04_audio' : kind === 'image' ? '03_graphics' : made ? '02_b-roll' : '01_raw';
const leaf = p => p.split('/').pop(), up = p => p.split('/').slice(0, -1).join('/');
// Nothing outside the chosen folder can be named.
export function inside(p) { p = String(p ?? '').trim().replace(/^\.?\//, '').replace(/\/+$/, ''); if (!p || /[\\\0]/.test(p) || p.split('/').some(s => !s.trim() || s === '.' || s === '..' || s.startsWith('.'))) throw Error(`“${p}” isn’t a path inside the project folder`); return p; }
const clean = n => n.replace(/[\\/:*?"<>|\0]/g, '-').replace(/^\.+/, '').slice(0, 120) || 'file';

let D = null; // the desktop API
export const disk = { mode: null, root: '', name: '', files: [], picked: null, install: null, can: false };
export async function start() { try { D = await window.claude?.use?.('desktop'); } catch { } disk.can = !!D?.fs; if (!disk.can && D?.install) { try { disk.install = await D.install.state(); } catch { } } if (disk.can) icon().catch(() => { }); return disk; }
async function icon() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#0c0c0d'; x.beginPath(); x.roundRect(20, 20, 216, 216, 50); x.fill(); x.fillStyle = '#3a3a42'; x.beginPath(); x.roundRect(58, 84, 88, 34, 9); x.roundRect(110, 162, 88, 34, 9); x.fill(); x.fillStyle = '#2f5cff'; x.beginPath(); x.roundRect(58, 123, 140, 34, 9); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(125, 62, 7, 142, 4); x.fill(); await D.app.dock.setIcon(c.toDataURL('image/png')); }
export const allowed = async () => disk.can && await D.permissions.state('full-access').catch(() => '') === 'granted';
export async function getApp() { const s = disk.install; return s === 'installed' && D.install.open ? D.install.open() : D.install.request(); }
export const askAgain = () => D.permissions.manage();
const run = (cmd, args) => new Promise((ok, no) => { let o = '', e = ''; const p = D.childProcess.spawn(cmd, args); p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { e += d; }); p.on('error', no); p.on('close', c => c ? no(Error(e.trim() || cmd + ' stopped')) : ok(o)); });
const at = p => disk.root + '/' + p;

export async function choose() {
  const os = await D.os.platform(); let p = '';
  try { if (os === 'darwin') p = await run('/usr/bin/osascript', ['-e', 'tell me to activate', '-e', 'POSIX path of (choose folder with prompt "Choose your project folder. OneDrive is under Locations.")']); else if (os === 'win32') p = await run('powershell', ['-NoProfile', '-STA', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; if ($d.ShowDialog() -eq "OK") { $d.SelectedPath }']); else p = await run('zenity', ['--file-selection', '--directory']); }
  catch (e) { if (/cancel|-128/i.test(e.message)) return ''; throw e; } return p.trim().replace(/\\/g, '/').replace(/(.)\/+$/, '$1');
}
export async function open(root) { const s = await D.fs.stat(root); if (!s.isDirectory) throw Error('Not a folder'); Object.assign(disk, { mode: 'desk', root, name: leaf(root), picked: null }); await scan(); return disk; }
export function openPicked(list) { const m = new Map(); let name = ''; for (const f of list) { const p = f.webkitRelativePath.split('/'); name = p.shift(); if (p.length && !p.some(s => s.startsWith('.'))) m.set(p.join('/'), f); } Object.assign(disk, { mode: 'pick', root: '', name, picked: m }); return scan().then(() => disk); }
export function close() { Object.assign(disk, { mode: null, root: '', name: '', files: [], picked: null }); }
export const staged = () => disk.dirs?.filter(d => STAGES.some(([s]) => s === d)).length || 0;
export async function setUp() { for (const [s] of STAGES) await D.fs.mkdir(at(s), { recursive: true }); await scan(); }

export async function scan() {
  const out = [], dirs = new Set(), file = (path, size, mtime) => ({ path, name: leaf(path), dir: up(path), stage: path.includes('/') ? path.split('/')[0] : '', kind: kindOf(path), size, mtime });
  if (disk.mode === 'pick') for (const [p, f] of disk.picked) { out.push(file(p, f.size, f.lastModified)); if (p.includes('/')) dirs.add(p.split('/')[0]); }
  else { const walk = async (rel, deep) => { const L = await D.fs.readdir(rel ? at(rel) : disk.root), F = []; for (const e of L) { if (e.name.startsWith('.') || e.isSymbolicLink || out.length > 3000) continue; const p = rel ? rel + '/' + e.name : e.name; if (e.isDirectory) { if (!rel) dirs.add(e.name); if (deep < 5) await walk(p, deep + 1).catch(() => { }); } else if (e.isFile) F.push(p); } for (let i = 0; i < F.length; i += 16) await Promise.all(F.slice(i, i + 16).map(async p => { try { const s = await D.fs.stat(at(p)); out.push(file(p, s.size, s.mtimeMs)); } catch { } })); }; await walk('', 0); }
  disk.dirs = [...dirs]; disk.files = out.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })); return disk.files;
}
export const scanOne = p => D.fs.stat(at(p)).catch(e => { if (/^ENOENT/.test(e.message)) return null; throw e; });
export const find = p => disk.files.find(f => f.path === p);
// Big files are read in pieces, because one read has a size limit.
let tmp;
export async function read(path, tell) {
  path = inside(path); if (disk.mode === 'pick') { const f = disk.picked.get(path); if (!f) throw Error('missing'); return new File([f], leaf(path), { type: f.type || typeOf(path) }); }
  const size = (await D.fs.stat(at(path))).size, B = [], whole = async () => { B.push(await D.fs.readFile(at(path))); }; let big = size >= 24e6;
  if (!big) try { await whole(); } catch (e) { if (!/^EFBIG/.test(e.message)) throw e; big = true; }
  if (big) {
    const win = await D.os.platform() === 'win32'; tmp ||= `${(await D.os.tmpdir()).replace(/\/$/, '')}/video-editor-${Math.random().toString(36).slice(2)}`; let step = 16; const MB = 1048576;
    for (let o = 0; o < size;) { const t = tmp + '-' + Math.random().toString(36).slice(2); if (win) { await whole(); break; } try { await run('/bin/dd', [`if=${at(path)}`, `of=${t}`, 'bs=1048576', `skip=${o / MB}`, `count=${step}`]); const b = await D.fs.readFile(t); if (!b.length) throw Error('empty read'); B.push(new Blob([b])); o += b.length; tell?.(Math.min(1, o / size)); if (b.length < step * MB) break; } catch (e) { if (!/^EFBIG/.test(e.message) || step === 1) throw e; step /= 4; } finally { D.fs.rm(t, { force: true }).catch(() => { }); } }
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
export async function move(from, to) { from = inside(from); to = inside(to); const f = find(from); if (!f) throw Error(`There is no ${from}`); if (/\.[^./]+$/.test(from) && !/\.[^./]+$/.test(leaf(to))) to += '/' + leaf(from); if (from === to) return to; if (from.startsWith(MAIN + '/')) throw Error('The project file and transcripts stay in 05_main'); if (await D.fs.exists(at(to))) throw Error(`${to} already exists`); await D.fs.mkdir(at(up(to)), { recursive: true }); await D.fs.rename(at(from), at(to)); return to; }
export const reveal = p => D.shell.showItemInFolder(p ? at(p) : disk.root);
// Finder's own previews, so a clip shows its picture before it is opened.
export async function peek(path) { if (disk.mode !== 'desk' || await D.os.platform() !== 'darwin') return null; const d = `${(await D.os.tmpdir()).replace(/\/$/, '')}/video-editor-peek-${Math.random().toString(36).slice(2)}`; await D.fs.mkdir(d, { recursive: true }); try { await run('/usr/bin/qlmanage', ['-t', '-s', '264', '-o', d, at(path)]); const i = new Image(); i.src = 'data:image/png;base64,' + await D.fs.readFile(`${d}/${leaf(path)}.png`, 'base64'); await i.decode(); return i; } finally { D.fs.rm(d, { recursive: true, force: true }).catch(() => { }); } }
