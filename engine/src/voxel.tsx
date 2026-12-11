// Voxel kit: the pieces of the beetlecode style (engineered brand films): matte isometric voxel cubes
// that snap onto a grid, 5x7 dot-matrix lettering that boots up dot by dot, clip-wipe reveals,
// tracked index labels (//001), count-up stats, stacked headlines, full-frame ink backdrops and a
// slow camera drift. Import in scenes from '@rk/voxel'. Colours come from C.* (and the optional
// theme group STYLE.voxel); sizes are px at a 1080 px short side, multiplied by U.
import React from 'react';
import {C, DISPLAY, FONT, H, STYLE, W} from './theme';
import {clamp01, ease, lerp, useT} from './lib';
import {WORDS} from '@gen/words';

export const U = Math.min(W, H) / 1080;
const HW = STYLE.title?.weight ?? 600; // headline / number weight (theme title.weight)
const V = (STYLE.voxel ?? {}) as {soft?: string; shadow?: string; tracking?: string};

// ---------------------------------------------------------------- small helpers

// deterministic random numbers (same on every frame and every render)
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const hex = (c: string) => {
  const m = c.replace('#', '');
  const n = parseInt(m.length === 3 ? m.split('').map((x) => x + x).join('') : m.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// mix colour a toward b by p (0..1); both #rrggbb
export const mixColor = (a: string, b: string, p: number) => {
  const x = hex(a);
  const y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * p)).join(',')})`;
};

// leaving: fade over d seconds. 1 before `out`, 0 after.
const gone = (t: number, out?: number, d = 0.35) => (out === undefined ? 1 : 1 - ease(t, out, d));

// ---------------------------------------------------------------- cubes

export type Tone = 'accent' | 'ink' | 'graphite' | 'light' | 'white';
// base colour of each tone, from the style's semantic colours
const toneBase = (tone: Tone) =>
  ({accent: C.accent, ink: C.text, graphite: C.sub, light: C.dim, white: C.surface})[tone] ?? C.dim;
// three face colours: soft studio light from the top-left (top brightest, right face darkest)
export const cubeFaces = (tone: Tone) => {
  const b = toneBase(tone);
  const lift = tone === 'ink' ? 0.16 : tone === 'accent' ? 0.14 : 0.45;
  return {top: mixColor(b, '#ffffff', lift), left: b, right: mixColor(b, '#000000', tone === 'ink' ? 0.35 : 0.16)};
};

// One matte isometric voxel cube, drawn as SVG. w = screen width of the cube in px (already scaled).
// Its anchor (0,0) is the top corner of the top face; the cube is w wide and ~1.08 w tall.
// shadow = soft contact shadow under it (only for cubes standing on the floor).
export const CubeSvg: React.FC<{w: number; tone?: Tone; shadow?: boolean; color?: string}> = ({w, tone = 'light', shadow = false, color}) => {
  const f = color ? {top: mixColor(color, '#ffffff', 0.16), left: color, right: mixColor(color, '#000000', 0.18)} : cubeFaces(tone);
  const q = w / 4;
  const e = w * 0.58; // vertical edge
  const r = Math.max(1, w * 0.035); // rounded edges: same-colour stroke with round joins
  const top = `${w / 2},0 ${w},${q} ${w / 2},${2 * q} 0,${q}`;
  const left = `0,${q} ${w / 2},${2 * q} ${w / 2},${2 * q + e} 0,${q + e}`;
  const right = `${w},${q} ${w / 2},${2 * q} ${w / 2},${2 * q + e} ${w},${q + e}`;
  const pad = w * 0.3;
  return (
    <svg width={w + 2 * pad} height={2 * q + e + 2 * pad} viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${2 * q + e + 2 * pad}`}
      style={{position: 'absolute', left: -pad, top: -pad, overflow: 'visible'}}>
      {shadow && <ellipse cx={w * 0.56} cy={q + e + q * 0.95} rx={w * 0.62} ry={q * 0.9} fill={V.shadow ?? 'rgba(9,10,15,0.13)'} style={{filter: `blur(${w * 0.08}px)`}} />}
      <polygon points={left} fill={f.left} stroke={f.left} strokeWidth={r} strokeLinejoin="round" />
      <polygon points={right} fill={f.right} stroke={f.right} strokeWidth={r} strokeLinejoin="round" />
      <polygon points={top} fill={f.top} stroke={f.top} strokeWidth={r} strokeLinejoin="round" />
    </svg>
  );
};

