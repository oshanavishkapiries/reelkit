import React from 'react';
import {AbsoluteFill, Audio, Img, staticFile} from 'remotion';
import {FONT, H, HAS_AUDIO, HAS_LOGO, LOGO_AT, SA, SCENE_STARTS, SOUND, STYLE, TOTAL, W} from './theme';
import {At, Bg, Sfx, ease, pop, useT, win} from './lib';
import {WORDS} from '@gen/words';
import {KEYS} from '@gen/keys';
import {ArcWipe, SoftWipe} from './motion';
import {LineSweep} from './archive';
import {CubeWipe} from './voxel';
import {KeyWords} from './KeyWords';
import {DeskLight} from './desk-bg';
import {PaperCard} from './desk';
import {SCENES} from '@gen/scenes';

// dashed outline of the platform safe area (ReelSafe composition only)
const SafeGuide: React.FC = () => (
  <div style={{position: 'absolute', left: SA.x, top: SA.y, width: SA.w, height: SA.h, outline: '3px dashed #22c55e'}} />
);

// the video ends on just the centered logo (only when the project has one). theme "logo_card": "paper"
// puts it on a torn parchment card, so a dark logo stays readable on a dark background.
const Outro: React.FC = () => {
  const t = useT();
  const [, loaded] = React.useState(0); // re-render once the logo has loaded so the card measures its real size
  const o = ease(t, LOGO_AT, 0.6);
  if (!HAS_LOGO || o <= 0) return null;
  return (
    <At x={W / 2} y={H / 2} o={o} s={0.9 + 0.1 * pop(t, LOGO_AT)}>
      {STYLE.logo_card === 'paper' ? (
        <PaperCard tone="cream" burnt={false} pad={70} rotate={-1.5} seed={4}>
          <Img src={staticFile('logo.svg')} onLoad={() => loaded((k) => k + 1)} style={{display: 'block', width: STYLE.logo_width ?? Math.min(W, H) * 0.6}} />
        </PaperCard>
      ) : (
        <Img src={staticFile('logo.svg')} style={{width: STYLE.logo_width ?? Math.min(W, H) * 0.6}} />
      )}
    </At>
  );
};

// Background music: loops, fades in and out, and dips while the voice-over is speaking.
const Music: React.FC = () => {
  const t = useT();
  const m = SOUND.music;
  if (!m) return null;
  const speaking = HAS_AUDIO && WORDS.some(([a, b]) => t >= a - 0.15 && t <= b + 0.25);
  const duck = speaking ? m.duck : 1;
  const edge = Math.min(ease(t, 0, 1.2), 1 - ease(t, TOTAL - 1.5, 1.5));
  return <Audio src={staticFile(m.file)} loop volume={m.volume * duck * edge} />;
};

// Automatic effects: a sound at each scene change (starting scene_lead s before the cut, so a rising
// sound like "swell" ends on it), a pop on each key phrase.
const AutoSfx: React.FC = () => {
  const e = SOUND.sfx;
  if (!e) return null;
  return (
    <>
      {e.scene && SCENE_STARTS.slice(1).map((a, i) => <Sfx key={`s${i}`} name={e.scene} at={Math.max(0, a - (e.scene_lead ?? 0.12))} volume={0.8} />)}
      {e.key && KEYS.map(([a], i) => <Sfx key={`k${i}`} name={e.key} at={a} volume={0.6} />)}
    </>
  );
};

// The engine draws the background, voice-over, scene windows, key phrases and outro.
// Scenes only draw their own content.
export const Main: React.FC<{showSafe?: boolean}> = ({showSafe}) => {
  const t = useT();
  const end = HAS_LOGO ? LOGO_AT : TOTAL + 1;
  const blurCut = STYLE.transition?.kind === 'blur'; // archive look: scenes blur out and in, a thin line sweeps the cut
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Bg />
      {STYLE.transition?.kind === 'arc' && SCENE_STARTS.slice(1).map((a, i) => <ArcWipe key={i} at={a - 0.35} />)}
      {HAS_AUDIO && <Audio src={staticFile('vo.wav')} />}
      <Music />
      <AutoSfx />
      {SCENES.map((S, i) => {
        const a = SCENE_STARTS[i];
        const b = Math.min(i + 1 < SCENE_STARTS.length ? SCENE_STARTS[i + 1] : TOTAL + 1, end);
        if (t < a - 0.05 || t > b + 0.05) return null;
        const bl = blurCut ? Math.max(ease(t, b - 0.42, 0.42), i > 0 ? 1 - ease(t, a - 0.05, 0.35) : 0) : 0;
        return (
          <AbsoluteFill key={i} style={{opacity: i === 0 && STYLE.transition?.fade_in === false ? 1 - ease(t, b - 0.3, 0.3) : win(t, a, b, 0.3), filter: bl > 0.01 ? `blur(${bl * 26 * Math.min(W, H) / 1080}px)` : undefined}}>
            <S />
          </AbsoluteFill>
        );
      })}
      {STYLE.bg?.kind === 'desk' && <DeskLight />}
      {blurCut && STYLE.transition?.line !== false && SCENE_STARTS.slice(1).map((a, i) => <LineSweep key={`l${i}`} at={a - 0.4} />)}
      {STYLE.transition?.kind === 'voxel' && SCENE_STARTS.slice(1).map((a, i) => <CubeWipe key={`v${i}`} at={a - (STYLE.transition?.d ?? 0.9) / 2} d={STYLE.transition?.d ?? 0.9} reverse={i % 2 === 1} />)}
      {STYLE.transition?.kind === 'wipe' && SCENE_STARTS.slice(1).map((a, i) => <SoftWipe key={i} at={a - 0.55} dur={1.1} />)}
      <KeyWords />
      <Outro />
      {showSafe && <SafeGuide />}
    </AbsoluteFill>
  );
};
