import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {FONT, FPS} from './theme';
import {THUMB} from '@gen/thumbnail';
import {Thumbnail} from '@gen/thumbcomp';

// The "Thumbnail" still: one frame at the video's size. The project's own thumbnail/Thumbnail.tsx if it has one,
// otherwise the automatic DefaultThumbnail (sync writes @gen/thumbcomp). THUMB.at shifts the clock, so a
// thumbnail that reuses time-based scene pieces (useT, cue) sees that moment of the video.
export const ThumbnailRoot: React.FC = () => (
  <AbsoluteFill style={{fontFamily: FONT}}>
    <Sequence from={-Math.round(THUMB.at * FPS)} layout="none">
      <Thumbnail />
    </Sequence>
  </AbsoluteFill>
);
