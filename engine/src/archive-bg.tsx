// "archive" background (styles/<id>/theme.json "bg": {"kind": "archive"}): an old typed letter on grey
// paper, faded handwriting, film grain, darker top and bottom. Everything is generated here (original
// text, Google Fonts), nothing is copied from a reference. Each scene sees a different part of the
// letter, and the page drifts slowly, like a camera moving over a desk of documents.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {loadFont as loadType} from '@remotion/google-fonts/SpecialElite';
import {loadFont as loadHand} from '@remotion/google-fonts/MrsSaintDelafield';
import {loadFont as loadNote} from '@remotion/google-fonts/LaBelleAurore';
import {FPS, H, SCENE_STARTS, STYLE, W} from './theme';

const BG = (STYLE.bg ?? {}) as {
  kind?: string; top?: string; mid?: string; bottom?: string; ink?: string; text?: number; hand?: number; grain?: number; drift?: number;
};
const ON = BG.kind === 'archive';
// fonts load only when the style uses this background
const TYPE = ON ? loadType('normal', {weights: ['400'], subsets: ['latin']}).fontFamily : 'monospace';
const HAND = ON ? loadHand('normal', {weights: ['400'], subsets: ['latin']}).fontFamily : 'cursive';
const NOTE = ON ? loadNote('normal', {weights: ['400'], subsets: ['latin']}).fontFamily : 'cursive';

// original placeholder correspondence, never readable for long; it is texture, not content
const LETTER = [
  '                                          March 14th, 1911.',
  '',
  'Dear Sir:',
  '',
  '     Referring to your letter of the ninth instant, we beg to',
  'advise that the samples have been received in good order and',
  'that the tests will be completed before the end of the month.',
  '',
  '     The results of the first trials were not as we had hoped,',
  'but the work is going forward and the men are confident that',
  'a better arrangement of the parts can be found.  We shall send',
  'a full report together with the drawings as soon as possible.',
  '',
  '     In the meantime we should be glad to know whether the',
  'second shipment may be held over until the spring, as the',
  'present stock is more than sufficient for our purposes and',
  'the cost of storage at this season is considerable.',
  '',
  '     Thanking you for your patience in this matter, and with',
  'kind regards to all at the laboratory, we remain',
  '',
  '                                   Very truly yours,',
  '',
  '',
  '     It will take some days at present to set the new machine',
  'in order.  At ten dollars a day the cost of the delay is more',
  'than we can carry, so we must standardize once and for all and',
  'ship each part as a unit.',
];

// [x, y, scale] of the page for each scene, in fractions of the frame: every scene shows another part
const SHOTS: [number, number, number][] = [
  [-0.06, -0.02, 1.0], [-0.22, -0.28, 1.12], [-0.02, -0.46, 1.05], [-0.3, -0.1, 1.2], [-0.12, -0.36, 0.96], [-0.26, -0.5, 1.1],
];

const Grain: React.FC<{opacity: number; seed: number}> = ({opacity, seed}) => (
  <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity, mixBlendMode: 'multiply'}}>
    <filter id="arch-grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
    <rect width="100%" height="100%" filter="url(#arch-grain)" />
  </svg>
);

export const ArchivePaper: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const u = Math.min(W, H) / 1080;
  const ink = BG.ink ?? '#2e2e2e';
  let i = 0;
  while (i + 1 < SCENE_STARTS.length && t >= SCENE_STARTS[i + 1] - 0.2) i++; // switches during the scene transition
  const [sx, sy, sc] = SHOTS[i % SHOTS.length];
  const since = t - (i ? SCENE_STARTS[i] - 0.2 : 0);
  const drift = (BG.drift ?? 1) * since;
  const pageW = W * 1.5;
  const fs = 34 * u;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: BG.mid ?? '#d6d6d6'}}>
      {/* the page: typed letter + handwriting, moved per scene and drifting slowly */}
      <div style={{position: 'absolute', left: W * sx - drift * 3 * u, top: H * sy - drift * 6 * u, width: pageW, height: H * 1.9,
        transform: `scale(${sc + drift * 0.002})`, transformOrigin: '30% 30%'}}>
        <div style={{position: 'absolute', left: 180 * u, top: 40 * u, font: `400 ${150 * u}px ${HAND}`, color: ink, opacity: (BG.hand ?? 0.14) * 0.9,
          transform: 'rotate(-4deg)', whiteSpace: 'nowrap'}}>Private desk</div>
        <pre style={{position: 'absolute', left: 60 * u, top: 300 * u, margin: 0, font: `400 ${fs}px/${fs * 1.55}px ${TYPE}`, color: ink,
          opacity: BG.text ?? 0.2, filter: `blur(${1.1 * u}px)`, whiteSpace: 'pre'}}>
          {[...LETTER, '', ...LETTER].join('\n')}
        </pre>
        {/* margin notes in another hand, darker, partly off the page edge */}
        <div style={{position: 'absolute', left: pageW * 0.62, top: 900 * u, font: `400 ${84 * u}px/${110 * u}px ${NOTE}`, color: '#1c1c1c',
          opacity: (BG.hand ?? 0.14) * 3.4, transform: 'rotate(-14deg)', whiteSpace: 'pre'}}>
          {'How can we\n  carry on the\n    theory?  It\n  is our first\n        lead'}
        </div>
        <div style={{position: 'absolute', left: pageW * 0.08, top: 2150 * u, font: `400 ${120 * u}px ${HAND}`, color: ink, opacity: (BG.hand ?? 0.14) * 2,
          transform: 'rotate(-6deg)', whiteSpace: 'nowrap'}}>with best regards</div>
      </div>
      {/* lighter band through the middle, darker top and bottom */}
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${BG.top ?? '#9c9c9c'} 0%, transparent 26%, transparent 70%, ${BG.bottom ?? '#8f8f8f'} 100%)`, opacity: 0.85}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 75% 55% at 50% 48%, rgba(255,255,255,0.28), transparent 70%)'}} />
      {(BG.grain ?? 0.22) > 0 && <Grain opacity={BG.grain ?? 0.22} seed={Math.floor(t * 12) % 8} />}
    </AbsoluteFill>
  );
};
