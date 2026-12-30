#!/usr/bin/env node
// Runs the video editor on this computer, in any browser and with any model. Usage: node engine/editor.mjs "/path/to/Videos"
// It answers only this computer, only to the page it opened (a new key each start), only inside folders you chose, and only for the commands below.
import http from 'node:http'; import { randomBytes, timingSafeEqual } from 'node:crypto'; import { spawn } from 'node:child_process';
import * as fs from 'node:fs/promises'; import { createReadStream, existsSync, readFileSync } from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), APP = ['../plugins/video-editor/app', '../app'].map((p) => path.resolve(HERE, p)).find((p) => existsSync(p)), MAC = process.platform === 'darwin', HOME = os.homedir(), PORT = +process.env.PORT || 4180;
if (process.platform === 'win32') console.log('Note: choosing folders and saving links are made for macOS and Linux.');
const DATA = path.join(HOME, MAC ? 'Library/Application Support/Video Editor' : '.local/share/video-editor'), BIN = path.join(DATA, 'bin'), BINS = [BIN, '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'], TMP = await fs.realpath(os.tmpdir()), KEEP = path.join(DATA, 'folders.json'), KEY = randomBytes(24).toString('hex');
await fs.mkdir(DATA, { recursive: true });

/* ---------- the model ---------- */
// Any service that speaks the OpenAI chat format: OpenAI, Gemini, Claude, OpenRouter, or a free one on this computer such as Ollama. The key stays here.
const env = {}; try { for (const l of readFileSync(path.join(HERE, '.env'), 'utf8').split('\n')) { const m = /^\s*(MODEL_\w+)\s*=\s*(.*?)\s*$/.exec(l); if (m) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2'); } } catch { }
const conf = k => process.env[k] || env[k] || '', MODEL = { url: conf('MODEL_URL').replace(/\/+$/, ''), name: conf('MODEL_NAME'), key: conf('MODEL_KEY'), images: conf('MODEL_IMAGES') !== 'no' }, ready = !!(MODEL.url && MODEL.name);

/* ---------- folders ---------- */
const roots = new Set(); const allow = async p => { const r = await fs.realpath(p); if (r === path.parse(r).root || r === await fs.realpath(HOME)) throw Error('EPERM: choose a folder inside your home folder, not all of it'); roots.add(r); await fs.writeFile(KEEP, JSON.stringify([...roots])); return r; };
try { for (const r of JSON.parse(await fs.readFile(KEEP, 'utf8'))) if (existsSync(r)) roots.add(r); } catch { }
const first = process.argv[2] ? await allow(path.resolve(process.argv[2])).catch(e => { console.error(`Can’t open ${process.argv[2]}: ${e.message}`); process.exit(1); }) : '';
const within = (p, r) => p === r || p.startsWith(r + path.sep), no = m => Object.assign(Error('EPERM: ' + m), { code: 'EPERM' });
// The real place a path leads to, links followed, even when its last parts don't exist yet.
async function real(p) { let rest = [], at = path.resolve(p); for (; ;) { try { return path.join(await fs.realpath(at), ...rest); } catch (e) { if (e.code !== 'ENOENT') throw e; try { await fs.lstat(at); throw no('that link leads nowhere'); } catch (x) { if (x.code !== 'ENOENT') throw x; } rest.unshift(path.basename(at)); const up = path.dirname(at); if (up === at) throw e; at = up; } } }
const own = r => within(r, TMP) && r !== TMP && path.relative(TMP, r).startsWith('video-editor-');
async function safe(p, write) { if (typeof p !== 'string' || !path.isAbsolute(p) || p.includes('\0')) throw no('that isn’t a full path'); const r = await real(p); if (own(r)) return r; for (const x of roots) if (within(r, x)) { if (write && r === x) throw no('the chosen folder itself can’t be changed'); return r; } throw no('that is outside the folders you chose'); }
const isTool = p => BINS.some(b => ['yt-dlp', 'deno', 'ffmpeg'].some(n => p === path.join(b, n)));
const stat = s => ({ size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory(), isSymbolicLink: s.isSymbolicLink() });
const FS = {
  async readdir([p]) { return (await fs.readdir(await safe(p), { withFileTypes: true })).map(e => ({ name: e.name, isFile: e.isFile(), isDirectory: e.isDirectory(), isSymbolicLink: e.isSymbolicLink() })); },
  async stat([p]) { return stat(await fs.stat(await safe(p))); }, async exists([p]) { if (isTool(p)) return existsSync(p); const r = await safe(p).catch(e => { if (e.code === 'EPERM') return null; throw e; }); return !!r && existsSync(r); },
  async mkdir([p]) { await fs.mkdir(await safe(p), { recursive: true }); }, async rename([a, b]) { await fs.rename(await safe(a, 1), await safe(b, 1)); }, async copyFile([a, b]) { await fs.copyFile(await safe(a), await safe(b, 1)); },
  // Only its own temporary files are ever deleted.
  async rm([p]) { const r = await safe(p, 1); if (!own(r)) throw no('files in your folders aren’t deleted from here'); await fs.rm(r, { recursive: true, force: true }); }
};

/* ---------- commands ---------- */
const FLAGS = { '--js-runtimes': v => v.startsWith('deno:') && isTool(v.slice(5)), '--ffmpeg-location': isTool, '-o': v => !/[/\\]|\.\./.test(v), '--print': v => /^(before_dl:##|after_move:>>)/.test(v), '--progress-template': v => v.startsWith('download:@@'), '--max-filesize': v => /^\d+[MG]$/.test(v), '--socket-timeout': v => /^\d+$/.test(v), '-f': v => /^[\w\s[\]^=<>*+/.-]+$/.test(v), '-S': v => /^[\w:,]+$/.test(v), '--audio-format': v => v === 'm4a', '--merge-output-format': v => v === 'mp4', '--download-sections': v => /^\*[\d:.]+-[\d:.]+$/.test(v) }, BARE = ['--ignore-config', '--no-playlist', '--no-overwrites', '--windows-filenames', '--no-mtime', '--no-simulate', '--quiet', '--progress', '--newline', '-x', '--force-keyframes-at-cuts'];
async function check(cmd, a) {
  if (!Array.isArray(a) || a.some(x => typeof x !== 'string')) throw no('bad arguments'); const bad = () => { throw no('that command isn’t one this can run'); };
  if (cmd === '/usr/bin/osascript') return a.length === 4 && a[0] === '-e' && a[1] === 'tell me to activate' && a[2] === '-e' && /^POSIX path of \(choose folder with prompt "[^"\\\n]{0,160}"\)$/.test(a[3]) ? { pick: true } : bad();
  if (cmd === 'zenity') return a.join() === '--file-selection,--directory' ? { pick: true } : bad();
  if (cmd === '/bin/dd') { const o = Object.fromEntries(a.map(x => [x.split('=')[0], x.slice(x.indexOf('=') + 1)])); if (a.length !== 5 || !/^\d+$/.test(o.bs + o.skip.replace(/\..*/, '') + o.count)) bad(); if (!own(await real(o.of || ''))) bad(); await safe(o.if); return {}; }
  if (cmd === '/usr/bin/qlmanage') { if (a.length !== 6 || a[0] !== '-t' || a[1] !== '-s' || !/^\d+$/.test(a[2]) || a[3] !== '-o' || !own(await real(a[4]))) bad(); await safe(a[5]); return {}; }
  // Setting up runs this repo's own script, never text from the page.
  if (cmd === '/bin/sh') return a.length === 4 && a[0] === '-c' && a[1] === readFileSync(path.join(APP, 'get-links.sh'), 'utf8') && a[3] === BIN ? {} : bad();
  if (path.basename(cmd) === 'yt-dlp' && isTool(cmd)) { if (a.length === 1 && a[0] === '-U' && path.dirname(cmd) === BIN) return {}; if (a.at(-2) !== '--' || !/^https?:\/\//.test(a.at(-1))) bad(); let seen = 0; for (let i = 0; i < a.length - 2; i++) { if (BARE.includes(a[i])) { if (a[i] === '--ignore-config') seen = 1; continue; } const v = a[++i]; if (a[i - 1] === '-P') await safe(v); else if (!Object.hasOwn(FLAGS, a[i - 1]) || !FLAGS[a[i - 1]](v)) bad(); } return seen ? {} : bad(); }
  return bad();
}
async function command(req, res, { cmd, args }) {
  const { pick } = await check(cmd, args); res.writeHead(200, { 'content-type': 'application/x-ndjson' }); const say = o => res.write(JSON.stringify(o) + '\n'); let out = '';
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: !pick }); p.stdout.setEncoding('utf8').on('data', d => { if (pick) out += d; say({ o: d }); }); p.stderr.setEncoding('utf8').on('data', d => say({ e: d })); p.on('error', e => { say({ x: e.message }); res.end(); });
  p.on('close', async c => { if (pick && !c && out.trim()) await allow(out.trim()).catch(e => { say({ e: e.message }); c = 1; }); say({ c: c ?? 1 }); res.end(); }); res.on('close', () => { if (p.exitCode === null && p.pid) try { process.kill(pick ? p.pid : -p.pid); } catch { } });
}

/* ---------- requests ---------- */
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', wasm: 'application/wasm', woff2: 'font/woff2', sh: 'text/plain; charset=utf-8', bin: 'application/octet-stream' };
const body = async (req, max) => { const B = []; let n = 0; for await (const c of req) { if ((n += c.length) > max) throw Error('EFBIG: too much at once'); B.push(c); } return Buffer.concat(B); };
const json = (res, v, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(v ?? null)); }, same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const COOKIE = 'video_editor_' + PORT, HOSTS = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
const server = http.createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('x-frame-options', 'DENY'); res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('cross-origin-resource-policy', 'same-origin'); res.setHeader('cache-control', 'no-store');
  try {
    if (!HOSTS.includes(req.headers.host)) return json(res, { err: 'Not here' }, 403); const u = new URL(req.url, 'http://' + req.headers.host), k = u.searchParams.get('k');
    if (u.pathname === '/' && k) { if (!same(k, KEY)) return json(res, { err: 'That link is from an earlier start. Use the newest one.' }, 403); res.writeHead(303, { location: '/', 'set-cookie': `${COOKIE}=${KEY}; HttpOnly; SameSite=Strict; Path=/` }); return res.end(); }
    const mine = (req.headers.cookie || '').split(/;\s*/).some(c => c.startsWith(COOKIE + '=') && same(c.slice(COOKIE.length + 1), KEY)); if (!mine) { res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Open the editor from the link shown where you started it.'); }
    if (u.pathname.startsWith('/api/')) {
      if (req.method !== 'POST' || req.headers['x-editor'] !== '1' || (req.headers.origin && !HOSTS.includes(req.headers.origin.replace('http://', '')))) return json(res, { err: 'Not allowed' }, 403); const what = u.pathname.slice(5);
      if (what === 'hello') return json(res, { platform: process.platform, arch: process.arch, home: HOME, tmp: TMP, first, model: ready ? { name: MODEL.name, images: MODEL.images } : null });
      if (what === 'write' || what === 'append') { const p = await safe(decodeURIComponent(req.headers['x-path'] || ''), 1), b = await body(req, 7e7); await fs[what === 'write' ? 'writeFile' : 'appendFile'](p, b); return json(res); }
      const o = JSON.parse(await body(req, 6e7) || '{}');
      if (what === 'read') { const p = await safe(o.path), s = await fs.stat(p); if (s.size > 7e7) throw Error('EFBIG: too big to read at once'); res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': s.size }); return createReadStream(p).on('error', () => res.destroy()).pipe(res); }
      if (what === 'fs' && Object.hasOwn(FS, o.op)) return json(res, await FS[o.op](o.args)); if (what === 'spawn') return await command(req, res, o);
      if (what === 'show') { const p = await safe(o.path); spawn(MAC ? '/usr/bin/open' : 'xdg-open', MAC ? ['-R', p] : [path.dirname(p)], { stdio: 'ignore' }).on('error', () => { }); return json(res); }
      if (what === 'model') { if (!ready) return json(res, { err: 'No model is connected' }, 400); const stop = new AbortController(); res.on('close', () => stop.abort()); let r; try { r = await fetch(MODEL.url + '/chat/completions', { method: 'POST', redirect: 'error', signal: stop.signal, headers: { 'content-type': 'application/json', ...(MODEL.key ? { authorization: 'Bearer ' + MODEL.key } : {}) }, body: JSON.stringify({ model: MODEL.name, messages: o.messages, ...(o.tools?.length ? { tools: o.tools } : {}) }) }); } catch (e) { if (stop.signal.aborted) return; console.error('Model:', e.cause?.message || e.message); return json(res, { err: 'unreachable' }, 502); } const t = await r.text(); if (!r.ok) console.error('Model answered', r.status, t.slice(0, 400)); res.writeHead(r.ok ? 200 : r.status === 429 ? 429 : 502, { 'content-type': 'application/json' }); return res.end(r.ok ? t : '{"err":"model"}'); }
      return json(res, { err: 'Unknown' }, 404);
    }
    if (req.method !== 'GET') return json(res, { err: 'Not allowed' }, 405); if (u.pathname === '/host.js') { res.writeHead(200, { 'content-type': TYPES.js }); return res.end(await fs.readFile(path.join(HERE, 'host.js'))); }
    const p = path.join(APP, path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); if (!within(p, APP) || !existsSync(p) || !(await fs.stat(p)).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(p).slice(1)] || 'application/octet-stream' }); if (u.pathname === '/') return res.end((await fs.readFile(p, 'utf8')).replace('<script type="module" src="editor.js">', '<script src="host.js"></script><script type="module" src="editor.js">')); createReadStream(p).on('error', () => res.destroy()).pipe(res);
  } catch (e) { if (res.headersSent) return res.end(); json(res, { err: /^E[A-Z]+:/.test(e.message) ? e.message : `${e.code || 'Error'}: ${e.message}` }, 400); }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Is the editor already running? Or try: PORT=${PORT + 1} node engine/editor.mjs` : e.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => { const l = `http://127.0.0.1:${PORT}/?k=${KEY}`; console.log(`Video editor: ${l}\nModel: ${ready ? `${MODEL.name} at ${new URL(MODEL.url).host}` : 'none yet (see engine/README.md)'}\nKeep this window open while you edit. Press Ctrl+C to stop.`); if (!existsSync(path.join(APP, 'models/speech-0.bin'))) console.log('Transcripts and background removal need their models once: sh plugins/video-editor/scripts/get-models.sh'); if (!process.env.NO_OPEN) spawn(MAC ? '/usr/bin/open' : 'xdg-open', [l], { stdio: 'ignore' }).on('error', () => { }); });
