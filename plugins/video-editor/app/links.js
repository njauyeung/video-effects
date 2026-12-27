// Saves a video from a link into the project or the shared assets, with yt-dlp on this computer. The first use fetches the tools it needs.
import { disk, lib, run, desk, scan, scanLib, STAGES } from './folder.js';
const NEED = ['yt-dlp', 'deno', 'ffmpeg'], leaf = p => p.split('/').pop();
export const links = { jobs: [], from: new Map() }; let bin = null, own = '', changed = () => { };
export const watch = f => { changed = f; };
export const url = t => { try { const u = new URL(String(t || '').trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username && !u.password ? u.href : ''; } catch { return ''; } };
export const site = u => { try { const h = new URL(u).hostname.replace(/^(www|m)\./, ''); return { 'youtu.be': 'YouTube', 'youtube.com': 'YouTube', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'vimeo.com': 'Vimeo' }[h] || h; } catch { return ''; } };
// "0:30-1:15" or "30-75" as yt-dlp wants it. Empty means the whole video.
export function part(t) { t = String(t || '').trim().replace(/\s*(–|—|to)\s*/g, '-').replace(/\s/g, ''); if (!t) return ''; const m = /^((?:\d+:){0,2}\d+(?:\.\d+)?)-((?:\d+:){0,2}\d+(?:\.\d+)?)$/.exec(t), s = v => v.split(':').reduce((a, b) => a * 60 + +b, 0); if (!m || s(m[2]) <= s(m[1])) throw Error('Write the part as start-end, such as 0:30-1:15'); return `${m[1]}-${m[2]}`; }
export const PLACES = () => [...(disk.mode === 'desk' ? [['raw', 'This project', '01_raw'], ...(STAGES.some(([s]) => s === '02_references') ? [['ref', 'References', '02_references']] : [])] : []), ...(lib.root ? [['all', 'All projects', 'assets']] : [])];
const folder = (to, sound) => to === 'all' ? `${lib.root}/${sound ? 'audio' : 'videos'}` : `${disk.root}/${to === 'ref' ? '02_references' : '01_raw'}`;

async function tools() {
  if (bin) return bin; const D = desk(), mac = await D.os.platform() === 'darwin', home = await D.os.homedir(); own = home + (mac ? '/Library/Application Support/Video Editor/bin' : '/.local/share/video-editor/bin');
  const at = {}; for (const n of NEED) for (const d of [own, '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']) if (!at[n] && await D.fs.exists(`${d}/${n}`).catch(() => false)) at[n] = `${d}/${n}`; return NEED.every(n => at[n]) ? bin = at : null;
}
async function setUp(tell) { if (await desk().os.platform() === 'win32') throw Error('Install yt-dlp, deno and ffmpeg first. The engine README has the steps for Windows.'); const s = await (await fetch('get-links.sh')).text(); if (!s.startsWith('#!/bin/sh')) throw Error('The setup file didn’t load'); await run('/bin/sh', ['-c', s, 'get-links', own], { line: l => { const m = /^step (\d) of (\d)/.exec(l); if (m) tell(`Setting up, first time only (${m[1]} of ${m[2]})`); } }); bin = null; if (!await tools()) throw Error('The tools didn’t install'); }
const why = e => { const m = String(e?.message || e); return /not a bot|Sign in to confirm/i.test(m) ? 'YouTube is asking for a sign-in from this network. Try again later, or on another network.' : /private video/i.test(m) ? 'That video is private.' : /age/i.test(m) && /confirm|restricted/i.test(m) ? 'That video is age restricted, so it can’t be saved.' : /members-only|Join this channel/i.test(m) ? 'That video is for channel members only.' : /not available in your country|geo/i.test(m) ? 'That video isn’t available in your country.' : /DRM/i.test(m) ? 'That video is copy protected, so it can’t be saved.' : /Unsupported URL/i.test(m) ? 'There’s no video this can save at that link.' : /unavailable|removed|404/i.test(m) ? 'That video isn’t available any more.' : /max-filesize|larger than/i.test(m) ? 'That video is over 2 GB. Save only a part of it.' : /No space left/i.test(m) ? 'This computer is out of space.' : /EPERM|EACCES/.test(m) ? 'The editor isn’t allowed to run on this computer yet. Press Allow access.' : /getaddrinfo|resolve|Network is unreachable|timed out/i.test(m) ? 'Couldn’t reach that site. Check the internet connection.' : m.replace(/^.*ERROR:\s*/s, '').replace(/^\[[^\]]+\]\s*(\S+:\s*)?/, '').split('\n')[0].slice(0, 160) || 'It couldn’t be saved'; };

