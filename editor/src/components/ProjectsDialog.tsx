import React, {useCallback, useEffect, useState} from 'react';
import {api, type Usage} from '../api';
import * as store from '../storage';
import {formatBytes, newProject, type Project} from '../types';

type Props = {
  project: Project;
  setProject: React.Dispatch<React.SetStateAction<Project | null>>;
  onClose: () => void;
  onReplace: (p: Project, urls: Record<string, string>) => Promise<void>;
  notify: (m: string) => void;
  setBusy: (m: string | null) => void;
};

export const ProjectsDialog: React.FC<Props> = ({project, setProject, onClose, onReplace, notify, setBusy}) => {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [local, setLocal] = useState<{usage: number; quota: number} | null>(null);
  const [progress, setProgress] = useState<{label: string; done: number; total: number} | null>(null);

  const refresh = useCallback(async () => {
    store.storageEstimate().then(setLocal).catch(() => {});
    try {
      setUsage(await api.usage());
      setCloudError(null);
    } catch (e) {
      setCloudError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const unsaved = !project.savedAt || project.updatedAt > project.savedAt;
  const toUpload = project.media.filter((m) => !project.uploadedMedia.includes(m.id) && project.clips.some((c) => c.mediaId === m.id));
  const uploadBytes = toUpload.reduce((s, m) => s + m.size, 0);
  const freeLeft = usage ? usage.freeTierBytes - usage.usedBytes : null;

  const save = async () => {
    try {
      // Only clips that are on the timeline are uploaded. Unused imports stay in the browser.
      const total = uploadBytes;
      let done = 0;
      const uploaded = [...project.uploadedMedia];
      for (const m of toUpload) {
        const file = await store.readMedia(m.id);
        if (!file) throw new Error(`${m.name} is missing from this browser. Re-import it.`);
        const before = done;
        await api.upload(project.id, 'media', m.id, file, (d) => setProgress({label: `Uploading ${m.name}`, done: before + d, total}));
        done += m.size;
        uploaded.push(m.id);
      }
      const now = new Date().toISOString();
      const used = new Set(project.clips.map((c) => c.mediaId));
      const saved: Project = {
        ...project,
        media: project.media.filter((m) => used.has(m.id)),
        uploadedMedia: uploaded.filter((id) => used.has(id)),
        updatedAt: now,
        savedAt: now,
      };
      setProgress({label: 'Saving timeline', done: total, total: total || 1});
      await api.putProject(saved);
      // Keep unused imports in the browser-side copy so nothing disappears from the Media panel.
      setProject((p) => (p ? {...p, updatedAt: now, savedAt: now, uploadedMedia: saved.uploadedMedia} : p));
      notify('Saved to cloud.');
      refresh();
    } catch (e) {
      notify(`Save failed: ${(e as Error).message}`);
    } finally {
      setProgress(null);
    }
  };

  const open = async (id: string) => {
    if (unsaved && project.clips.length && !confirm('Your current project has changes that are only in this browser. Open another project and discard them?')) return;
    try {
      setBusy('Opening project…');
      const p = await api.getProject(id);
      const urls: Record<string, string> = {};
      for (const [i, m] of p.media.entries()) {
        let f = await store.readMedia(m.id);
        if (!f) {
          setBusy(`Downloading clip ${i + 1} of ${p.media.length}: ${m.name}`);
          const res = await fetch(api.mediaUrl(p.id, m.id));
          if (!res.ok || !res.body) throw new Error(`Could not download ${m.name}`);
          await store.writeMedia(m.id, res.body);
          f = await store.readMedia(m.id);
        }
        if (f) urls[m.id] = URL.createObjectURL(f);
      }
      await onReplace(p, urls);
      onClose();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}" from the cloud? Its clips and exports there are deleted too.`)) return;
    try {
      await api.deleteProject(id);
      if (id === project.id) setProject((p) => (p ? {...p, savedAt: null, uploadedMedia: []} : p));
      refresh();
    } catch (e) {
      notify((e as Error).message);
    }
  };

  const startNew = async () => {
    if (unsaved && project.clips.length && !confirm('Start a new project? Clips that are not saved to the cloud are removed from this browser.')) return;
    await onReplace(newProject(), {});
    onClose();
  };

  const pct = usage ? Math.min(100, (usage.usedBytes / usage.freeTierBytes) * 100) : 0;

  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && !progress && onClose()}>
      <div className="sheet">
        <button className="close" onClick={onClose} disabled={!!progress} aria-label="Close">
          ×
        </button>
        <h2>Projects</h2>

        <section>
          <h3>This project</h3>
          <p>
            <strong>{project.name}</strong> · {unsaved ? <span className="warn">only in this browser</span> : <span className="ok">saved to cloud</span>}
          </p>
          <p className="muted small">
            Saving uploads the clips used on the timeline ({toUpload.length ? `${toUpload.length} new, ${formatBytes(uploadBytes)}` : 'nothing new to upload'}) and the timeline itself.
            {freeLeft !== null && uploadBytes > freeLeft ? <span className="warn"> This would go past the free 10 GB.</span> : null}
          </p>
          {progress ? (
            <div className="progress">
              <div className="meter">
                <div style={{width: `${(progress.done / Math.max(1, progress.total)) * 100}%`}} />
              </div>
              <span className="small">
                {progress.label} · {formatBytes(progress.done)} / {formatBytes(progress.total)}
              </span>
            </div>
          ) : (
            <div className="btns">
              <button className="primary" onClick={save} disabled={!project.clips.length || !!cloudError}>
                Save to cloud
              </button>
              <button onClick={startNew}>New project</button>
            </div>
          )}
        </section>

        <section>
          <h3>Cloud storage</h3>
          {cloudError ? (
            <p className="warn small">Cloud isn't available: {cloudError}</p>
          ) : !usage ? (
            <p className="muted small">Loading…</p>
          ) : (
            <>
              <div className="usage">
                <div className="meter">
                  <div style={{width: `${pct}%`}} className={pct > 90 ? 'hot' : ''} />
                </div>
                <span className="small">
                  {formatBytes(usage.usedBytes)} used of {formatBytes(usage.freeTierBytes)} free · {formatBytes(Math.max(0, usage.freeTierBytes - usage.usedBytes))} left
                </span>
              </div>
              {!usage.projects.length ? <p className="muted small">No saved projects yet.</p> : null}
              <table className="projects">
                <tbody>
                  {usage.projects.map((p) => (
                    <tr key={p.id} className={p.id === project.id ? 'current' : ''}>
                      <td>
                        <strong>{p.name}</strong>
                        <div className="muted small">
                          {p.updatedAt ? new Date(p.updatedAt).toLocaleString() : ''}
                          {p.exports ? ` · ${p.exports} export${p.exports > 1 ? 's' : ''}` : ''}
                        </div>
                      </td>
                      <td className="num">{formatBytes(p.bytes)}</td>
                      <td className="acts">
                        {p.id !== project.id ? <button onClick={() => open(p.id)}>Open</button> : <span className="muted small">open now</span>}
                        <button onClick={() => remove(p.id, p.name)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>

        <section>
          <h3>This browser</h3>
          <p className="muted small">
            Clips you're editing are kept privately in this browser{local ? ` (${formatBytes(local.usage)} in use)` : ''}. Starting a new project or opening another one removes clips the
            new project doesn't use.
          </p>
        </section>
      </div>
    </div>
  );
};
