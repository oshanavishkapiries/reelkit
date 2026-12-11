// "desk" background (styles/<id>/theme.json "bg": {"kind": "desk"}): warm vintage surfaces seen from
// above under one lamp. Five surfaces, all generated here (SVG noise, gradients), nothing copied from a
// reference: wood (dark desk planks), paper (aged parchment with stains), wall (old plaster blocks),
// felt (dark green desk cloth), blueprint (navy drafting table with a faint engineering grid). The engine draws bg.surface behind every scene and DeskLight (spotlight
// vignette, warm tint, film grain) over every scene; scenes switch the surface with <Surface kind=.../>
// from '@rk/desk'.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FPS, H, SCENE_STARTS, STYLE, W} from './theme';

export type SurfaceKind = 'wood' | 'paper' | 'wall' | 'felt' | 'blueprint';
// bg.wood = base colour of the wood planks (default dark walnut #4f331d; lighter = warmer oak);
// bg.planks = false draws one smooth tabletop (grain only, no plank seams)
const BG = (STYLE.bg ?? {}) as {kind?: string; surface?: SurfaceKind; light?: number; grain?: number; drift?: number; warm?: string; wood?: string; planks?: boolean};

// small deterministic random
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const Noise: React.FC<{id: string; freq: string; oct?: number; seed?: number; matrix: string; opacity: number; blend?: string}> = ({
  id, freq, oct = 3, seed = 1, matrix, opacity, blend = 'multiply',
}) => (
  <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity, mixBlendMode: blend as any}}>
    <filter id={id} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={oct} seed={seed} stitchTiles="stitch" />
      <feColorMatrix type="matrix" values={matrix} />
    </filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
);
// noise -> dark brown ink whose alpha follows the noise
const BROWN = (r: number, g: number, b: number, k = 1.6, off = -0.55) => `0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${k} 0 0 0 ${off}`;

const Wood: React.FC<{seed: number}> = ({seed}) => {
  const u = Math.min(W, H) / 1080;
  const ph = 190 * u; // plank height
  const n = Math.ceil(H / ph) + 1;
  return (
    <AbsoluteFill style={{background: BG.wood ?? '#4f331d'}}>
      {/* planks: each its own tint, a dark seam under it, a faint lit edge on top; butt joints offset */}
      {BG.planks !== false && Array.from({length: n}, (_, i) => {
        const r = rnd(i + seed * 13);
        const joint = (0.15 + rnd(i * 3 + seed) * 0.7) * W;
        return (
          <div key={i} style={{position: 'absolute', left: 0, right: 0, top: i * ph - ph * 0.3, height: ph,
            background: `linear-gradient(180deg, rgba(255,205,150,${0.04 + r * 0.12}), rgba(30,15,5,${0.05 + (1 - r) * 0.22}))`,
            borderBottom: `${5 * u}px solid rgba(18,8,2,0.85)`, boxShadow: `inset 0 ${2 * u}px 0 rgba(255,215,160,0.16)`}}>
            <div style={{position: 'absolute', left: joint, top: 0, bottom: 0, width: 4 * u, background: 'rgba(18,8,2,0.75)'}} />
          </div>
        );
      })}
      {/* fine grain lines along the planks, broader figure, pores */}
      <Noise id={`wd-a${seed}`} freq="0.004 0.32" oct={3} seed={seed} matrix={BROWN(0.1, 0.05, 0.02, 2.6, -1.0)} opacity={0.75} />
      <Noise id={`wd-b${seed}`} freq="0.0018 0.045" oct={3} seed={seed + 4} matrix={BROWN(0.12, 0.06, 0.02, 2.2, -0.85)} opacity={0.6} />
      <Noise id={`wd-p${seed}`} freq="0.05 0.9" oct={1} seed={seed + 6} matrix={BROWN(0.08, 0.04, 0.01, 3, -1.9)} opacity={0.6} />
      {/* worn lighter patches */}
      <Noise id={`wd-c${seed}`} freq="0.003 0.006" oct={2} seed={seed + 9} matrix={BROWN(0.85, 0.66, 0.42, 2.4, -1.2)} opacity={0.3} blend="screen" />
      {[0, 1, 2].map((k) => {
        const x = rnd(seed * 7 + k) * W, y = rnd(seed * 3 + k + 9) * H;
        return <div key={k} style={{position: 'absolute', left: x, top: y, width: 70 * u, height: 26 * u, borderRadius: '50%',
          background: 'radial-gradient(ellipse, rgba(25,12,4,0.7), rgba(25,12,4,0.25) 45%, transparent 70%)'}} />;
      })}
    </AbsoluteFill>
  );
};

const Paper: React.FC<{seed: number}> = ({seed}) => {
  const u = Math.min(W, H) / 1080;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 70% at 50% 45%, #efdcb3, #dcc08c 70%, #c4a06a)'}}>
      {/* big soft stains and foxing, then paper fibre */}
      <Noise id={`pp-a${seed}`} freq="0.006" oct={4} seed={seed} matrix={BROWN(0.55, 0.36, 0.16, 2.4, -1.05)} opacity={0.45} />
      <Noise id={`pp-b${seed}`} freq="0.045" oct={3} seed={seed + 2} matrix={BROWN(0.45, 0.28, 0.12, 3, -1.75)} opacity={0.4} />
      <Noise id={`pp-c${seed}`} freq="0.7" oct={2} seed={seed + 5} matrix={BROWN(0.35, 0.24, 0.12, 1.4, -0.55)} opacity={0.22} />
      {/* coffee ring */}
      <div style={{position: 'absolute', left: W * (0.62 + rnd(seed) * 0.2), top: H * (0.68 + rnd(seed + 1) * 0.12), width: 420 * u, height: 420 * u,
        borderRadius: '50%', border: `${7 * u}px solid rgba(120,78,36,0.16)`, filter: `blur(${1.5 * u}px)`}} />
      {/* burnt, darker edges */}
      <AbsoluteFill style={{boxShadow: `inset 0 0 ${220 * u}px rgba(96,56,20,0.55)`}} />
    </AbsoluteFill>
  );
};

