import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {getEffect} from '../../effects/index';
import {Clip} from '../../effects/_shared/layers';
import {flashOpacity} from '../../effects/flash-transition/Effect';
import {clipStarts, type CompositionProps} from './types';

// The whole timeline as one Remotion composition. The same component drives the live preview
// (Player), the in-browser export and, later, server renders and the Claude connector.
export const TimelineComposition: React.FC<CompositionProps> = ({project, urls}) => {
  const frame = useCurrentFrame();
  const starts = clipStarts(project);

  // Flash overlays sit on the cut after any clip that has flashOut set.
  let flash = 0;
  project.clips.forEach((c, i) => {
    if (c.flashOut && i < project.clips.length - 1) {
      flash = Math.max(flash, flashOpacity(frame, starts[i] + c.duration, c.flashOut.lengthFrames));
    }
  });

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      {project.clips.map((c, i) => {
        const src = urls[c.mediaId];
        if (!src) return null;
        const def = c.effect ? getEffect(c.effect.slug) : undefined;
        const Effect = def && def.kind === 'clip' ? def.component : null;
        return (
          <Sequence key={c.id} from={starts[i]} durationInFrames={c.duration} name={c.id}>
            {Effect ? (
              <Effect {...def!.defaults} {...c.effect!.params} src={src} trimBefore={c.trimStart} />
            ) : (
              <Clip src={src} trimBefore={c.trimStart} />
            )}
          </Sequence>
        );
      })}
      {flash > 0 ? <AbsoluteFill style={{backgroundColor: 'white', opacity: flash}} /> : null}
    </AbsoluteFill>
  );
};
