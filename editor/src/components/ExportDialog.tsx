import React, {useEffect, useRef, useState} from 'react';
import {canRenderMediaOnWeb, renderMediaOnWeb} from '@remotion/web-renderer';
import {TimelineComposition} from '../Composition';
import {api} from '../api';
import {formatBytes, formatTime, type Project, totalFrames} from '../types';

type Props = {
  project: Project;
  urls: Record<string, string>;
  onClose: () => void;
  notify: (m: string) => void;
  setProject: React.Dispatch<React.SetStateAction<Project | null>>;
};

type Format = {container: 'mp4' | 'webm'; videoCodec: 'h264' | 'vp9' | 'vp8'; ext: string};
const CANDIDATES: Format[] = [
  {container: 'mp4', videoCodec: 'h264', ext: 'mp4'},
  {container: 'webm', videoCodec: 'vp9', ext: 'webm'},
  {container: 'webm', videoCodec: 'vp8', ext: 'webm'},
];

export const ExportDialog: React.FC<Props> = ({project, urls, onClose, notify, setProject}) => {
  const [format, setFormat] = useState<Format | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [quality, setQuality] = useState<'high' | 'medium' | 'low'>('high');
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{blob: Blob; url: string; seconds: number} | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const frames = totalFrames(project);

  useEffect(() => {
    (async () => {
      for (const f of CANDIDATES) {
        const r = await canRenderMediaOnWeb({container: f.container, videoCodec: f.videoCodec, width: project.width, height: project.height});
        if (r.canRender) return setFormat(f);
      }
      setProblem('This browser cannot encode video. Use a recent Chrome, Edge or Firefox.');
    })().catch((e) => setProblem(String(e)));
  }, [project.width, project.height]);

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  const start = async () => {
    if (!format) return;
    abort.current = new AbortController();
    setProgress(0);
    const t0 = performance.now();
    try {
      const out = await renderMediaOnWeb({
        composition: {
          id: 'timeline',
          component: TimelineComposition,
          width: project.width,
          height: project.height,
          fps: project.fps,
          durationInFrames: frames,
          defaultProps: {project, urls},
        },
        inputProps: {project, urls},
        container: format.container,
        videoCodec: format.videoCodec,
        videoBitrate: quality,
        signal: abort.current.signal,
        onProgress: (p) => setProgress(p.progress),
        licenseKey: 'free-license',
      });
      const blob = await out.getBlob();
      setResult({blob, url: URL.createObjectURL(blob), seconds: (performance.now() - t0) / 1000});
    } catch (e) {
      if (!abort.current?.signal.aborted) notify(`Export failed: ${(e as Error).message}`);
    } finally {
      setProgress(null);
    }
  };

  const fileName = `${project.name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim() || 'export'}.${format?.ext ?? 'mp4'}`;

  const saveToCloud = async () => {
    if (!result) return;
    try {
      setUploading(0);
      const stamped = fileName.replace(/(\.\w+)$/, ` ${new Date().toISOString().slice(0, 16).replace(':', '-')}$1`);
      await api.upload(project.id, 'exports', stamped, result.blob, (d) => setUploading(d));
      notify('Export saved to cloud.');
      setProject((p) => p);
    } catch (e) {
      notify(`Upload failed: ${(e as Error).message}`);
    } finally {
      setUploading(null);
    }
  };

  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && progress === null && onClose()}>
      <div className="sheet narrow">
        <button className="close" onClick={() => (progress !== null ? abort.current?.abort() : onClose())} aria-label="Close">
          ×
        </button>
        <h2>Export</h2>
        <p className="muted">
          {project.width}×{project.height} · {project.fps} fps · {formatTime(frames, project.fps)}
          {format ? ` · ${format.container.toUpperCase()} (${format.videoCodec.toUpperCase()})` : ''}
        </p>
        {problem ? <p className="warn">{problem}</p> : null}

        {!result && progress === null ? (
          <>
            <label className="field">
              <span>Quality</span>
              <select value={quality} onChange={(e) => setQuality(e.target.value as typeof quality)}>
                <option value="high">High</option>
                <option value="medium">Medium (smaller file)</option>
                <option value="low">Low (quick draft)</option>
              </select>
            </label>
            <p className="muted small">The video is rendered on this computer, so it costs nothing. Keep this tab open until it finishes.</p>
            <div className="btns">
              <button className="primary" onClick={start} disabled={!format}>
                Start export
              </button>
            </div>
          </>
        ) : null}

        {progress !== null ? (
          <div className="progress">
            <div className="meter">
              <div style={{width: `${Math.round(progress * 100)}%`}} />
            </div>
            <span className="small">{Math.round(progress * 100)}% · keep this tab open</span>
            <div className="btns">
              <button onClick={() => abort.current?.abort()}>Cancel</button>
            </div>
          </div>
        ) : null}

        {result ? (
          <div className="result">
            <video src={result.url} controls playsInline />
            <p className="small muted">
              {formatBytes(result.blob.size)} · rendered in {result.seconds.toFixed(1)}s
            </p>
            <div className="btns">
              <a className="button primary" href={result.url} download={fileName}>
                Download
              </a>
              <button onClick={saveToCloud} disabled={uploading !== null}>
                {uploading !== null ? `Uploading ${formatBytes(uploading)}…` : 'Save export to cloud'}
              </button>
              <button onClick={() => setResult(null)}>Export again</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