const Wall: React.FC<{seed: number}> = ({seed}) => {
  const u = Math.min(W, H) / 1080;
  const bw = 300 * u, bh = 150 * u;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #cdb58c, #c2a878 60%, #ad925f)'}}>
      {/* faint stone blocks under the plaster */}
      <AbsoluteFill style={{opacity: 0.16,
        backgroundImage: `linear-gradient(rgba(70,48,22,1) ${2 * u}px, transparent ${2 * u}px), linear-gradient(90deg, rgba(70,48,22,1) ${2 * u}px, transparent ${2 * u}px)`,
        backgroundSize: `${bw}px ${bh}px`, filter: `blur(${2.5 * u}px)`}} />
      <Noise id={`wl-a${seed}`} freq="0.004" oct={4} seed={seed} matrix={BROWN(0.42, 0.3, 0.14, 2.2, -0.95)} opacity={0.5} />
      <Noise id={`wl-b${seed}`} freq="0.35" oct={2} seed={seed + 3} matrix={BROWN(0.3, 0.22, 0.12, 1.5, -0.55)} opacity={0.3} />
    </AbsoluteFill>
  );
};

const Felt: React.FC<{seed: number}> = ({seed}) => (
  <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 65% at 50% 45%, #3e4a37, #29321f 75%)'}}>
    <Noise id={`fl-a${seed}`} freq="0.9" oct={2} seed={seed} matrix={BROWN(0.05, 0.07, 0.04, 1.6, -0.5)} opacity={0.6} />
    <Noise id={`fl-b${seed}`} freq="0.005" oct={3} seed={seed + 1} matrix={BROWN(0.08, 0.1, 0.06, 2, -0.9)} opacity={0.5} />
  </AbsoluteFill>
);

// Navy drafting table: deep blue paper with a fine and a major engineering grid in pale cyan, soft
// mottling and darker edges. Cool and technical (engineering, space, aviation stories).
const Blueprint: React.FC<{seed: number}> = ({seed}) => {
  const u = Math.min(W, H) / 1080;
  const minor = 36 * u, major = minor * 5;
  const line = (a: number, w: number) => `rgba(170,215,240,${a}) ${w}px, transparent ${w}px`;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 70% at 50% 45%, #1f4468, #163452 65%, #0e2238)'}}>
      <AbsoluteFill style={{backgroundImage: `linear-gradient(${line(0.07, 1.2 * u)}), linear-gradient(90deg, ${line(0.07, 1.2 * u)})`, backgroundSize: `${minor}px ${minor}px`}} />
      <AbsoluteFill style={{backgroundImage: `linear-gradient(${line(0.16, 2 * u)}), linear-gradient(90deg, ${line(0.16, 2 * u)})`, backgroundSize: `${major}px ${major}px`,
        backgroundPosition: `${rnd(seed) * major}px ${rnd(seed + 3) * major}px`}} />
      {/* paper mottling and fibre */}
      <Noise id={`bp-a${seed}`} freq="0.005" oct={3} seed={seed} matrix={BROWN(0.03, 0.08, 0.16, 2.2, -0.95)} opacity={0.45} />
      <Noise id={`bp-b${seed}`} freq="0.6" oct={2} seed={seed + 2} matrix={BROWN(0.02, 0.06, 0.12, 1.4, -0.5)} opacity={0.25} />
      <AbsoluteFill style={{boxShadow: `inset 0 0 ${240 * u}px rgba(4,12,24,0.6)`}} />
    </AbsoluteFill>
  );
};

// One surface, full frame. `push` = extra scale (slow camera push-in).
export const DeskSurface: React.FC<{kind?: SurfaceKind; seed?: number; push?: number}> = ({kind = 'wood', seed = 1, push = 1}) => {
  const S = kind === 'paper' ? Paper : kind === 'wall' ? Wall : kind === 'felt' ? Felt : kind === 'blueprint' ? Blueprint : Wood;
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${push})`}}>
        <S seed={seed} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Engine background: the style's default surface, pushing in slowly within each scene.
export const DeskBg: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  let i = 0;
  while (i + 1 < SCENE_STARTS.length && t >= SCENE_STARTS[i + 1]) i++;
  const since = t - SCENE_STARTS[i];
  return <DeskSurface kind={BG.surface ?? 'wood'} seed={(i % 5) + 1} push={1.02 + 0.006 * (BG.drift ?? 1) * since} />;
};

// Engine overlay above the scenes: one lamp from above (bright oval, dark corners), a warm tint and
// moving film grain. bg.light = vignette strength 0..1, bg.grain = grain opacity.
export const DeskLight: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const L = BG.light ?? 0.75;
  const g = BG.grain ?? 0.12;
  const seed = Math.floor(t * 12) % 8;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 78% 52% at 50% 44%, transparent 45%, rgba(22,11,3,${0.55 * L}) 82%, rgba(12,6,2,${0.9 * L}) 100%)`}} />
      <AbsoluteFill style={{background: BG.warm ?? 'rgba(255,170,80,0.07)', mixBlendMode: 'soft-light'}} />
      {g > 0 && (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: g, mixBlendMode: 'overlay'}}>
          <filter id="desk-grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
          <rect width="100%" height="100%" filter="url(#desk-grain)" />
        </svg>
      )}
    </AbsoluteFill>
  );
};
