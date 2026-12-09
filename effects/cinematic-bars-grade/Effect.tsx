import React from 'react';
import {AbsoluteFill, Easing, interpolate, OffthreadVideo, useCurrentFrame, useVideoConfig} from 'remotion';

// Cinematic Bars + Teal/Orange
// A per-channel tone curve pushes shadows toward teal and highlights toward orange,
// then 2.39:1 letterbox bars slide in from the top and bottom.
export type CinematicBarsGradeProps = {
  src: string;
  ratio: number; // target aspect: 2.39 scope, 2.0 univisium, 1.85 flat
  barInSeconds: number; // slide-in time (0 = static)
  tealOrange: number; // 0-1, grade strength
};

const table = (pts: number[]) => pts.map((v) => Math.min(1, Math.max(0, v)).toFixed(3)).join(' ');

export const CinematicBarsGrade: React.FC<CinematicBarsGradeProps> = ({src, ratio, barInSeconds, tealOrange: k}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const bar = Math.max(0, (height - width / ratio) / 2);
  const grow =
    barInSeconds <= 0
      ? 1
      : interpolate(frame, [0, barInSeconds * fps], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});

  // Curve points at input 0, .25, .5, .75, 1
  const r = table([0, 0.25 - 0.3 * k, 0.5, 0.75 + 0.25 * k, 1]);
  const g = table([0, 0.25 + 0.05 * k, 0.5, 0.75 + 0.05 * k, 1]);
  const b = table([0.15 * k, 0.25 + 0.3 * k, 0.5, 0.75 - 0.3 * k, 1 - 0.25 * k]);

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id="teal-orange" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="table" tableValues={r} />
            <feFuncG type="table" tableValues={g} />
            <feFuncB type="table" tableValues={b} />
          </feComponentTransfer>
        </filter>
      </svg>
      <OffthreadVideo
        src={src}
        style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'url(#teal-orange) contrast(1.08) saturate(1.12)'}}
      />
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: bar * grow, background: 'black'}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: bar * grow, background: 'black'}} />
    </AbsoluteFill>
  );
};
