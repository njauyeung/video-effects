import React from 'react';
import {EFFECTS} from '../../../effects/index';

// Previews come from the effects library site that is deployed alongside the editor.
export const EffectsPanel: React.FC<{onApply: (slug: string) => void; hasSelection: boolean}> = ({onApply, hasSelection}) => (
  <div className="panel effects">
    <h3>Effects</h3>
    <p className="muted small">{hasSelection ? 'Click to apply to the selected clip, or drag onto any clip.' : 'Drag onto a clip, or select a clip then click.'}</p>
    <div className="fx-grid">
      {EFFECTS.map((e) => (
        <button
          key={e.slug}
          className="fx"
          draggable
          onDragStart={(ev) => {
            ev.dataTransfer.setData('application/x-effect-slug', e.slug);
            ev.dataTransfer.effectAllowed = 'copy';
          }}
          onClick={() => onApply(e.slug)}
          onMouseEnter={(ev) => {
            const v = ev.currentTarget.querySelector('video');
            if (v) {
              if (!v.src) v.src = `/effects/${e.slug}/preview.mp4`;
              v.play().catch(() => {});
            }
          }}
          onMouseLeave={(ev) => ev.currentTarget.querySelector('video')?.pause()}
          title={e.kind === 'transition' ? 'Transition: flash from the clip into the next one' : e.name}
        >
          <span className="fx-thumb">
            <img src={`/effects/${e.slug}/poster.jpg`} alt="" loading="lazy" />
            <video muted loop playsInline preload="none" />
          </span>
          <span className="fx-name">
            {e.name}
            {e.kind === 'transition' ? <em> · transition</em> : null}
          </span>
        </button>
      ))}
    </div>
    <a className="small link" href="/" target="_blank" rel="noopener">
      Open effects library ↗
    </a>
  </div>
);
