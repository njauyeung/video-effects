import React from 'react';
import {AbsoluteFill, OffthreadVideo, useCurrentFrame} from 'remotion';

// Film Grain + Vignette
// Gentle contrast/saturation, a fresh noise pattern every frame (overlay blend), and darkened corners.
export type FilmGrainVignetteProps = {
  src: string;
  grain: number; // 0-1, grain opacity
  vignette: number; // 0-1, corner darkness
  contrast: number;
  saturation: number;
};

export const FilmGrainVignette: React.FC<FilmGrainVignetteProps> = ({src, grain, vignette, contrast, saturation}) => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <OffthreadVideo
        src={src}
        style={{width: '100%', height: '100%', objectFit: 'cover', filter: `contrast(${contrast}) saturate(${saturation})`}}
      />
      <svg style={{position: 'absolute', inset: 0, width: '100%', height: '100%', mixBlendMode: 'overlay', opacity: grain}}>
        <filter id="film-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={frame} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#film-grain)" />
      </svg>
      <AbsoluteFill
        style={{background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,${vignette * 0.4}) 75%, rgba(0,0,0,${vignette}) 100%)`}}
      />
    </AbsoluteFill>
  );
};
