import React from 'react';
import {AbsoluteFill, Audio, Img, staticFile} from 'remotion';
import {FONT, H, HAS_AUDIO, HAS_LOGO, LOGO_AT, SA, SCENE_STARTS, STYLE, TOTAL, W} from './theme';
import {At, Bg, ease, pop, useT, win} from './lib';
import {KeyWords} from './KeyWords';
import {SCENES} from '@gen/scenes';

// dashed outline of the platform safe area (ReelSafe composition only)
const SafeGuide: React.FC = () => (
  <div style={{position: 'absolute', left: SA.x, top: SA.y, width: SA.w, height: SA.h, outline: '3px dashed #22c55e'}} />
);

// the video ends on just the centered logo (only when the project has one)
const Outro: React.FC = () => {
  const t = useT();
  const o = ease(t, LOGO_AT, 0.6);
  if (!HAS_LOGO || o <= 0) return null;
  return (
    <At x={W / 2} y={H / 2} o={o} s={0.9 + 0.1 * pop(t, LOGO_AT)}>
      <Img src={staticFile('logo.svg')} style={{width: STYLE.logo_width ?? Math.min(W, H) * 0.6}} />
    </At>
  );
};

// The engine draws the background, voice-over, scene windows, key phrases and outro.
// Scenes only draw their own content.
export const Main: React.FC<{showSafe?: boolean}> = ({showSafe}) => {
  const t = useT();
  const end = HAS_LOGO ? LOGO_AT : TOTAL + 1;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Bg />
      {HAS_AUDIO && <Audio src={staticFile('vo.wav')} />}
      {SCENES.map((S, i) => {
        const a = SCENE_STARTS[i];
        const b = Math.min(i + 1 < SCENE_STARTS.length ? SCENE_STARTS[i + 1] : TOTAL + 1, end);
        if (t < a - 0.05 || t > b + 0.05) return null;
        return (
          <AbsoluteFill key={i} style={{opacity: win(t, a, b, 0.3)}}>
            <S />
          </AbsoluteFill>
        );
      })}
      <KeyWords />
      <Outro />
      {showSafe && <SafeGuide />}
    </AbsoluteFill>
  );
};
