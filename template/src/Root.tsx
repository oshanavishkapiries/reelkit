import React from 'react';
import {Composition} from 'remotion';
import {FPS, H, TOTAL, W} from './brand';
import {Main} from './Main';

export const Root: React.FC = () => (
  <>
    <Composition id="Reel" component={Main} durationInFrames={Math.ceil(TOTAL * FPS)} fps={FPS} width={W} height={H} defaultProps={{showSafe: false}} />
    {/* same video with the platform safe area outlined, for layout checks */}
    <Composition id="ReelSafe" component={Main} durationInFrames={Math.ceil(TOTAL * FPS)} fps={FPS} width={W} height={H} defaultProps={{showSafe: true}} />
  </>
);
