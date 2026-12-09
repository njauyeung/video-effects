import React from 'react';
import {AbsoluteFill, OffthreadVideo, useCurrentFrame, useVideoConfig} from 'remotion';

// Zoom Punch
// On each hit the frame jumps in by `amount`, then decays back to 100%.
// zoom(t) = 1 + amount * sum over hits of exp(-(t - hit) * decay)
export type ZoomPunchProps = {
  src: string;
  amount: number; // extra zoom at the hit (0.25 = 125%)
  decay: number; // how fast it eases back (higher = snappier)
  hits: number[]; // seconds where a punch lands
};

export const ZoomPunch: React.FC<ZoomPunchProps> = ({src, amount, decay, hits}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const pulse = hits.reduce((sum, h) => (t >= h ? sum + Math.exp(-(t - h) * decay) : sum), 0);
  const scale = 1 + amount * pulse;

  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <OffthreadVideo
        src={src}
        style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${scale})`, transformOrigin: '50% 50%'}}
      />
    </AbsoluteFill>
  );
};
