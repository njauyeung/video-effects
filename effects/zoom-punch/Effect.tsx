import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Clip, ClipProps} from '../_shared/layers';

// Zoom Punch
// On each hit the frame jumps in by `amount`, then decays back to 100%.
// zoom(t) = 1 + amount * sum over hits of exp(-(t - hit) * decay)
export type ZoomPunchParams = {
  amount: number; // extra zoom at the hit (0.25 = 125%)
  decay: number; // how fast it eases back (higher = snappier)
  hits: number[]; // seconds (from the start of the clip) where a punch lands
};
export type ZoomPunchProps = ClipProps & ZoomPunchParams;

export const zoomPunchDefaults: ZoomPunchParams = {amount: 0.25, decay: 6, hits: [1, 2.5]};

export const ZoomPunch: React.FC<ZoomPunchProps> = ({amount, decay, hits, ...clip}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const pulse = (hits ?? []).reduce((sum, h) => (t >= h ? sum + Math.exp(-(t - h) * decay) : sum), 0);
  const scale = 1 + amount * pulse;

  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${scale})`, transformOrigin: '50% 50%'}}>
        <Clip {...clip} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
