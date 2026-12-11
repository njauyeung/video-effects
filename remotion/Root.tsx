import React from 'react';
import {Composition, staticFile} from 'remotion';
import {EFFECTS} from '../effects/index';

// One composition per effect, using the defaults from each effect's file. Swap `src` for your own
// footage in Remotion Studio (npm run studio) or on the command line:
//   npx remotion render remotion/index.ts zoom-punch out.mp4 --props='{"src":"my-clip.mp4"}'
const FPS = 30;
const clipA = staticFile('clip-a.mp4');
const clipB = staticFile('clip-b.mp4');

export const Root: React.FC = () => (
  <>
    {EFFECTS.map((e) => (
      <Composition
        key={e.slug}
        id={e.slug}
        component={e.component}
        durationInFrames={e.kind === 'transition' ? 105 : 120}
        fps={FPS}
        width={1280}
        height={720}
        defaultProps={e.kind === 'transition' ? {srcA: clipA, srcB: clipB, ...e.defaults} : {src: clipA, ...e.defaults}}
      />
    ))}
  </>
);
