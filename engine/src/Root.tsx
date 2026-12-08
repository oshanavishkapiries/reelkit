import React from 'react';
import {Composition} from 'remotion';
import {FPS, H, TOTAL, W} from './theme';
import {Main} from './Main';
import {ThumbnailRoot} from './ThumbnailRoot';

export const Root: React.FC = () => (
  <>
    <Composition id="Reel" component={Main} durationInFrames={Math.ceil(TOTAL * FPS)} fps={FPS} width={W} height={H} defaultProps={{showSafe: false}} />
    {/* same video with the platform safe area outlined, for layout checks */}
    <Composition id="ReelSafe" component={Main} durationInFrames={Math.ceil(TOTAL * FPS)} fps={FPS} width={W} height={H} defaultProps={{showSafe: true}} />
    {/* the thumbnail: one frame, same size (aspect ratio) and style as the video; rendered by render.py / thumbnail.py */}
    {/* (a one-frame Composition, not <Still>: Still forces fps 1, which would break useT and the timing helpers) */}
    <Composition id="Thumbnail" component={ThumbnailRoot} durationInFrames={1} fps={FPS} width={W} height={H} />
  </>
);
