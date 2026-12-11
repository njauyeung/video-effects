import React from 'react';
import {AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {Clip} from '../_shared/layers';

// Flash Transition
// Clip A plays, a white flash peaks at the cut, and clip B is revealed as the flash fades.
// Mirrors FFmpeg's xfade=transition=fadewhite. In the editor this is applied to the cut
// between two clips with `flashOpacity`.
export type FlashTransitionParams = {
  offsetSeconds: number; // when the flash starts (in clip A)
  durationSeconds: number; // total flash length
};
export type FlashTransitionProps = FlashTransitionParams & {srcA: string; srcB: string};

export const flashTransitionDefaults: FlashTransitionParams = {offsetSeconds: 1.75, durationSeconds: 0.5};

/** White overlay opacity for a flash centred on `cutFrame`, `lengthFrames` long. */
export const flashOpacity = (frame: number, cutFrame: number, lengthFrames: number) => {
  const half = Math.max(1, Math.round(lengthFrames / 2));
  return interpolate(frame, [cutFrame - half, cutFrame, cutFrame + half], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });
};

export const FlashTransition: React.FC<FlashTransitionProps> = ({srcA, srcB, offsetSeconds, durationSeconds}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const len = Math.max(2, Math.round(durationSeconds * fps));
  const start = Math.round(offsetSeconds * fps);
  const cut = start + Math.round(len / 2);

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <Sequence durationInFrames={cut}>
        <Clip src={srcA} />
      </Sequence>
      {/* B starts at the beginning of the flash, like xfade, but is only revealed at the cut. */}
      <Sequence from={start}>{frame >= cut ? <Clip src={srcB} trimBefore={cut - start} /> : null}</Sequence>
      <AbsoluteFill style={{backgroundColor: 'white', opacity: flashOpacity(frame, cut, len)}} />
    </AbsoluteFill>
  );
};
