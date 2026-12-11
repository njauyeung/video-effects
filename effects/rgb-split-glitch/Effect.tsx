import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ChannelSplit, ClipProps, Grain} from '../_shared/layers';

// RGB Split Glitch
// Red and blue copies of the picture are pulled apart and screened back over green.
// A small constant offset gives a colour fringe; short bursts on a timer give the hard glitch.
export type RgbSplitGlitchParams = {
  shift: number; // px, always-on offset
  burstShift: number; // px, offset during a burst
  everySeconds: number; // time between bursts (match to your beat)
  burstSeconds: number; // length of each burst
  noise: number; // 0-1, static during a burst
};
export type RgbSplitGlitchProps = ClipProps & RgbSplitGlitchParams;

export const rgbSplitGlitchDefaults: RgbSplitGlitchParams = {
  shift: 6,
  burstShift: 28,
  everySeconds: 1,
  burstSeconds: 0.12,
  noise: 0.45,
};

export const RgbSplitGlitch: React.FC<RgbSplitGlitchProps> = ({shift, burstShift, everySeconds, burstSeconds, noise, ...clip}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const burst = everySeconds > 0 && t % everySeconds < burstSeconds;

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <ChannelSplit id="rgb-split" {...clip} offsetX={burst ? burstShift : shift} offsetY={burst ? 3 : 0} />
      {burst && noise > 0 ? <Grain opacity={noise} scale={1.5} /> : null}
    </AbsoluteFill>
  );
};
