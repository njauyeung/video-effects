// Browser-side storage. Clips live in the Origin Private File System (OPFS): private to this site,
// survives refreshes, never uploaded unless you save the project to the cloud.
import type {Project} from './types';

const root = () => navigator.storage.getDirectory();
const mediaDir = async () => (await root()).getDirectoryHandle('media', {create: true});

export const hasOpfs = () => typeof navigator !== 'undefined' && !!navigator.storage?.getDirectory;

export async function writeMedia(id: string, data: Blob | ReadableStream<Uint8Array>) {
  const fh = await (await mediaDir()).getFileHandle(id, {create: true});
  const w = await fh.createWritable();
  if (data instanceof Blob) {
    await w.write(data);
    await w.close();
  } else {
    await data.pipeTo(w);
  }
}

export async function readMedia(id: string): Promise<File | null> {
  try {
    const fh = await (await mediaDir()).getFileHandle(id);
    return await fh.getFile();
  } catch {
    return null;
  }
}

export async function deleteMedia(id: string) {
  try {
    await (await mediaDir()).removeEntry(id);
  } catch {
    /* already gone */
  }
}

export async function listMediaIds(): Promise<string[]> {
  const ids: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for await (const [name] of (await mediaDir()) as any) ids.push(name);
  return ids;
}

/** Delete every cached clip that the given project doesn't use. */
export async function pruneMedia(keep: string[]) {
  const set = new Set(keep);
  for (const id of await listMediaIds()) if (!set.has(id)) await deleteMedia(id);
}

export async function saveLocalProject(p: Project) {
  const fh = await (await root()).getFileHandle('project.json', {create: true});
  const w = await fh.createWritable();
  await w.write(JSON.stringify(p));
  await w.close();
}

export async function loadLocalProject(): Promise<Project | null> {
  try {
    const fh = await (await root()).getFileHandle('project.json');
    return JSON.parse(await (await fh.getFile()).text());
  } catch {
    return null;
  }
}

export async function storageEstimate() {
  const e = await navigator.storage.estimate();
  return {usage: e.usage ?? 0, quota: e.quota ?? 0};
}

/** Read duration and size of a video file with a throwaway <video> element. */
export function probeVideo(file: Blob, fps: number): Promise<{durationInFrames: number; width: number; height: number}> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => {
      const out = {durationInFrames: Math.max(1, Math.floor(v.duration * fps)), width: v.videoWidth, height: v.videoHeight};
      URL.revokeObjectURL(url);
      if (!isFinite(v.duration) || !v.videoWidth) reject(new Error('This file has no playable video track in this browser.'));
      else resolve(out);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This browser cannot play this file. Try MP4 (H.264) or WebM.'));
    };
    v.src = url;
  });
}
