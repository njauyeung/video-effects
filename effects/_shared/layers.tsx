import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Video} from '@remotion/media';
import noise0 from './noise-0.png';
import noise1 from './noise-1.png';
import noise2 from './noise-2.png';
import noise3 from './noise-3.png';
import scanline from './scanline.png';

// Shared building blocks for the effects. Everything here sticks to features that work in all three
// places an effect can run: Remotion's live Player, server renders (`remotion render`) and
// in-browser export (@remotion/web-renderer). That means: <Video> from @remotion/media,
// SVG filters made only of feColorMatrix, CSS filters, transforms, mix-blend-mode,
// gradients and raster background images.

export type ClipProps = {
  src: string;
  /** Frames to skip at the start of the source clip (trim in-point). */
  trimBefore?: number;
  /** Mute this clip's audio. */
  muted?: boolean;
};

const fill: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%'};

/** Plain full-frame video. */
export const Clip: React.FC<ClipProps & {style?: React.CSSProperties}> = ({src, trimBefore, muted, style}) => (
  <Video src={src} trimBefore={trimBefore || undefined} muted={muted} objectFit="cover" style={{...fill, ...style}} />
);

const CHANNEL_MATRIX = {
  r: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
  g: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
  b: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
} as const;

/** Hidden SVG holding the red/green/blue isolation filters. Render once per effect. */
export const ChannelFilters: React.FC<{id: string}> = ({id}) => (
  <svg width="0" height="0" style={{position: 'absolute'}} aria-hidden>
    {(['r', 'g', 'b'] as const).map((c) => (
      <filter key={c} id={`${id}-${c}`} primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values={CHANNEL_MATRIX[c]} />
      </filter>
    ))}
  </svg>
);

/**
 * Splits the clip into red, green and blue copies, moves red and blue apart and screens them back
 * together over black. offset = 0 gives the original picture back.
 */
export const ChannelSplit: React.FC<ClipProps & {id: string; offsetX: number; offsetY?: number}> = ({
  id,
  src,
  trimBefore,
  muted,
  offsetX,
  offsetY = 0,
}) => {
  // Unique per instance so two clips using the same effect never share filter ids.
  const uid = `${id}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  // Scale up slightly so the shifted channels never expose the frame edge.
  const cover = 1 + (2 * Math.max(Math.abs(offsetX), Math.abs(offsetY)) + 2) / 1080;
  const layer = (c: 'r' | 'g' | 'b', dx: number, dy: number, audio: boolean) => (
    <AbsoluteFill
      key={c}
      style={{
        transform: `translate(${dx}px, ${dy}px) scale(${cover})`,
        mixBlendMode: c === 'r' ? 'normal' : 'screen',
      }}
    >
      <Clip src={src} trimBefore={trimBefore} muted={muted || !audio} style={{filter: `url(#${uid}-${c})`}} />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden', isolation: 'isolate'}}>
      <ChannelFilters id={uid} />
      {layer('r', -offsetX, offsetY, false)}
      {layer('g', 0, 0, true)}
      {layer('b', offsetX, -offsetY, false)}
    </AbsoluteFill>
  );
};

const NOISE = [noise0, noise1, noise2, noise3];

/** Moving film/tape grain: a noise tile that jumps to a new position every frame. */
export const Grain: React.FC<{opacity: number; scale?: number; blend?: React.CSSProperties['mixBlendMode']}> = ({
  opacity,
  scale = 1,
  blend = 'overlay',
}) => {
  const frame = useCurrentFrame();
  // Cheap deterministic pseudo-random offsets so renders are repeatable.
  const x = (frame * 7919) % 256;
  const y = (frame * 104729) % 256;
  const size = 256 * scale;
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${NOISE[frame % NOISE.length]})`,
        backgroundRepeat: 'repeat',
        backgroundSize: `${size}px ${size}px`,
        backgroundPosition: `${x}px ${y}px`,
        mixBlendMode: blend,
        opacity,
        pointerEvents: 'none',
      }}
    />
  );
};

/** Horizontal scanlines (every 4th pixel row darkened). */
export const Scanlines: React.FC<{opacity: number}> = ({opacity}) => (
  <AbsoluteFill
    style={{
      backgroundImage: `url(${scanline})`,
      backgroundRepeat: 'repeat',
      backgroundSize: '4px 4px',
      imageRendering: 'pixelated',
      opacity,
      pointerEvents: 'none',
    }}
  />
);

/** Darkened corners. strength 0..1 */
export const Vignette: React.FC<{strength: number}> = ({strength}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,${strength * 0.4}) 75%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: 'none',
    }}
  />
);

/** A filter id that is unique per component instance (safe inside CSS url()). */
export const useFilterId = (prefix: string) => `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
