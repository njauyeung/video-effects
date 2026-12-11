import React, {useRef} from 'react';
import {formatBytes, formatTime, type MediaItem} from '../types';

type Props = {
  media: MediaItem[];
  urls: Record<string, string>;
  fps: number;
  onImport: (files: File[]) => void;
  onAdd: (mediaId: string) => void;
  onRemove: (mediaId: string) => void;
};

export const MediaBin: React.FC<Props> = ({media, urls, fps, onImport, onAdd, onRemove}) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="panel media">
      <div className="panel-head">
        <h3>Media</h3>
        <button className="primary small" onClick={() => input.current?.click()}>
          Import
        </button>
        <input
          ref={input}
          type="file"
          accept="video/*,.mov,.mp4,.webm,.m4v"
          multiple
          hidden
          onChange={(e) => {
            onImport(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </div>
      {!media.length ? <p className="muted small">No clips yet. Import or drop video files.</p> : null}
      <ul className="media-list">
        {media.map((m) => (
          <li
            key={m.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-media-id', m.id);
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onDoubleClick={() => onAdd(m.id)}
            title="Drag onto the timeline, or double-click to add at the end"
          >
            <span className="thumb">{urls[m.id] ? <video src={`${urls[m.id]}#t=0.5`} muted preload="metadata" /> : <span className="missing">!</span>}</span>
            <span className="meta">
              <span className="nm">{m.name}</span>
              <span className="muted small">
                {formatTime(m.durationInFrames, fps)} · {m.width}×{m.height} · {formatBytes(m.size)}
              </span>
            </span>
            <span className="acts">
              <button className="small" onClick={() => onAdd(m.id)} title="Add to end of timeline">
                +
              </button>
              <button className="small" onClick={() => onRemove(m.id)} title="Remove from project and this browser">
                ×
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
