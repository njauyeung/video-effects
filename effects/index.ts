// Registry of every effect. The editor, the Remotion Studio root and the Claude connector read from here.
import type React from 'react';
import {RgbSplitGlitch, rgbSplitGlitchDefaults} from './rgb-split-glitch/Effect';
import {ZoomPunch, zoomPunchDefaults} from './zoom-punch/Effect';
import {FilmGrainVignette, filmGrainVignetteDefaults} from './film-grain-vignette/Effect';
import {FlashTransition, flashTransitionDefaults} from './flash-transition/Effect';
import {VhsRetro, vhsRetroDefaults} from './vhs-retro/Effect';
import {CinematicBarsGrade, cinematicBarsGradeDefaults} from './cinematic-bars-grade/Effect';

export type ParamValue = number | string | number[];
export type EffectParams = Record<string, ParamValue>;

export type EffectDef = {
  slug: string;
  name: string;
  /** 'clip' effects wrap one clip; 'transition' effects sit on the cut between two clips. */
  kind: 'clip' | 'transition';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: React.FC<any>;
  defaults: EffectParams;
};

export const EFFECTS: EffectDef[] = [
  {slug: 'rgb-split-glitch', name: 'RGB Split Glitch', kind: 'clip', component: RgbSplitGlitch, defaults: rgbSplitGlitchDefaults},
  {slug: 'zoom-punch', name: 'Zoom Punch', kind: 'clip', component: ZoomPunch, defaults: zoomPunchDefaults},
  {slug: 'film-grain-vignette', name: 'Film Grain + Vignette', kind: 'clip', component: FilmGrainVignette, defaults: filmGrainVignetteDefaults},
  {slug: 'flash-transition', name: 'Flash Transition', kind: 'transition', component: FlashTransition, defaults: flashTransitionDefaults},
  {slug: 'vhs-retro', name: 'VHS Retro', kind: 'clip', component: VhsRetro, defaults: vhsRetroDefaults},
  {slug: 'cinematic-bars-grade', name: 'Cinematic Bars + Teal/Orange', kind: 'clip', component: CinematicBarsGrade, defaults: cinematicBarsGradeDefaults},
];

export const getEffect = (slug: string | null | undefined) => EFFECTS.find((e) => e.slug === slug);
