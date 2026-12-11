// Talks to the Worker in /worker. Only used when you save, open or delete a cloud project.
import type {Project} from './types';

const PART = 50 * 1024 * 1024; // 50 MB parts: under the Worker's 100 MB request limit, over R2's 5 MB minimum

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {credentials: 'same-origin', ...init});
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      if (j.error) msg = j.error;
    } catch {
      /* not json */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export type Usage = {
  usedBytes: number;
  freeTierBytes: number;
  projects: {id: string; name: string; bytes: number; updatedAt: string | null; exports: number}[];
};

export const api = {
  me: () => call<{email: string | null}>('/me'),
  usage: () => call<Usage>('/usage'),
  getProject: (id: string) => call<Project>(`/projects/${id}`),
  putProject: (p: Project) =>
    call<{ok: true}>(`/projects/${p.id}`, {method: 'PUT', headers: {'content-type': 'application/json'}, body: JSON.stringify(p)}),
  deleteProject: (id: string) => call<{ok: true; deleted: number}>(`/projects/${id}`, {method: 'DELETE'}),
  mediaUrl: (projectId: string, mediaId: string) => `/api/projects/${projectId}/media/${mediaId}`,

  /** Upload a file in parts. kind is 'media' (a clip) or 'exports' (a finished video). */
  async upload(projectId: string, kind: 'media' | 'exports', name: string, file: Blob, onProgress?: (done: number) => void) {
    const base = `/projects/${projectId}/${kind}/${encodeURIComponent(name)}`;
    const {uploadId} = await call<{uploadId: string}>(`${base}?action=mpu-create`, {
      method: 'POST',
      headers: {'x-content-type': file.type || 'application/octet-stream'},
    });
    const parts: {partNumber: number; etag: string}[] = [];
    try {
      for (let i = 0, n = 1; i < file.size || n === 1; i += PART, n++) {
        const chunk = file.slice(i, i + PART);
        const part = await call<{partNumber: number; etag: string}>(`${base}?action=mpu-part&uploadId=${encodeURIComponent(uploadId)}&partNumber=${n}`, {
          method: 'PUT',
          body: chunk,
        });
        parts.push(part);
        onProgress?.(Math.min(file.size, i + PART));
        if (i + PART >= file.size) break;
      }
      await call(`${base}?action=mpu-complete&uploadId=${encodeURIComponent(uploadId)}`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({parts}),
      });
    } catch (e) {
      await fetch(`/api${base}?action=mpu-abort&uploadId=${encodeURIComponent(uploadId)}`, {method: 'DELETE'}).catch(() => {});
      throw e;
    }
  },
};
