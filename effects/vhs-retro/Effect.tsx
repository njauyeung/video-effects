import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ChannelSplit, ClipProps, Grain, Scanlines} from '../_shared/layers';

// VHS Retro
// Soft, oversaturated picture with red/blue colour bleed, scanlines, tape noise,
// a rolling tracking band and an on-screen PLAY label with a running timecode.
export type VhsRetroParams = {
  bleed: number; // px, red/blue offset
  softness: number; // px blur
  scanline: number; // 0-1, darkness of the scanlines
  noise: number; // 0-1
  label: string;
};
export type VhsRetroProps = ClipProps & VhsRetroParams;

export const vhsRetroDefaults: VhsRetroParams = {bleed: 6, softness: 1.2, scanline: 0.3, noise: 0.35, label: 'PLAY ▶'};

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0');

export const VhsRetro: React.FC<VhsRetroProps> = ({bleed, softness, scanline, noise, label, ...clip}) => {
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
      <AbsoluteFill style={{filter: `blur(${softness}px) saturate(1.35) contrast(1.1)`}}>
        <ChannelSplit id="vhs-bleed" {...clip} offsetX={bleed} />
      </AbsoluteFill>
      <Scanlines opacity={scanline} />
      <Grain opacity={noise} />
      <div style={{position: 'absolute', left: 0, right: 0, top: bandY, height: 14, backgroundColor: 'rgba(255,255,255,0.18)'}} />
      <div style={{...text, top: '7%', fontSize: height / 16}}>{label}</div>
      <div style={{...text, top: '86%', fontSize: height / 22}}>SP {timecode}</div>
    </AbsoluteFill>
  );
};
