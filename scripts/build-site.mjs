// Copies the effects library (the GitHub Pages site) into dist/ next to the built editor,
// so one Cloudflare Worker serves both. Run after `vite build`.
import {cpSync, existsSync, mkdirSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
mkdirSync(dist, {recursive: true});

for (const f of ['index.html', 'effects.json']) cpSync(join(root, f), join(dist, f));
cpSync(join(root, 'samples', 'web'), join(dist, 'samples', 'web'), {recursive: true});

const keep = new Set(['preview.mp4', 'poster.jpg', 'ffmpeg.sh', 'Effect.tsx', 'capcut.md', 'resolve.md']);
for (const slug of readdirSync(join(root, 'effects'))) {
  const dir = join(root, 'effects', slug);
  if (!statSync(dir).isDirectory() || slug.startsWith('_')) continue;
  for (const f of readdirSync(dir)) {
    if (keep.has(f) && existsSync(join(dir, f))) {
      mkdirSync(join(dist, 'effects', slug), {recursive: true});
      cpSync(join(dir, f), join(dist, 'effects', slug, f));
    }
  }
}
console.log('Library copied into dist/');
