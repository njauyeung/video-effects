import React, {useMemo, useRef, useState} from 'react';
import type {Edit} from '../App';
import {clipStarts, formatTime, type Project, totalFrames} from '../types';
import {getEffect} from '../../../effects/index';

type Props = {
  project: Project;
  frame: number;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onSeek: (f: number) => void;
  edit: Edit;
  onDropMedia: (mediaId: string, index?: number) => void;
  onDropEffect: (slug: string, clipId: string) => void;
  onSplit: () => void;
};

type Drag =
  | {kind: 'move'; id: string; startX: number; dx: number}
  | {kind: 'trim-start' | 'trim-end'; id: string; startX: number; orig: {trimStart: number; duration: number}; maxDuration: number};

const HUES = [214, 268, 160, 24, 330, 190, 48];

export const Timeline: React.FC<Props> = ({project, frame, selected, onSelect, onSeek, edit, onDropMedia, onDropEffect, onSplit}) => {
  const [zoom, setZoom] = useState(3); // px per frame
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const starts = clipStarts(project);
  const total = totalFrames(project);
  const width = Math.max(total * zoom + 400, 800);
  const mediaById = useMemo(() => Object.fromEntries(project.media.map((m) => [m.id, m])), [project.media]);

  const xToFrame = (clientX: number) => {
    const el = scrollRef.current!;
    const x = clientX - el.getBoundingClientRect().left + el.scrollLeft - 12;
    return Math.max(0, Math.round(x / zoom));
  };
  const indexAt = (clientX: number) => {
    const f = xToFrame(clientX);
    const i = project.clips.findIndex((c, k) => f < starts[k] + c.duration / 2);
    return i < 0 ? project.clips.length : i;
  };

  // ---- pointer handling for move / trim ----
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const dxFrames = Math.round((e.clientX - drag.startX) / zoom);
    if (drag.kind === 'move') {
      setDrag({...drag, dx: e.clientX - drag.startX});
      setDropIndex(indexAt(e.clientX));
      return;
    }
    edit(
      (p) => ({
      ...p,
      clips: p.clips.map((c) => {
        if (c.id !== drag.id) return c;
        if (drag.kind === 'trim-end') {
          const duration = Math.min(drag.maxDuration - drag.orig.trimStart, Math.max(3, drag.orig.duration + dxFrames));
          return {...c, duration};
        }
        const d = Math.max(-drag.orig.trimStart, Math.min(drag.orig.duration - 3, dxFrames));
        return {...c, trimStart: drag.orig.trimStart + d, duration: drag.orig.duration - d};
      }),
    }),
      true,
    );
  };
  const onPointerUp = () => {
    if (drag?.kind === 'move' && dropIndex !== null && Math.abs(drag.dx) > 4) {
      const from = project.clips.findIndex((c) => c.id === drag.id);
      edit((p) => {
        const clips = [...p.clips];
        const [c] = clips.splice(from, 1);
        clips.splice(dropIndex > from ? dropIndex - 1 : dropIndex, 0, c);
        return {...p, clips};
      });
    }
    setDrag(null);
    setDropIndex(null);
  };

  // ---- ruler ticks ----
  const secondsPx = project.fps * zoom;
  const step = secondsPx > 120 ? 1 : secondsPx > 50 ? 2 : secondsPx > 25 ? 5 : 10;
  const ticks: number[] = [];
  for (let s = 0; s * project.fps * zoom < width; s += step) ticks.push(s);

  return (
    <div className="timeline">
      <div className="tl-tools">
        <span className="time">
          {formatTime(frame, project.fps)} <span className="muted">/ {formatTime(total, project.fps)}</span>
        </span>
        <button onClick={onSplit} title="Split clip at playhead (S)">
          Split
        </button>
        <span className="muted hint">Drag clips to reorder · drag edges to trim · S split · Del remove · Space play</span>
        <div className="spacer" />
        <label className="zoom">
          Zoom
          <input type="range" min={0.5} max={12} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
      </div>
      <div
        className="tl-scroll"
        ref={scrollRef}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-media-id')) {
            e.preventDefault();
            setDropIndex(indexAt(e.clientX));
          }
        }}
        onDragLeave={() => setDropIndex(null)}
        onDrop={(e) => {
          const id = e.dataTransfer.getData('application/x-media-id');
          if (id) {
            e.preventDefault();
            e.stopPropagation();
            onDropMedia(id, indexAt(e.clientX));
          }
          setDropIndex(null);
        }}
      >
        <div className="tl-inner" style={{width}}>
          <div
            className="ruler"
            onPointerDown={(e) => {
              onSeek(xToFrame(e.clientX));
              const move = (ev: PointerEvent) => onSeek(xToFrame(ev.clientX));
              const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
              };
              window.addEventListener('pointermove', move);
              window.addEventListener('pointerup', up);
            }}
          >
            {ticks.map((s) => (
              <span key={s} className="tick" style={{left: 12 + s * project.fps * zoom}}>
                {formatTime(s * project.fps, project.fps).replace(/\.00$/, '')}
              </span>
            ))}
          </div>

          <div
            className="track"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                onSelect(null);
                onSeek(Math.min(total, xToFrame(e.clientX)));
              }
            }}
          >
            {!project.clips.length ? <div className="track-empty">Drag clips here from Media</div> : null}
            {project.clips.map((c, i) => {
              const m = mediaById[c.mediaId];
              const left = 12 + starts[i] * zoom + (drag?.kind === 'move' && drag.id === c.id ? drag.dx : 0);
              const fx = c.effect ? getEffect(c.effect.slug) : null;
              const hue = HUES[project.media.findIndex((x) => x.id === c.mediaId) % HUES.length];
              return (
                <div
                  key={c.id}
                  className={`clip ${selected === c.id ? 'sel' : ''} ${drag?.kind === 'move' && drag.id === c.id ? 'moving' : ''}`}
                  style={{left, width: Math.max(6, c.duration * zoom - 2), ['--hue' as string]: hue}}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelect(c.id);
                    (e.currentTarget.closest('.tl-scroll') as HTMLElement).setPointerCapture(e.pointerId);
                    setDrag({kind: 'move', id: c.id, startX: e.clientX, dx: 0});
                  }}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes('application/x-effect-slug')) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    const slug = e.dataTransfer.getData('application/x-effect-slug');
                    if (slug) {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelect(c.id);
                      onDropEffect(slug, c.id);
                    }
                  }}
                  title={m?.name}
                >
                  <div
                    className="handle l"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect(c.id);
                      (e.currentTarget.closest('.tl-scroll') as HTMLElement).setPointerCapture(e.pointerId);
                      edit((p) => p);
                      setDrag({kind: 'trim-start', id: c.id, startX: e.clientX, orig: {trimStart: c.trimStart, duration: c.duration}, maxDuration: m?.durationInFrames ?? c.duration});
                    }}
                  />
                  <div className="clip-body">
                    <span className="clip-name">{m?.name ?? 'Missing clip'}</span>
                    {fx ? <span className="fx-badge">{fx.name}</span> : null}
                    <span className="clip-len">{formatTime(c.duration, project.fps)}</span>
                  </div>
                  <div
                    className="handle r"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect(c.id);
                      (e.currentTarget.closest('.tl-scroll') as HTMLElement).setPointerCapture(e.pointerId);
                      edit((p) => p);
                      setDrag({kind: 'trim-end', id: c.id, startX: e.clientX, orig: {trimStart: c.trimStart, duration: c.duration}, maxDuration: m?.durationInFrames ?? c.duration});
                    }}
                  />
                  {c.flashOut && i < project.clips.length - 1 ? <span className="flash-mark" title="Flash into next clip">✦</span> : null}
                </div>
              );
            })}
            {dropIndex !== null ? (
              <div className="drop-line" style={{left: 12 + (dropIndex < project.clips.length ? starts[dropIndex] : total) * zoom - 2}} />
            ) : null}
          </div>

          <div className="playhead" style={{left: 12 + frame * zoom}} />
        </div>
      </div>
    </div>
  );
};