// A single cube that arrives at `at`: enter="scale" grows it from 0 (the hero cube), "drop" lowers it
// onto its spot, "snap" scales from 0.6 with a tiny 2 % overshoot. size = width at 1080 (px).
// out = when it fades away. Centre it with <At>.
export const Cube: React.FC<{at: number; out?: number; size?: number; tone?: Tone; enter?: 'scale' | 'drop' | 'snap'; d?: number; shadow?: boolean}> = ({
  at, out, size = 120, tone = 'accent', enter = 'scale', d = 0.6, shadow = true,
}) => {
  const t = useT();
  const p = ease(t, at, d);
  const o = gone(t, out);
  if (t < at || o <= 0) return null;
  const w = size * U;
  const s = enter === 'scale' ? p : enter === 'snap' ? 0.6 + 0.42 * p - 0.02 * ease(t, at + d * 0.5, d * 0.5) : 1;
  const dy = enter === 'drop' ? -(1 - p) * w * 1.2 : 0;
  const hgt = w / 2 + w * 0.58;
  return (
    <div style={{position: 'relative', width: w, height: hgt, opacity: o * (enter === 'drop' ? clamp01(p * 3) : 1), transform: `translateY(${dy}px) scale(${s})`}}>
      <CubeSvg w={w} tone={tone} shadow={shadow} />
    </div>
  );
};

// A cell of a voxel grid: [col, row, level?, tone?]. Level 0 stands on the floor.
export type Cell = [number, number, number?, Tone?];

// screen offset of a cell's anchor on an isometric grid of cubes w px wide
export const isoXY = (i: number, j: number, k: number, w: number) => ({x: ((i - j) * w) / 2, y: ((i + j) * w) / 4 - k * w * 0.58});

