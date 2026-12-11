import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Player, type PlayerRef} from '@remotion/player';
import {TimelineComposition} from './Composition';
import {Timeline} from './components/Timeline';
import {Inspector} from './components/Inspector';
import {EffectsPanel} from './components/EffectsPanel';
import {MediaBin} from './components/MediaBin';
import {ProjectsDialog} from './components/ProjectsDialog';
import {ExportDialog} from './components/ExportDialog';
import * as store from './storage';
import {ASPECTS, type Aspect, type ClipItem, type MediaItem, type Project, clipStarts, newProject, totalFrames, uid} from './types';
import {getEffect} from '../../effects/index';

/** Change the project. transient = true skips the undo history (used while dragging). */
export type Edit = (fn: (p: Project) => Project, transient?: boolean) => void;

export const App: React.FC = () => {
  const [project, setProject] = useState<Project | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [frame, setFrame] = useState(0);
  const [dialog, setDialog] = useState<'projects' | 'export' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const past = useRef<Project[]>([]);
  const future = useRef<Project[]>([]);
  const playerRef = useRef<PlayerRef>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3500);
  }, []);

  // ---- load the project that was open last time (from this browser) ----
  useEffect(() => {
    (async () => {
      if (!store.hasOpfs()) {
        setProject(newProject());
        notify('This browser has no private file storage. Use Chrome, Edge or Firefox.');
        return;
      }
      const p = (await store.loadLocalProject()) ?? newProject();
      const u: Record<string, string> = {};
      for (const m of p.media) {
        const f = await store.readMedia(m.id);
        if (f) u[m.id] = URL.createObjectURL(f);
      }
      setUrls(u);
      setProject(p);
    })();
  }, [notify]);

  // ---- autosave to this browser ----
  useEffect(() => {
    if (!project) return;
    const t = window.setTimeout(() => store.saveLocalProject(project).catch(() => {}), 250);
    return () => window.clearTimeout(t);
  }, [project]);

  const edit: Edit = useCallback((fn, transient) => {
    setProject((p) => {
      if (!p) return p;
      const next = fn(p);
      if (transient) return {...next, updatedAt: new Date().toISOString()};
      past.current.push(p);
      if (past.current.length > 100) past.current.shift();
      future.current = [];
      // fn returning the same object = checkpoint only (before a drag starts).
      return next === p ? p : {...next, updatedAt: new Date().toISOString()};
    });
  }, []);

  const undo = useCallback(() => {
    setProject((p) => {
      const prev = past.current.pop();
      if (!p || !prev) return p;
      future.current.push(p);
      return prev;
    });
  }, []);
  const redo = useCallback(() => {
    setProject((p) => {
      const next = future.current.pop();
      if (!p || !next) return p;
      past.current.push(p);
      return next;
    });
  }, []);

  // ---- player frame tracking ----
  useEffect(() => {
    const pl = playerRef.current;
    if (!pl) return;
    const onFrame = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
    pl.addEventListener('frameupdate', onFrame);
    return () => pl.removeEventListener('frameupdate', onFrame);
  }, [project?.id, project ? totalFrames(project) > 0 : false]);

  const seek = useCallback((f: number) => {
    setFrame(f);
    playerRef.current?.seekTo(f);
  }, []);

  // ---- importing clips ----
  const importFiles = useCallback(
    async (files: File[]) => {
      if (!project) return;
      const vids = files.filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name));
      if (!vids.length) return notify('Drop video files (MP4, MOV or WebM).');
      const added: MediaItem[] = [];
      const newUrls: Record<string, string> = {};
      for (const f of vids) {
        setBusy(`Importing ${f.name}…`);
        try {
          const meta = await store.probeVideo(f, project.fps);
          const id = uid();
          await store.writeMedia(id, f);
          const stored = (await store.readMedia(id))!;
          newUrls[id] = URL.createObjectURL(stored);
          added.push({id, name: f.name, size: f.size, mime: f.type || 'video/mp4', ...meta});
        } catch (e) {
          notify(`${f.name}: ${(e as Error).message}`);
        }
      }
      setBusy(null);
      if (!added.length) return;
      setUrls((u) => ({...u, ...newUrls}));
      edit((p) => ({
        ...p,
        media: [...p.media, ...added],
        // Clips imported into an empty timeline go straight onto it.
        clips: p.clips.length
          ? p.clips
          : added.map((m) => ({id: uid(), mediaId: m.id, trimStart: 0, duration: m.durationInFrames, effect: null, flashOut: null})),
      }));
    },
    [project, edit, notify],
  );

  const addToTimeline = useCallback(
    (mediaId: string, index?: number) => {
      edit((p) => {
        const m = p.media.find((x) => x.id === mediaId);
        if (!m) return p;
        const clip: ClipItem = {id: uid(), mediaId, trimStart: 0, duration: m.durationInFrames, effect: null, flashOut: null};
        const clips = [...p.clips];
        clips.splice(index ?? clips.length, 0, clip);
        return {...p, clips};
      });
    },
    [edit],
  );

  const removeMedia = useCallback(
    async (mediaId: string) => {
      edit((p) => ({...p, media: p.media.filter((m) => m.id !== mediaId), clips: p.clips.filter((c) => c.mediaId !== mediaId)}));
      await store.deleteMedia(mediaId);
      setUrls((u) => {
        if (u[mediaId]) URL.revokeObjectURL(u[mediaId]);
        const {[mediaId]: _, ...rest} = u;
        return rest;
      });
    },
    [edit],
  );

  // ---- clip operations ----
  const splitAtPlayhead = useCallback(() => {
    if (!project) return;
    const starts = clipStarts(project);
    const i = project.clips.findIndex((c, k) => frame > starts[k] && frame < starts[k] + c.duration);
    if (i < 0) return notify('Move the playhead inside a clip to split it.');
    edit((p) => {
      const c = p.clips[i];
      const first = frame - starts[i];
      const a: ClipItem = {...c, duration: first, flashOut: null};
      const b: ClipItem = {...c, id: uid(), trimStart: c.trimStart + first, duration: c.duration - first};
      const clips = [...p.clips];
      clips.splice(i, 1, a, b);
      return {...p, clips};
    });
  }, [project, frame, edit, notify]);

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    edit((p) => ({...p, clips: p.clips.filter((c) => c.id !== selected)}));
    setSelected(null);
  }, [selected, edit]);

  const applyEffect = useCallback(
    (slug: string, clipId?: string) => {
      const target = clipId ?? selected;
      if (!target) return notify('Select a clip on the timeline first.');
      const def = getEffect(slug);
      if (!def) return;
      edit((p) => ({
        ...p,
        clips: p.clips.map((c) => {
          if (c.id !== target) return c;
          if (def.kind === 'transition') {
            const len = Math.round(Number(def.defaults.durationSeconds ?? 0.5) * p.fps);
            return {...c, flashOut: {lengthFrames: len}};
          }
          return {...c, effect: {slug, params: {...def.defaults}}};
        }),
      }));
      if (def.kind === 'transition') {
        const idx = project?.clips.findIndex((c) => c.id === target) ?? -1;
        if (project && idx === project.clips.length - 1) notify('Flash added. It plays once there is a clip after this one.');
      }
    },
    [selected, edit, notify, project],
  );

  const setAspect = useCallback((a: Aspect) => edit((p) => ({...p, ...ASPECTS[a]})), [edit]);

  // ---- new / open project ----
  const replaceProject = useCallback(
    async (p: Project, fileUrls: Record<string, string>) => {
      // Write the new project to this browser first, so a reload can never bring back the old one.
      await store.saveLocalProject(p);
      // Clips that belonged to the previous project are released from the browser.
      await store.pruneMedia(p.media.map((m) => m.id));
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
      past.current = [];
      future.current = [];
      setUrls(fileUrls);
      setProject(p);
      setSelected(null);
      seek(0);
    },
    [urls, seek],
  );

  // ---- keyboard shortcuts ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') || dialog) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === ' ') {
        e.preventDefault();
        playerRef.current?.toggle();
      } else if (e.key.toLowerCase() === 's' && !mod) splitAtPlayhead();
      else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
      else if (e.key === 'ArrowLeft') seek(Math.max(0, frame - (e.shiftKey ? 30 : 1)));
      else if (e.key === 'ArrowRight') seek(frame + (e.shiftKey ? 30 : 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, splitAtPlayhead, deleteSelected, seek, frame, dialog]);

  // ---- drag & drop files anywhere ----
  const [dragging, setDragging] = useState(false);
  const onDrop = (e: React.DragEvent) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    setDragging(false);
    importFiles(Array.from(e.dataTransfer.files));
  };

  const inputProps = useMemo(() => (project ? {project, urls} : null), [project, urls]);

  if (!project || !inputProps) return <div className="loading">Loading editor…</div>;

  const duration = Math.max(1, totalFrames(project));
  const aspect = (Object.keys(ASPECTS) as Aspect[]).find((a) => ASPECTS[a].width === project.width && ASPECTS[a].height === project.height) ?? '16:9';
  const unsaved = !project.savedAt || project.updatedAt > project.savedAt;
  const selectedClip = project.clips.find((c) => c.id === selected) ?? null;

  return (
    <div
      className={`app ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <header className="bar">
        <a className="brand" href="/" title="Effects library">
          Video Effects <span>Studio</span>
        </a>
        <input
          className="name"
          value={project.name}
          onChange={(e) => {
            const name = e.target.value;
            setProject((p) => (p ? {...p, name, updatedAt: new Date().toISOString()} : p));
          }}
          aria-label="Project name"
        />
        <span className={`saved ${unsaved ? 'no' : 'yes'}`}>{unsaved ? 'In this browser only' : 'Saved to cloud'}</span>
        <div className="spacer" />
        <select value={aspect} onChange={(e) => setAspect(e.target.value as Aspect)} aria-label="Aspect ratio">
          {Object.keys(ASPECTS).map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button onClick={undo} title="Undo (Ctrl/Cmd+Z)">
          ↶
        </button>
        <button onClick={redo} title="Redo (Ctrl/Cmd+Shift+Z)">
          ↷
        </button>
        <button onClick={() => setDialog('projects')}>Projects</button>
        <button className="primary" onClick={() => setDialog('export')} disabled={!project.clips.length}>
          Export
        </button>
      </header>

      <aside className="left">
        <MediaBin media={project.media} urls={urls} fps={project.fps} onImport={importFiles} onAdd={addToTimeline} onRemove={removeMedia} />
        <EffectsPanel onApply={applyEffect} hasSelection={!!selected} />
      </aside>

      <main className="stage">
        <div className="player-wrap">
          {project.clips.length ? (
            <Player
              ref={playerRef}
              component={TimelineComposition}
              inputProps={inputProps}
              durationInFrames={duration}
              fps={project.fps}
              compositionWidth={project.width}
              compositionHeight={project.height}
              controls
              style={{width: '100%', height: '100%'}}
              acknowledgeRemotionLicense
            />
          ) : (
            <div className="empty-stage">
              <p>
                <strong>Drop video files anywhere</strong> to start, or use <em>Import</em> on the left.
              </p>
              <p className="muted">Clips stay in this browser. Nothing is uploaded unless you save the project to the cloud.</p>
            </div>
          )}
        </div>
      </main>

      <aside className="right">
        <Inspector project={project} clip={selectedClip} edit={edit} onDelete={deleteSelected} />
      </aside>

      <section className="bottom">
        <Timeline
          project={project}
          frame={frame}
          selected={selected}
          onSelect={setSelected}
          onSeek={seek}
          edit={edit}
          onDropMedia={addToTimeline}
          onDropEffect={applyEffect}
          onSplit={splitAtPlayhead}
        />
      </section>

      {dialog === 'projects' ? (
        <ProjectsDialog
          project={project}
          setProject={setProject}
          onClose={() => setDialog(null)}
          onReplace={replaceProject}
          notify={notify}
          setBusy={setBusy}
        />
      ) : null}
      {dialog === 'export' ? <ExportDialog project={project} urls={urls} onClose={() => setDialog(null)} notify={notify} setProject={setProject} /> : null}
      {busy ? <div className="busy">{busy}</div> : null}
      {toast ? <div className="toast">{toast}</div> : null}
      {dragging ? <div className="drop-hint">Drop to import</div> : null}
    </div>
  );
};
