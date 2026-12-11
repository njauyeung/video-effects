import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Clip, ClipProps, useFilterId} from '../_shared/layers';

// Cinematic Bars + Teal/Orange
// A colour matrix raises red contrast and lowers blue contrast around mid-grey, which pushes
// shadows toward teal and highlights toward orange. Then 2.39:1 letterbox bars slide in.
export type CinematicBarsGradeParams = {
  ratio: number; // target aspect: 2.39 scope, 2.0 univisium, 1.85 flat
  barInSeconds: number; // slide-in time (0 = static)
  tealOrange: number; // 0-1, grade strength
};
export type CinematicBarsGradeProps = ClipProps & CinematicBarsGradeParams;

export const cinematicBarsGradeDefaults: CinematicBarsGradeParams = {ratio: 2.39, barInSeconds: 0.6, tealOrange: 0.35};

const tealOrangeMatrix = (k: number) => {
  const r = 1 + 0.45 * k;
  const g = 1 + 0.1 * k;
  const b = 1 - 0.45 * k;
  // out = scale * in + (1 - scale) / 2  keeps mid-grey where it is
  return [
    [r, 0, 0, 0, (1 - r) / 2],
    [0, g, 0, 0, (1 - g) / 2 + 0.01 * k],
    [0, 0, b, 0, (1 - b) / 2],
    [0, 0, 0, 1, 0],
  ]
    .map((row) => row.map((v) => v.toFixed(4)).join(' '))
    .join('  ');
};

export const CinematicBarsGrade: React.FC<CinematicBarsGradeProps> = ({ratio, barInSeconds, tealOrange, ...clip}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const filterId = useFilterId('teal-orange');
  const bar = Math.max(0, (height - width / ratio) / 2);
  const grow =
    barInSeconds <= 0
      ? 1
      : interpolate(frame, [0, barInSeconds * fps], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});

  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <svg width="0" height="0" style={{position: 'absolute'}} aria-hidden>
        <filter id={filterId} primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={tealOrangeMatrix(tealOrange)} />
        </filter>
      </svg>
      <Clip {...clip} style={{filter: `url(#${filterId}) contrast(1.08) saturate(1.12)`}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: bar * grow, backgroundColor: 'black'}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: bar * grow, backgroundColor: 'black'}} />
    </AbsoluteFill>
  );
};