// Cubes on an isometric grid that snap in one by one. cells = [[i, j, k?, tone?], ...]; size = cube
// width at 1080; at = first cube; stagger = seconds between cubes (0.1 = 3 frames); order = 'given' |
// 'center' (rings out from the middle) | 'random'; drop = how far each falls (in cube widths, 0 = snap
// in place). hold = the first cube (the centre with order 'center') stands alone for `hold` s before the
// rest follow (the hero-cube opening). first = index of the cell that arrives first (the hero cube).
// gap = space between cubes (share of a cube, 0.1 shows each block). The grid is centred on its own
// bounding box, so place it with <At>.
// Living motion (keeps the picture moving after it has built):
//   wave = {at, amp, speed, len}: a ripple of heights travelling across the grid (amp in cube heights,
//          speed in waves per second, len = cells per wavelength; dir 'diag' | 'radial').
//   toneAt(i, j, k, t) = a tone that overrides the cell's tone at time t (a red signal sweeping across).
//   lift(i, j, k, t) = extra height in cube heights (bars growing, a stack rising).
// Leaving: out = when; exit = 'fade' | 'rise' (cubes float up and away, staggered) | 'fall' | 'scatter'
// (fly outward from the centre); exitD = how long the staggered exit takes.
export const VoxelGrid: React.FC<{
  cells: Cell[]; at: number; out?: number; size?: number; stagger?: number; order?: 'given' | 'center' | 'random';
  drop?: number; d?: number; seed?: number; tone?: Tone; shadow?: boolean; hold?: number; gap?: number; first?: number;
  wave?: {at: number; amp?: number; speed?: number; len?: number; dir?: 'diag' | 'radial'};
  toneAt?: (i: number, j: number, k: number, t: number) => Tone | undefined;
  lift?: (i: number, j: number, k: number, t: number) => number;
  exit?: 'fade' | 'rise' | 'fall' | 'scatter'; exitD?: number;
}> = ({cells, at, out, size = 80, stagger = 0.1, order = 'center', drop = 0.6, d = 0.4, seed = 3, tone = 'light', shadow = true, hold = 0, gap = 0.1, first = -1,
  wave, toneAt, lift, exit = 'fade', exitD = 0.5}) => {
  const t = useT();
  const o = exit === 'fade' ? gone(t, out) : out !== undefined && t > out + exitD + 0.6 ? 0 : 1;
  if (t < at || o <= 0) return null;
  const w = size * U;
  const e = w * 0.58;
  const pts = cells.map(([i, j, k = 0, tn], n) => ({i, j, k, tone: tn ?? tone, n, ...isoXY(i, j, k, w)}));
  // arrival order
  const ci = pts.reduce((s, p) => s + p.i, 0) / Math.max(pts.length, 1);
  const cj = pts.reduce((s, p) => s + p.j, 0) / Math.max(pts.length, 1);
  const r = rng(seed);
  const rand = pts.map(() => r());
  const rank = pts.map((p) => (p.n === first ? -1 : order === 'given' ? p.n : order === 'random' ? rand[p.n] : Math.hypot(p.i - ci, p.j - cj) + p.k * 0.5 + rand[p.n] * 0.01));
  const sorted = [...rank].sort((a, b) => a - b);
  const delay = rank.map((v) => {
    const n = sorted.indexOf(v);
    return hold > 0 ? (n === 0 ? 0 : hold + (n - 1) * stagger) : n * stagger;
  });
  // bounding box (of the built grid, without motion)
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs) + w;
  const minY = Math.min(...ys), maxY = Math.max(...ys) + w / 2 + e;
  // draw back to front
  const draw = pts.map((p, n) => ({...p, dl: delay[n], rr: rand[n]})).sort((a, b) => a.i + a.j - (b.i + b.j) || a.k - b.k);
  const wOn = wave ? ease(t, wave.at, 0.8) : 0;
  return (
    <div style={{position: 'relative', width: maxX - minX, height: maxY - minY, opacity: o}}>
      {draw.map((p) => {
        const q = ease(t, at + p.dl, d);
        if (q <= 0) return null;
        let dy = -(1 - q) * drop * w;
        let dx = 0;
        let op = clamp01(q * 2.5);
        if (wave && wOn > 0) {
          const ph = wave.dir === 'radial' ? Math.hypot(p.i - ci, p.j - cj) : p.i + p.j;
          const v = 0.5 + 0.5 * Math.sin(2 * Math.PI * ((wave.speed ?? 0.5) * (t - wave.at) - ph / (wave.len ?? 6)));
          dy -= wOn * (wave.amp ?? 0.6) * e * v;
        }
        if (lift) dy -= lift(p.i, p.j, p.k, t) * e;
        if (out !== undefined && exit !== 'fade') {
          const x = ease(t, out + p.rr * exitD, 0.5);
          if (x >= 1) return null;
          if (exit === 'rise') dy -= x * w * 3;
          if (exit === 'fall') dy += x * w * 3;
          if (exit === 'scatter') {
            const ang = Math.atan2(p.y - (minY + maxY) / 2 + w * 0.3, p.x - (minX + maxX) / 2 + 0.01);
            dx += Math.cos(ang) * x * w * 6;
            dy += Math.sin(ang) * x * w * 6;
          }
          op *= 1 - x;
        }
        const tn = (toneAt && toneAt(p.i, p.j, p.k, t)) || p.tone;
        return (
          <div key={p.n} style={{position: 'absolute', left: p.x - minX + dx, top: p.y - minY + dy, opacity: op, transform: drop ? undefined : `scale(${0.6 + 0.4 * q})`}}>
            <div style={{position: 'absolute', left: (w * gap) / 2, top: (w * gap) / 2}}>
              <CubeSvg w={w * (1 - gap)} tone={tn} shadow={shadow && p.k === 0} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// grid helpers for VoxelGrid
export const platform = (n: number, m = n, k = 0, tone?: Tone): Cell[] => {
  const out: Cell[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) out.push([i, j, k, tone]);
  return out;
};

// ---------------------------------------------------------------- dot-matrix lettering

// 5x7 dot font (uppercase, digits, & - . + % / · and space)
const FONT5x7: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100', '&': '01100100101010001000101011001001101', '-': '00000000000000011111000000000000000',
  '.': '00000000000000000000000000110001100', '+': '00000001000010011111001000010000000', '%': '11000110010001000100010001001100011',
  '/': '00000000010001000100010001000000000', '·': '00000000000000001100011000000000000', ' ': '00000000000000000000000000000000000',
};

export type MatrixDot = {x: number; y: number; on: boolean; red: boolean; r: number; blank?: boolean}; // x, y = dot centre; r = 0..1 random; blank = in a space (no off dot)

// Dot positions of `text` in the 5x7 font, pitch px apart, top-left at (0,0). Columns between letters: 1.
// redRatio = share of "on" dots drawn in the accent colour (the site's random red dots).
// Exported so scenes can animate the dots themselves (e.g. converge them into a cube).
export const matrixDots = (text: string, pitch: number, redRatio = 0.06, seed = 11) => {
  const r = rng(seed);
  const dots: MatrixDot[] = [];
  [...text.toUpperCase()].forEach((ch, n) => {
    const g = FONT5x7[ch] ?? FONT5x7[' '];
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++) {
        const on = g[row * 5 + col] === '1';
        const rr = r();
        dots.push({x: (n * 6 + col) * pitch + pitch / 2, y: row * pitch + pitch / 2, on, red: on && rr < redRatio, r: r(), blank: ch === ' '});
      }
  });
  return {dots, w: (text.length * 6 - 1) * pitch, h: 7 * pitch};
};

// Big titles drawn as a grid of round dots (the BeetleCode site look): ink dots, a few random red
// dots (redRatio), faint "off" dots (off=false hides them). pitch = dot spacing at 1080 (px); the text
// is 7 pitches tall. Boots up at `at`: dots light in random order over `boot` s (0.4 = 12 frames);
// at `out` they switch off in random order. color = colour of the lit dots (C.accent for an active item;
// C.bg on an ink backdrop). Centre it with <At>.
export const DotMatrixText: React.FC<{
  text: string; at: number; out?: number; pitch?: number; color?: string; redRatio?: number; off?: boolean;
  offColor?: string; boot?: number; seed?: number; dot?: number;
}> = ({text, at, out, pitch = 14, color = C.text, redRatio = 0.06, off = true, offColor = C.dim, boot = 0.4, seed = 11, dot = 0.78}) => {
  const t = useT();
  if (t < at) return null;
  const p = pitch * U;
  const {dots, w, h} = matrixDots(text, p, redRatio, seed);
  const offP = ease(t, at, 0.25) * gone(t, out === undefined ? undefined : out + boot, 0.25);
  if (offP <= 0 && out !== undefined && t > out) return null;
  return (
    <svg width={w} height={h} style={{overflow: 'visible', display: 'block'}}>
      {dots.map((d, i) => {
        if (!d.on) return off && !d.blank ? <circle key={i} cx={d.x} cy={d.y} r={(p * dot) / 2} fill={offColor} opacity={offP * 0.9} /> : null;
        const lit = ease(t, at + d.r * boot, 0.06) * (out === undefined ? 1 : 1 - ease(t, out + d.r * boot, 0.06));
        return (
          <g key={i}>
            {off && <circle cx={d.x} cy={d.y} r={(p * dot) / 2} fill={offColor} opacity={offP * 0.9 * (1 - lit)} />}
            {lit > 0 && <circle cx={d.x} cy={d.y} r={(p * dot) / 2} fill={d.red ? C.accent : color} opacity={lit} />}
          </g>
        );
      })}
    </svg>
  );
};

// ---------------------------------------------------------------- reveals and type

// The site's reveal: a clip-path wipe from the bottom (inset(100% 0 0 0) -> inset(0)) with a slight
// scale 1.12 -> 1. Wrap any element. d = reveal seconds; out = fades and wipes up and away.
export const ClipReveal: React.FC<{at: number; out?: number; d?: number; scale?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  at, out, d = 0.7, scale = 1.12, children, style,
}) => {
  const t = useT();
  if (t < at) return null;
  const p = ease(t, at, d);
  const q = out === undefined ? 0 : ease(t, out, 0.45);
  if (q >= 1) return null;
  return (
    <div style={{clipPath: `inset(${(1 - p) * 100}% 0 ${q * 100}% 0)`, ...style}}>
      <div style={{transform: `scale(${lerp(scale, 1, p)})`, transformOrigin: '50% 100%'}}>{children}</div>
    </div>
  );
};

// Stacked headline lines in the display font (theme title.weight, tracking -0.02em), each wiping up from the
// bottom of its own line box, `stagger` seconds apart (0.27 = 8 frames). Or give each line its own `at`.
// lines = [{text, color?, at?}]; size = font px at 1080; align 'left' | 'center'.
export const Headline: React.FC<{
  lines: {text: string; color?: string; at?: number}[]; at: number; out?: number; size?: number; stagger?: number;
  color?: string; align?: 'left' | 'center'; weight?: number; lh?: number;
}> = ({lines, at, out, size = 120, stagger = 0.27, color = C.text, align = 'left', weight = HW, lh = 1.04}) => {
  const t = useT();
  const o = gone(t, out);
  if (t < at || o <= 0) return null;
  const fs = size * U;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center', opacity: o}}>
      {lines.map((l, i) => {
        const a = l.at ?? at + i * stagger;
        const p = ease(t, a, 0.7);
        return (
          <div key={i} style={{clipPath: `inset(${(1 - p) * 100}% 0 -20% 0)`, whiteSpace: 'nowrap'}}>
            <div style={{font: `${weight} ${fs}px ${DISPLAY}`, letterSpacing: '-0.02em', lineHeight: lh, color: l.color ?? color,
              transform: `translateY(${(1 - p) * 0.35 * fs}px)`}}>
              {l.text}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// The site's mono tag: Roboto 500, UPPERCASE, tracked 0.12em, tabular figures. index = the "//001"
// part (dim), text = the label; accent = draw the index in red. size >= 30 at 1080.
export const IndexTag: React.FC<{at: number; out?: number; index?: string; text?: string; size?: number; color?: string; accent?: boolean}> = ({
  at, out, index, text, size = 30, color = C.muted, accent = false,
}) => {
  const t = useT();
  const o = ease(t, at, 0.5) * gone(t, out);
  if (o <= 0) return null;
  const fs = size * U;
  return (
    <div style={{display: 'flex', gap: fs * 1.1, alignItems: 'baseline', opacity: o, font: `500 ${fs}px ${FONT}`, letterSpacing: V.tracking ?? '0.12em',
      textTransform: 'uppercase', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color,
      transform: `translateY(${(1 - ease(t, at, 0.6)) * fs * 0.5}px)`}}>
      {index && <span style={{color: accent ? C.accent : color}}>{index}</span>}
      {text && <span>{text}</span>}
    </div>
  );
};

// A number that counts up from 0 to `value` with tabular figures (Roboto 600, -0.02em); `pad` digits
// (00 -> 86); suffix (+, %) in the accent colour. d = count seconds. size = px at 1080.
export const CountUp: React.FC<{at: number; out?: number; value: number; suffix?: string; d?: number; size?: number; pad?: number; color?: string}> = ({
  at, out, value, suffix = '', d = 1.0, size = 96, pad = 2, color = C.text,
}) => {
  const t = useT();
  const o = ease(t, at, 0.3) * gone(t, out);
  if (t < at || o <= 0) return null;
  const n = Math.round(value * ease(t, at, d));
  const fs = size * U;
  return (
    <div style={{font: `${HW} ${fs}px ${DISPLAY}`, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', color, opacity: o, whiteSpace: 'nowrap', lineHeight: 1}}>
      {String(n).padStart(pad, '0')}
      {suffix && <span style={{color: C.accent}}>{suffix}</span>}
    </div>
  );
};

// A thin hairline (rule) that draws from its start; vertical or horizontal. len = px at 1080.
export const Hairline: React.FC<{at: number; out?: number; len: number; vertical?: boolean; color?: string; d?: number}> = ({
  at, out, len, vertical = false, color = C.line, d = 0.6,
}) => {
  const t = useT();
  const p = ease(t, at, d) * gone(t, out);
  if (p <= 0) return null;
  const L = len * U * p;
  return <div style={{width: vertical ? Math.max(1, 2 * U) : L, height: vertical ? L : Math.max(1, 2 * U), background: color}} />;
};

// ---------------------------------------------------------------- canvas pieces

// A full-frame colour panel over the background that fades in at `at` (d s) and out at `out`: the ink
// scenes of the style. Put it first in the scene. dots = keep a faint dot grid on it.
export const Backdrop: React.FC<{at: number; out?: number; color?: string; d?: number; dots?: string; grid?: number}> = ({
  at, out, color = C.text, d = 1.0, dots, grid = 24,
}) => {
  const t = useT();
  const o = ease(t, at, d) * gone(t, out, d);
  if (o <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, background: color, opacity: o,
      backgroundImage: dots ? `radial-gradient(${dots} ${1.6 * U}px, transparent ${1.8 * U}px)` : undefined, backgroundSize: `${grid * U}px ${grid * U}px`}} />
  );
};

// Slow, constant camera drift: scales from s0 to s1 (and pans dx, dy px) between a and b. Wrap a whole
// scene in it. No whip pans: keep s1 - s0 under ~0.08 per scene.
export const Drift: React.FC<{a: number; b: number; s0?: number; s1?: number; dx?: number; dy?: number; ox?: number; oy?: number; children: React.ReactNode}> = ({
  a, b, s0 = 1, s1 = 1.04, dx = 0, dy = 0, ox = W / 2, oy = H / 2, children,
}) => {
  const t = useT();
  const p = clamp01((t - a) / Math.max(b - a, 0.01));
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `translate(${dx * p * U}px, ${dy * p * U}px) scale(${lerp(s0, s1, p)})`, transformOrigin: `${ox}px ${oy}px`}}>
      {children}
    </div>
  );
};

// soft index number colour of inactive list items (theme "voxel.soft", default #94A3B8)
export const SOFT = V.soft ?? '#94A3B8';

// ---------------------------------------------------------------- kinetic motion

const normW = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
// Spoken start time of each word of `text`, matched in order from `at` (a cue()). Words the voice
// says differently get an estimate just after the previous word.
export const wordTimes = (words: string[], at: number): number[] => {
  let i = WORDS.findIndex(([s0]) => s0 >= at - 0.03);
  if (i < 0) i = WORDS.length;
  let last = at - 0.18;
  return words.map((w) => {
    const n = normW(w);
    let tt = last + 0.18;
    for (let k = i; k < Math.min(i + 6, WORDS.length); k++) {
      if (normW(WORDS[k][2]) === n) {
        tt = WORDS[k][0];
        i = k + 1;
        break;
      }
    }
    last = tt;
    return tt;
  });
};

// A line of text that builds word by word on the voice: each word wipes up out of its own clip box
// as it is spoken (sync = true) or `stagger` s apart from `at`. *word* = accent colour. size = px at
// 1080. out = words leave upward in the same order. Words that are not spoken (labels) use sync=false.
export const KineticLine: React.FC<{
  text: string; at: number; out?: number; size?: number; color?: string; weight?: number; sync?: boolean; stagger?: number;
  align?: 'left' | 'center'; tracking?: string; upper?: boolean; maxW?: number;
}> = ({text, at, out, size = 64, color = C.text, weight, sync = true, stagger = 0.08, align = 'left', tracking = '-0.02em', upper = false, maxW}) => {
  const t = useT();
  if (t < at - 0.05) return null;
  const words = text.split(/\s+/).filter(Boolean);
  const plain = words.map((w) => w.replace(/\*/g, ''));
  const times = sync ? wordTimes(plain, at) : plain.map((_, i) => at + i * stagger);
  const fs = size * U;
  return (
    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: align === 'left' ? 'flex-start' : 'center', columnGap: fs * 0.26, maxWidth: maxW ? maxW * U : undefined,
      font: `${weight ?? HW} ${fs}px ${DISPLAY}`, letterSpacing: tracking, lineHeight: 1.08, textTransform: upper ? 'uppercase' : undefined}}>
      {words.map((w, i) => {
        const p = ease(t, times[i], 0.5);
        const x = out === undefined ? 0 : ease(t, out + i * 0.04, 0.4);
        const acc = /^\*.*\*[.,!?]*$/.test(w);
        return (
          <span key={i} style={{display: 'inline-block', overflow: 'hidden', paddingBottom: fs * 0.12, marginBottom: -fs * 0.12}}>
            <span style={{display: 'inline-block', color: acc ? C.accent : color, transform: `translateY(${((1 - p) * 1.05 - x * 1.05) * 100}%)`, whiteSpace: 'nowrap'}}>
              {plain[i]}
            </span>
          </span>
        );
      })}
    </div>
  );
};

// A ticker: text that scrolls sideways forever (speed px/s at 1080; negative = to the right), as a
// dot-matrix strip (dots = true, pitch) or tracked Roboto labels. Repeats `text` to fill `width` px.
// Fades in at `at`, out at `out`.
export const Ticker: React.FC<{text: string; at: number; out?: number; width: number; speed?: number; dots?: boolean; pitch?: number; size?: number; color?: string; redRatio?: number}> = ({
  text, at, out, width, speed = 90, dots = true, pitch = 5, size = 30, color = C.text, redRatio = 0.04,
}) => {
  const t = useT();
  const o = ease(t, at, 0.4) * gone(t, out);
  if (o <= 0) return null;
  const unit = text + '   ';
  const unitW = dots ? unit.length * 6 * pitch * U : unit.length * size * 0.72 * U;
  const n = Math.ceil((width * U) / unitW) + 2;
  const shift = (((t - at) * speed * U) % unitW + unitW) % unitW;
  return (
    <div style={{width: width * U, overflow: 'hidden', opacity: o}}>
      <div style={{display: 'flex', transform: `translateX(${-shift}px)`, whiteSpace: 'nowrap'}}>
        {Array.from({length: n}, (_, i) =>
          dots ? (
            <div key={i} style={{flex: 'none', width: unitW}}>
              <DotMatrixText text={unit} at={-99} pitch={pitch} color={color} redRatio={redRatio} off={false} seed={i + 3} />
            </div>
          ) : (
            <div key={i} style={{flex: 'none', width: unitW, font: `500 ${size * U}px ${FONT}`, letterSpacing: '0.12em', textTransform: 'uppercase', color}}>{unit}</div>
          ),
        )}
      </div>
    </div>
  );
};

// An odometer number: digits roll up like a mechanical counter from 0 to `value` (tabular figures,
// theme title.weight), suffix (+, %) in the accent colour. d = roll seconds; pad = minimum digits.
export const RollNumber: React.FC<{at: number; out?: number; value: number; suffix?: string; d?: number; size?: number; pad?: number; color?: string}> = ({
  at, out, value, suffix = '', d = 1.2, size = 112, pad = 2, color = C.text,
}) => {
  const t = useT();
  const o = ease(t, at, 0.25) * gone(t, out);
  if (t < at || o <= 0) return null;
  const v = value * ease(t, at, d);
  const digits = Math.max(pad, String(value).length);
  const fs = size * U;
  const lh = fs * 1.0;
  return (
    <div style={{display: 'flex', alignItems: 'flex-start', font: `${HW} ${fs}px ${DISPLAY}`, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', color, opacity: o, lineHeight: `${lh}px`}}>
      {Array.from({length: digits}, (_, k) => {
        const place = Math.pow(10, digits - 1 - k);
        // odometer: a wheel only turns while the digit below it rolls from 9 to 0
        const pos = (Math.floor(v / place) % 10) + Math.max(0, (v % place) - (place - 1));
        return (
          <div key={k} style={{height: lh, overflow: 'hidden'}}>
            <div style={{transform: `translateY(${-pos * lh}px)`}}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, i) => <div key={i} style={{height: lh}}>{n}</div>)}
            </div>
          </div>
        );
      })}
      {suffix && <span style={{color: C.accent, transform: `translateY(${(1 - ease(t, at + d * 0.7, 0.4)) * lh}px)`, display: 'inline-block', opacity: ease(t, at + d * 0.7, 0.3)}}>{suffix}</span>}
    </div>
  );
};

// The style's scene transition (theme "transition": {"kind": "voxel"}): a wave of square blocks sweeps
// diagonally across the frame, covering it at `at + d/2` (the cut) and clearing again. Ink blocks with
// a few red ones. cell = block size px at 1080.
export const CubeWipe: React.FC<{at: number; d?: number; cell?: number; color?: string; reverse?: boolean}> = ({at, d = 0.9, cell = 120, color = C.text, reverse = false}) => {
  const t = useT();
  if (t < at || t > at + d + 0.05) return null;
  const c = cell * U;
  const cols = Math.ceil(W / c) + 1;
  const rows = Math.ceil(H / c) + 1;
  const r = rng(Math.round(at * 100));
  const span = cols + rows;
  const blocks = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const diag = (reverse ? cols - x : x) + y;
      const red = r() < 0.018;
      const st = at + (diag / span) * d * 0.45 + r() * 0.04;
      const inP = ease(t, st, d * 0.3);
      const outP = ease(t, st + d * 0.45, d * 0.3);
      const sc = inP * (1 - outP);
      if (sc <= 0.001) continue;
      blocks.push(<div key={`${x}-${y}`} style={{position: 'absolute', left: x * c, top: y * c, width: c + 1, height: c + 1, background: red ? C.accent : color, transform: `scale(${sc * 1.02})`}} />);
    }
  return <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', pointerEvents: 'none'}}>{blocks}</div>;
};
