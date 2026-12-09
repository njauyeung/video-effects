import React from 'react';
import {Composition, staticFile} from 'remotion';
import {RgbSplitGlitch} from '../effects/rgb-split-glitch/Effect';
import {ZoomPunch} from '../effects/zoom-punch/Effect';
import {FilmGrainVignette} from '../effects/film-grain-vignette/Effect';
import {FlashTransition} from '../effects/flash-transition/Effect';
import {VhsRetro} from '../effects/vhs-retro/Effect';
import {CinematicBarsGrade} from '../effects/cinematic-bars-grade/Effect';

// One composition per effect. Swap `src` for your own footage in Remotion Studio
// (npm run studio) or on the command line:
//   npx remotion render remotion/index.ts zoom-punch out.mp4 --props='{"src":"my-clip.mp4"}'
const FPS = 30;
const W = 1280;
const H = 720;
const clipA = staticFile('clip-a.mp4');
const clipB = staticFile('clip-b.mp4');

export const Root: React.FC = () => (
  <>
    <Composition id="rgb-split-glitch" component={RgbSplitGlitch} durationInFrames={120} fps={FPS} width={W} height={H}
      defaultProps={{src: clipA, shift: 6, burstShift: 28, everySeconds: 1, burstSeconds: 0.12}} />
    <Composition id="zoom-punch" component={ZoomPunch} durationInFrames={120} fps={FPS} width={W} height={H}
      defaultProps={{src: clipA, amount: 0.25, decay: 6, hits: [1, 2.5]}} />
    <Composition id="film-grain-vignette" component={FilmGrainVignette} durationInFrames={120} fps={FPS} width={W} height={H}
      defaultProps={{src: clipA, grain: 0.18, vignette: 0.45, contrast: 1.06, saturation: 0.9}} />
    <Composition id="flash-transition" component={FlashTransition} durationInFrames={105} fps={FPS} width={W} height={H}
      defaultProps={{srcA: clipA, srcB: clipB, offsetSeconds: 1.75, durationSeconds: 0.5}} />
    <Composition id="vhs-retro" component={VhsRetro} durationInFrames={120} fps={FPS} width={W} height={H}
      defaultProps={{src: clipA, bleed: 6, softness: 1.2, scanline: 0.28, label: 'PLAY ▶'}} />
    <Composition id="cinematic-bars-grade" component={CinematicBarsGrade} durationInFrames={120} fps={FPS} width={W} height={H}
      defaultProps={{src: clipA, ratio: 2.39, barInSeconds: 0.6, tealOrange: 0.35}} />
  </>
);
