import React from 'react';
import {AbsoluteFill, OffthreadVideo, useCurrentFrame, useVideoConfig} from 'remotion';

// VHS Retro
// Soft, oversaturated picture with red/blue colour bleed, scanlines, tape noise,
// a rolling tracking band and an on-screen PLAY label with a running timecode.
export type VhsRetroProps = {
  src: string;
  bleed: number; // px, red/blue offset
  softness: number; // px blur
  scanline: number; // 0-1, darkness of the scanlines
  label: string;
};

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0');

export const VhsRetro: React.FC<VhsRetroProps> = ({src, bleed, softness, scanline, label}) => {
  const frame = useCurrentFrame();
  const {fps, height} = useVideoConfig();
  const t = frame / fps;
  const bandY = ((t * 160) % (height + 40)) - 40;
  const timecode = `${pad(t / 3600)}:${pad((t / 60) % 60)}:${pad(t % 60)}.${pad((t % 1) * 1000, 3)}`;
  const text: React.CSSProperties = {
    position: 'absolute',
    left: '5%',
    color: 'white',
    fontFamily: '"DejaVu Sans Mono", "Courier New", monospace',
    textShadow: '3px 3px 0 rgba(0,0,0,0.6)',
  };

  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id="vhs-bleed" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
          <feOffset in="r" dx={-bleed} result="r2" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
          <feOffset in="b" dx={bleed} result="b2" />
          <feBlend in="r2" in2="g" mode="screen" result="rg" />
          <feBlend in="rg" in2="b2" mode="screen" />
        </filter>
        <filter id="vhs-noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={frame} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </svg>
      <OffthreadVideo
        src={src}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: `url(#vhs-bleed) blur(${softness}px) saturate(1.35) contrast(1.1)`,
          transform: `scale(${1 + (2 * bleed + 4 * softness) / 1280})`,
        }}
      />
      <AbsoluteFill
        style={{background: `repeating-linear-gradient(to bottom, transparent 0 3px, rgba(0,0,0,${scanline}) 3px 4px)`}}
      />
      <svg style={{position: 'absolute', inset: 0, width: '100%', height: '100%', mixBlendMode: 'overlay', opacity: 0.35}}>
        <rect width="100%" height="100%" filter="url(#vhs-noise)" />
      </svg>
      <div style={{position: 'absolute', left: 0, right: 0, top: bandY, height: 14, background: 'rgba(255,255,255,0.18)'}} />
      <div style={{...text, top: '7%', fontSize: height / 16}}>{label}</div>
      <div style={{...text, top: '86%', fontSize: height / 22}}>SP {timecode}</div>
    </AbsoluteFill>
  );
};