// Where each saved file came from is kept as a readable list beside it.
const LIST = 'sources.md', one = s => String(s || '').replace(/[\s`]+/g, ' ').trim();
async function note(dir, file, i) { const D = desk(), p = `${dir}/${LIST}`, had = await D.fs.exists(p) ? await D.fs.readFile(p, 'utf8') : '# Where these came from\n\n'; if (had.includes('`' + file + '`')) return; await D.fs.writeFile(p, `${had.replace(/\n*$/, had.trim().startsWith('#') && !had.includes('\n- ') ? '\n\n' : '\n')}- \`${file}\`: ${one(i.title) || 'Untitled'}, by ${one(i.uploader) || 'unknown'}. ${i.webpage_url || i.url}\n`, 'utf8'); }
export async function sources() { links.from.clear(); const D = desk(); if (!D?.fs) return; for (const [key, dir] of [...(disk.mode === 'desk' ? [['01_raw/', disk.root + '/01_raw'], ['02_references/', disk.root + '/02_references']] : []), ...(lib.root ? [['lib/videos/', lib.root + '/videos'], ['lib/audio/', lib.root + '/audio']] : [])]) try { for (const l of (await D.fs.readFile(`${dir}/${LIST}`, 'utf8')).split('\n')) { const m = /^- `([^`]+)`: (.*)\. (https?:\/\/\S+)$/.exec(l); if (m && url(m[3])) links.from.set(key + m[1], { about: m[2], url: url(m[3]) }); } } catch { } }

function save(j) {
  const a = ['--ignore-config', '--no-playlist', '--no-overwrites', '--windows-filenames', '--no-mtime', '--max-filesize', '2G', '--socket-timeout', '30', '--js-runtimes', 'deno:' + bin.deno, '--ffmpeg-location', bin.ffmpeg, '--no-simulate', '--quiet', '--progress', '--newline', '--progress-template', 'download:@@%(progress._percent_str)s', '--print', 'before_dl:##%(.{title,uploader,duration,webpage_url})j', '--print', 'after_move:>>%(filepath)s'];
  a.push(...(j.sound ? ['-f', 'ba[ext=m4a]/ba/b', '-x', '--audio-format', 'm4a'] : ['-f', 'bv*+ba/b', '-S', 'vcodec:h264,lang,res:1080,fps,acodec:aac', '--merge-output-format', 'mp4'])); if (j.part) a.push('--download-sections', '*' + j.part, '--force-keyframes-at-cuts');
  a.push('-P', j.dir, '-o', j.part ? `%(title).60B ${j.part.replace(/:/g, '.')} [%(id)s].%(ext)s` : '%(title).60B [%(id)s].%(ext)s', '--', j.url); let out = '', last = -1, round = 0;
  const line = l => { if (l.startsWith('##')) { try { j.info = JSON.parse(l.slice(2)); j.title = one(j.info.title) || j.title; j.say = 'Saving'; changed(j); } catch { } } else if (l.startsWith('>>')) out = l.slice(2).trim(); else if (l.includes('@@')) { const p = parseFloat(l.split('@@')[1]); if (p >= 0) { if (p < last - 50) round++; last = p; j.at = p / 100; j.say = p >= 100 ? 'Finishing' : round ? 'Saving the sound' : 'Saving'; changed(j, true); } } };
  return run(bin['yt-dlp'], a, { line, child: c => { j.child = c; if (j.stopped) c.kill(); } }).then(() => { if (!out) throw Error('That video is over 2 GB, or there was nothing to save.'); return out.replace(/\\/g, '/'); });
}
export function stop(j) { j.stopped = true; j.child?.kill().catch(() => { }); links.jobs = links.jobs.filter(x => x !== j); changed(); }
export const clear = j => { links.jobs = links.jobs.filter(x => x !== j); changed(); };
let line = Promise.resolve();
// One at a time. Resolves to the saved file: { path, lib } once it is in the folder, or null if it was stopped.
export function grab(o) {
  const u = url(o.url); if (!u) throw Error('Paste a full link, such as https://youtu.be/…'); const P = PLACES(), to = P.some(([k]) => k === o.to) ? o.to : P[0]?.[0]; if (!to) throw Error('Open a project folder first, so there is somewhere to save it');
  const j = { url: u, to, sound: !!o.sound, part: part(o.part), dir: folder(to, o.sound), root: disk.root, title: site(u), say: 'Waiting', at: 0 }; if (links.jobs.some(x => x.url === u && x.dir === j.dir && x.part === j.part && !x.bad)) throw Error('That one is already being saved'); links.jobs.push(j); changed();
  const go = async () => {
    if (j.stopped) return null; try {
      const D = desk(), tell = s => { j.say = s; changed(j, true); }; if (!await tools()) { tell('Setting up, first time only'); await setUp(tell); } if (j.stopped) return null; await D.fs.mkdir(j.dir, { recursive: true }); tell('Reading the link'); let f;
      // YouTube changes often. The editor's own copy of yt-dlp updates itself once and tries again.
      try { f = await save(j); } catch (e) { if (j.stopped) return null; if (!bin['yt-dlp'].startsWith(own) || !/403|Unable to extract|nsig|challenge|format is not available|Precondition/i.test(e.message)) throw e; tell('Updating, then trying again'); await run(bin['yt-dlp'], ['-U']).catch(() => { }); f = await save(j); }
      const n = leaf(f); await note(j.dir, n, { ...j.info, url: u }).catch(() => { }); if (to === 'all') await scanLib(); else if (disk.root === j.root) await scan(); await sources(); clear(j); return { name: n, title: j.title, to, path: to === 'all' ? `${j.sound ? 'audio' : 'videos'}/${n}` : `${to === 'ref' ? '02_references' : '01_raw'}/${n}` };
    } catch (e) { if (j.stopped) return null; j.bad = why(e); changed(); throw Error(j.bad); }
  };
  const r = line.then(go); line = r.catch(() => { }); return r;
}
