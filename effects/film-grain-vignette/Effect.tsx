import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Clip, ClipProps, Grain, Vignette} from '../_shared/layers';

// Film Grain + Vignette
// Gentle contrast and saturation, moving grain (overlay blend) and darkened corners.
export type FilmGrainVignetteParams = {
  grain: number; // 0-1, grain opacity
  vignette: number; // 0-1, corner darkness
  contrast: number;
  saturation: number;
};
export type FilmGrainVignetteProps = ClipProps & FilmGrainVignetteParams;

export const filmGrainVignetteDefaults: FilmGrainVignetteParams = {grain: 0.35, vignette: 0.45, contrast: 1.06, saturation: 0.9};

export const FilmGrainVignette: React.FC<FilmGrainVignetteProps> = ({grain, vignette, contrast, saturation, ...clip}) => (
  <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
    <Clip {...clip} style={{filter: `contrast(${contrast}) saturate(${saturation})`}} />
    <Grain opacity={grain} />
    <Vignette strength={vignette} />
  </AbsoluteFill>
);
