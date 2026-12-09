import React from 'react';
import {AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';

// Flash Transition
// Clip A plays, a white flash peaks at the cut, and clip B is revealed as the flash fades.
// Mirrors FFmpeg's xfade=transition=fadewhite.
export type FlashTransitionProps = {
  srcA: string;
  srcB: string;
  offsetSeconds: number; // when the flash starts
  durationSeconds: number; // total flash length
};

export const FlashTransition: React.FC<FlashTransitionProps> = ({srcA, srcB, offsetSeconds, durationSeconds}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const start = Math.round(offsetSeconds * fps);
  const len = Math.max(2, Math.round(durationSeconds * fps));
  const mid = start + Math.round(len / 2);

  const white = interpolate(frame, [start, mid, start + len], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <Sequence durationInFrames={mid}>
        <OffthreadVideo src={srcA} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </Sequence>
      <Sequence from={start} layout="none">
        {frame >= mid ? (
          <AbsoluteFill>
            <OffthreadVideo src={srcB} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          </AbsoluteFill>
        ) : null}
      </Sequence>
      <AbsoluteFill style={{backgroundColor: 'white', opacity: white}} />
    </AbsoluteFill>
  );
};
