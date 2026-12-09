import React from 'react';
import {AbsoluteFill, OffthreadVideo, useCurrentFrame, useVideoConfig} from 'remotion';

// RGB Split Glitch
// Splits the picture into red / green / blue copies, offsets red and blue, then screens them back
// together. A constant small offset gives a fringe; short bursts on a timer give the hard glitch.
export type RgbSplitGlitchProps = {
  src: string;
  shift: number; // px, always-on offset
  burstShift: number; // px, offset during a burst
  everySeconds: number; // time between bursts (match to your beat)
  burstSeconds: number; // length of each burst
};

export const RgbSplitGlitch: React.FC<RgbSplitGlitchProps> = ({src, shift, burstShift, everySeconds, burstSeconds}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const burst = t % everySeconds < burstSeconds;
  const s = burst ? burstShift : shift;
  const dy = burst ? 3 : 0;
  // Scale up a touch so the shifted channels never reveal coloured edges.
  const cover = 1 + (2 * Math.max(shift, burstShift)) / 1280;

  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id="rgb-split" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
          <feOffset in="r" dx={-s} dy={dy} result="rShift" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
          <feOffset in="b" dx={s} dy={-dy} result="bShift" />
          <feBlend in="rShift" in2="g" mode="screen" result="rg" />
          <feBlend in="rg" in2="bShift" mode="screen" />
        </filter>
        <filter id="glitch-noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </svg>
      <OffthreadVideo src={src} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'url(#rgb-split)', transform: `scale(${cover})`}} />
      {burst ? (
        <svg style={{position: 'absolute', inset: 0, width: '100%', height: '100%', mixBlendMode: 'overlay', opacity: 0.45}}>
          <rect width="100%" height="100%" filter="url(#glitch-noise)" />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
