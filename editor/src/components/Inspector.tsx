import React from 'react';
import type {Edit} from '../App';
import {EFFECTS, getEffect, type ParamValue} from '../../../effects/index';
import {type ClipItem, formatTime, type Project} from '../types';

const label = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

const ParamInput: React.FC<{name: string; value: ParamValue; onChange: (v: ParamValue) => void}> = ({name, value, onChange}) => {
  if (Array.isArray(value)) {
    return (
      <label className="field">
        <span>{label(name)} (s, comma separated)</span>
        <input
          defaultValue={value.join(', ')}
          onBlur={(e) =>
            onChange(
              e.target.value
                .split(',')
                .map((x) => Number(x.trim()))
                .filter((x) => !Number.isNaN(x)),
            )
          }
        />
      </label>
    );
  }
  if (typeof value === 'number') {
    const step = Math.abs(value) >= 10 ? 1 : Math.abs(value) >= 1 ? 0.1 : 0.01;
    return (
      <label className="field">
        <span>{label(name)}</span>
        <input type="number" step={step} value={value} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />
      </label>
    );
  }
  return (
    <label className="field">
      <span>{label(name)}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
};

export const Inspector: React.FC<{project: Project; clip: ClipItem | null; edit: Edit; onDelete: () => void}> = ({project, clip, edit, onDelete}) => {
  if (!clip) {
    return (
      <div className="panel inspector">
        <h3>Inspector</h3>
        <p className="muted">Select a clip on the timeline to trim it, add an effect or a flash into the next clip.</p>
        <div className="stats">
          <div>
            <span className="muted">Canvas</span> {project.width}×{project.height} · {project.fps} fps
          </div>
          <div>
            <span className="muted">Clips</span> {project.clips.length}
          </div>
        </div>
      </div>
    );
  }
  const media = project.media.find((m) => m.id === clip.mediaId);
  const fps = project.fps;
  const idx = project.clips.findIndex((c) => c.id === clip.id);
  const set = (fn: (c: ClipItem) => ClipItem) => edit((p) => ({...p, clips: p.clips.map((c) => (c.id === clip.id ? fn(c) : c))}));
  const def = clip.effect ? getEffect(clip.effect.slug) : null;
  const maxFrames = media?.durationInFrames ?? clip.trimStart + clip.duration;

  return (
    <div className="panel inspector">
      <h3>Clip</h3>
      <p className="clip-title" title={media?.name}>
        {media?.name ?? 'Missing clip'}
      </p>
      <div className="row2">
        <label className="field">
          <span>Start in source (s)</span>
          <input
            type="number"
            step={0.1}
            min={0}
            value={+(clip.trimStart / fps).toFixed(2)}
            onChange={(e) => {
              const ts = Math.max(0, Math.min(maxFrames - 3, Math.round(Number(e.target.value) * fps)));
              set((c) => ({...c, trimStart: ts, duration: Math.min(c.duration, maxFrames - ts)}));
            }}
          />
        </label>
        <label className="field">
          <span>Length (s)</span>
          <input
            type="number"
            step={0.1}
            min={0.1}
            value={+(clip.duration / fps).toFixed(2)}
            onChange={(e) => {
              const d = Math.max(3, Math.min(maxFrames - clip.trimStart, Math.round(Number(e.target.value) * fps)));
              set((c) => ({...c, duration: d}));
            }}
          />
        </label>
      </div>
      <p className="muted small">Source length {formatTime(maxFrames, fps)}</p>

      <h3>Effect</h3>
      <select
        value={clip.effect?.slug ?? ''}
        onChange={(e) => {
          const d = getEffect(e.target.value);
          set((c) => ({...c, effect: d ? {slug: d.slug, params: {...d.defaults}} : null}));
        }}
      >
        <option value="">None</option>
        {EFFECTS.filter((e) => e.kind === 'clip').map((e) => (
          <option key={e.slug} value={e.slug}>
            {e.name}
          </option>
        ))}
      </select>
      {def && clip.effect ? (
        <div className="params">
          {Object.entries({...def.defaults, ...clip.effect.params}).map(([k, v]) => (
            <ParamInput
              key={`${clip.id}-${def.slug}-${k}`}
              name={k}
              value={v}
              onChange={(nv) => set((c) => ({...c, effect: c.effect ? {...c.effect, params: {...c.effect.params, [k]: nv}} : c.effect}))}
            />
          ))}
          <button className="link" onClick={() => set((c) => ({...c, effect: {slug: def.slug, params: {...def.defaults}}}))}>
            Reset to defaults
          </button>
        </div>
      ) : null}

      <h3>Into next clip</h3>
      <label className="check">
        <input
          type="checkbox"
          checked={!!clip.flashOut}
          onChange={(e) => set((c) => ({...c, flashOut: e.target.checked ? {lengthFrames: Math.round(0.5 * fps)} : null}))}
        />
        White flash
      </label>
      {clip.flashOut ? (
        <label className="field">
          <span>Flash length (s)</span>
          <input
            type="number"
            step={0.05}
            min={0.1}
            value={+(clip.flashOut.lengthFrames / fps).toFixed(2)}
            onChange={(e) => set((c) => ({...c, flashOut: {lengthFrames: Math.max(2, Math.round(Number(e.target.value) * fps))}}))}
          />
        </label>
      ) : null}
      {clip.flashOut && idx === project.clips.length - 1 ? <p className="muted small">Add a clip after this one to see the flash.</p> : null}

      <div className="danger-row">
        <button onClick={onDelete}>Remove clip</button>
      </div>
    </div>
  );
};
