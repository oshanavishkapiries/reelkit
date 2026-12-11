// Desk kit: the props of the sepia-desk style (vintage "how it started" reels shot from above a desk
// under one lamp): surfaces, torn and burnt paper labels, name tags, an enamel plaque, big red years,
// polaroids with paper clips, clippings pinned with red pins and string, tickets, envelopes with a wax
// seal, an opening book and a curved ribbon banner.
// Import in scenes from '@rk/desk'. Colours from C.* (paper tones are props, not text colours); sizes
// are for a 1080 px short side, scaled by U. Every object takes `at` (from cue()) and, where it can
// leave, `out` (blurs away). Works in every style; it looks right on the "desk" background.
import React, {useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {loadFont as loadSerif} from '@remotion/google-fonts/DMSerifDisplay';
import {C, DISPLAY, FONT, H, STYLE, W} from './theme';
import {clamp01, ease, pop, useT} from './lib';
import {leave, photoFilter, settle, timeWords, PenCircle} from './archive';
import {DeskSurface, SurfaceKind} from './desk-bg';

export const U = Math.min(W, H) / 1080;
const ON = STYLE.bg?.kind === 'desk';
// italic serif for years: only loaded in the desk style, other styles fall back to their UI font
const SERIF_I = ON ? loadSerif('italic', {weights: ['400'], subsets: ['latin']}).fontFamily : FONT;
const src_ = (s: string) => (/^https?:/.test(s) ? s : staticFile(s));
const SHADOW = '0 26px 40px -14px rgba(20,10,2,0.6), 0 6px 12px rgba(20,10,2,0.3)';

// paper tones (props, not text colours)
const TONES = {
  cream: ['#f1e4c4', '#e2cc9c'],
  aged: ['#e8d2a2', '#c9a66c'],
  white: ['#f4efe3', '#ddd3bd'],
  dark: ['#3a2a1c', '#1f150c'],
} as const;
type Tone = keyof typeof TONES;

const rnd = (i: number) => {
  const x = Math.sin(i * 91.7 + 17.3) * 43758.5453;
  return x - Math.floor(x);
};

// rough-edged rectangle path, w x h px, edges eaten in by up to `amp` px
const tornPath = (w: number, h: number, seed: number, amp: number) => {
  const step = Math.max(7, amp * 1.4);
  const pts: [number, number][] = [];
  let k = seed * 101;
  const j = () => rnd(k++) * amp;
  for (let x = 0; x < w; x += step) pts.push([x, j()]);
  for (let y = 0; y < h; y += step) pts.push([w - j(), y]);
  for (let x = w; x > 0; x -= step) pts.push([x, h - j()]);
  for (let y = h; y > 0; y -= step) pts.push([j(), y]);
  return 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') + ' Z';
};

const useBox = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [b, setB] = useState<{w: number; h: number} | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (!b || b.w !== el.offsetWidth || b.h !== el.offsetHeight)) setB({w: el.offsetWidth, h: el.offsetHeight});
  });
  return [ref, b] as const;
};

// The paper drawn behind any of the labels: rough edges, slight stains, optional burnt rim.
const PaperShape: React.FC<{w: number; h: number; seed?: number; amp?: number; tone?: Tone; burnt?: boolean}> = ({
  w, h, seed = 1, amp = 8, tone = 'cream', burnt,
}) => {
  const id = useId().replace(/:/g, '');
  const d = useMemo(() => tornPath(w, h, seed, amp * U), [w, h, seed, amp]);
  const [a, b] = TONES[tone];
  return (
    <svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: `drop-shadow(0 ${10 * U}px ${12 * U}px rgba(20,10,2,0.45))`}}>
      <defs>
        <radialGradient id={`g${id}`} cx="45%" cy="40%" r="75%"><stop offset="0%" stopColor={a} /><stop offset="100%" stopColor={b} /></radialGradient>
        <clipPath id={`c${id}`}><path d={d} /></clipPath>
        <filter id={`n${id}`}><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={seed} />
          <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.28  0 0 0 0 0.1  2.2 0 0 0 -1.1" /></filter>
        <filter id={`b${id}`}><feGaussianBlur stdDeviation={(burnt ? 7 : 3) * U} /></filter>
      </defs>
      <path d={d} fill={`url(#g${id})`} />
      <g clipPath={`url(#c${id})`}>
        <rect width={w} height={h} filter={`url(#n${id})`} opacity={tone === 'dark' ? 0.2 : 0.55} />
        <path d={d} fill="none" stroke={burnt ? '#3b1c08' : '#7a5530'} strokeWidth={(burnt ? 16 : 6) * U} opacity={burnt ? 0.85 : 0.45} filter={`url(#b${id})`} />
      </g>
    </svg>
  );
};

// A plain torn paper patch of a fixed size (w x h in frame px), no motion: for custom layouts and thumbnails.
export const PaperPatch: React.FC<{w: number; h: number; tone?: Tone; burnt?: boolean; seed?: number; rotate?: number}> = ({w, h, tone = 'aged', burnt, seed = 3, rotate = 0}) => (
  <div style={{position: 'relative', width: w, height: h, transform: `rotate(${rotate}deg)`}}>
    <PaperShape w={w} h={h} seed={seed} amp={14} tone={tone} burnt={burnt} />
  </div>
);

// ---------------------------------------------------------------- surfaces

// Full-frame surface for this scene (put it first): 'wood' desk, 'paper' parchment, 'wall' plaster,
// 'felt' green cloth, 'blueprint' navy drafting table. Pushes in slowly from `at` (the scene start).
export const Surface: React.FC<{kind?: SurfaceKind; at?: number; seed?: number}> = ({kind = 'paper', at = 0, seed = 2}) => {
  const t = useT();
  return <DeskSurface kind={kind} seed={seed} push={1.02 + 0.006 * Math.max(0, t - at)} />;
};

// A large torn parchment sheet (w x h px) laid on the desk; children are placed inside it (position
// them absolutely, in px of the sheet). Drops in with a small rotation settle; slow push-in.
export const Sheet: React.FC<{at: number; out?: number; w?: number; h?: number; rotate?: number; tone?: Tone; seed?: number; children?: React.ReactNode}> = ({
  at, out, w = 860, h = 1060, rotate = -1.5, tone = 'aged', seed = 3, children,
}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const push = 1 + 0.035 * clamp01((t - at) / 6);
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, opacity: clamp01(p * 2) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `translateY(${(1 - p) * 60 * U}px) rotate(${rotate + (1 - p) * 3}deg) scale(${(1.05 - 0.05 * p) * push})`}}>
      <PaperShape w={w * U} h={h * U} seed={seed} amp={14} tone={tone} />
      <div style={{position: 'absolute', inset: 0}}>{children}</div>
    </div>
  );
};

// ---------------------------------------------------------------- labels

// The style's main caption: a strip of torn, burnt-edged paper with a bold serif phrase, its words
// appearing as they are spoken. The strip slides in just before the first word. `accent` words are red.
// `size` = text px (44-64). `burnt` (default on) darkens the rim; `tone`: cream | aged | white | dark.
export const PaperStrip: React.FC<{
  text: string; at: number; out?: number; size?: number; rotate?: number; burnt?: boolean; tone?: Tone; accent?: string[]; seed?: number; instant?: boolean;
}> = ({text, at, out, size = 52, rotate = -1, burnt = true, tone = 'aged', accent = [], seed = 5, instant}) => {
  const t = useT();
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const times = useMemo(() => (instant ? words.map(() => at) : timeWords(words, at)), [words, at, instant]);
  const [ref, b] = useBox();
  const p = settle(t, times[0] - 0.18);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const ink = tone === 'dark' ? '#f0e2c0' : C.text;
  return (
    <div style={{position: 'relative', display: 'inline-block', opacity: clamp01(p * 2) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `translateX(${(1 - p) * -40 * U}px) rotate(${rotate}deg)`}}>
      {b && <PaperShape w={b.w} h={b.h} seed={seed} amp={9} tone={tone} burnt={burnt} />}
      <div ref={ref} style={{position: 'relative', padding: `${size * 0.3 * U}px ${size * 0.55 * U}px ${size * 0.36 * U}px`, whiteSpace: 'nowrap',
        font: `400 ${size * U}px ${FONT}`, color: ink, letterSpacing: '-0.01em'}}>
        {words.map((w, i) => {
          const k = ease(t, times[i] - 0.05, 0.22);
          const hit = accent.some((a) => a.toLowerCase() === w.toLowerCase().replace(/[^a-z0-9']/g, ''));
          return (
            <span key={i} style={{opacity: k, color: hit ? C.accent : undefined, filter: k < 1 ? `blur(${(1 - k) * 4 * U}px)` : undefined}}>
              {(i ? ' ' : '') + w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// Small cream card tag with one or two words (a name beside a person, a label on an object). Pops in.
export const NameTag: React.FC<{text: string; at: number; out?: number; size?: number; rotate?: number; tone?: Tone; seed?: number}> = ({
  text, at, out, size = 50, rotate = -3, tone = 'cream', seed = 7,
}) => {
  const t = useT();
  const p = pop(t, at);
  const [ref, b] = useBox();
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  return (
    <div style={{position: 'relative', display: 'inline-block', opacity: clamp01(p * 3) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `rotate(${rotate}deg) scale(${0.6 + 0.4 * p})`}}>
      {b && <PaperShape w={b.w} h={b.h} seed={seed} amp={4} tone={tone} />}
      <div ref={ref} style={{position: 'relative', padding: `${size * 0.22 * U}px ${size * 0.4 * U}px`, whiteSpace: 'nowrap',
        font: `400 ${size * U}px ${FONT}`, color: C.text, boxShadow: `inset 0 0 0 ${2 * U}px rgba(60,40,20,0.35)`}}>{text}</div>
    </div>
  );
};

// Black enamel plaque with a double gold rim: a company, brand or place name (`title`) and a smaller
// line under it (`sub`). Blurs and settles in from above.
export const Plaque: React.FC<{title: string; sub?: string; at: number; out?: number; w?: number; size?: number}> = ({
  title, sub, at, out, w = 820, size = 84,
}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const pw = w * U, ph = (sub ? size * 2.5 : size * 1.9) * U;
  const shape = 'polygon(7% 0, 93% 0, 100% 42%, 91% 100%, 9% 100%, 0 42%)';
  const gold = 'linear-gradient(180deg, #e9c983, #9b7434 50%, #d9b36a)';
  return (
    <div style={{position: 'relative', width: pw, height: ph, opacity: clamp01(p * 2) * o,
      filter: `drop-shadow(0 ${18 * U}px ${18 * U}px rgba(10,5,0,0.6))${(1 - p) * 14 + blur > 0.3 ? ` blur(${(1 - p) * 14 * U + blur}px)` : ''}`,
      transform: `translateY(${(1 - p) * -50 * U}px) scale(${1.08 - 0.08 * p})`}}>
      <div style={{position: 'absolute', inset: 0, clipPath: shape, background: gold}} />
      <div style={{position: 'absolute', inset: 6 * U, clipPath: shape, background: 'linear-gradient(180deg, #2d2b28, #121110)'}} />
      <div style={{position: 'absolute', inset: 15 * U, clipPath: shape, background: gold}} />
      <div style={{position: 'absolute', inset: 18 * U, clipPath: shape, background: 'radial-gradient(ellipse at 50% 30%, #34322e, #151413 75%)'}} />
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.05}}>
        <div style={{font: `400 ${size * U}px ${FONT}`, color: '#efe2c4', whiteSpace: 'nowrap', textShadow: '0 2px 0 rgba(0,0,0,0.6)'}}>{title}</div>
        {sub && <div style={{font: `400 ${size * 0.5 * U}px ${FONT}`, color: '#c9b48c', whiteSpace: 'nowrap'}}>{sub}</div>}
      </div>
    </div>
  );
};

// A big year or number in the red italic serif, stamped in (scales down from 1.25 and unblurs).
// `paper`: on a torn paper label; `circle`: a red pen loop drawn round it 0.35 s later; `upright`: no italic.
export const Year: React.FC<{text: string; at: number; out?: number; size?: number; paper?: boolean; circle?: boolean; upright?: boolean; color?: string}> = ({
  text, at, out, size = 260, paper, circle, upright, color,
}) => {
  const t = useT();
  const p = ease(t, at, 0.45);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const ink = color ?? (paper ? C.text : C.accent);
  const num = (
    <div style={{font: `400 ${size * U}px ${upright ? FONT : SERIF_I}`, color: ink, lineHeight: 1, whiteSpace: 'nowrap', letterSpacing: '-0.02em',
      padding: paper ? `${size * 0.06 * U}px ${size * 0.2 * U}px ${size * 0.1 * U}px` : 0, position: 'relative',
      textShadow: paper ? undefined : '0 3px 0 rgba(40,10,5,0.25)'}}>{text}</div>
  );
  const body = paper ? <PaperOn seed={11}>{num}</PaperOn> : num;
  return (
    <div style={{display: 'inline-block', opacity: clamp01(p * 2) * o, filter: (1 - p) * 8 + blur > 0.3 ? `blur(${(1 - p) * 8 * U + blur}px)` : undefined,
      transform: `scale(${1.25 - 0.25 * p})`}}>
      {circle ? <PenCircle at={at + 0.35} pad={18} color={C.accent} sw={5}>{body}</PenCircle> : body}
    </div>
  );
};

// Torn paper sized to its children (no motion): a card behind a logo, a word or a small picture.
// `pad` = paper margin round the children in px; `rotate` in degrees.
export const PaperCard: React.FC<{seed?: number; tone?: Tone; burnt?: boolean; pad?: number; rotate?: number; children: React.ReactNode}> = ({
  seed = 1, tone = 'aged', burnt = true, pad = 0, rotate = 0, children,
}) => {
  const [ref, b] = useBox();
  return (
    <div style={{position: 'relative', display: 'inline-block', transform: rotate ? `rotate(${rotate}deg)` : undefined}}>
      {b && <PaperShape w={b.w} h={b.h} seed={seed} amp={10} tone={tone} burnt={burnt} />}
      <div ref={ref} style={{position: 'relative', padding: pad * U}}>{children}</div>
    </div>
  );
};
const PaperOn = PaperCard;

// Curved cream ribbon banner with a short phrase along it (a verdict: "then ignored it"). Unrolls from
// the middle. `bend` = how much it arches (0-0.3).
export const Ribbon: React.FC<{text: string; at: number; out?: number; w?: number; size?: number; bend?: number}> = ({
  text, at, out, w = 760, size = 74, bend = 0.16,
}) => {
  const t = useT();
  const id = useId().replace(/:/g, '');
  const p = ease(t, at, 0.5);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const rw = w * U, th = size * 1.5 * U, sag = rw * bend, hh = th + sag + 20 * U;
  const y0 = th / 2 + 10 * U + sag;
  const d = `M${th * 0.3},${y0} Q${rw / 2},${y0 - sag * 2} ${rw - th * 0.3},${y0}`;
  return (
    <div style={{width: rw, height: hh, opacity: o, filter: `drop-shadow(0 ${12 * U}px ${14 * U}px rgba(20,10,2,0.55))${blur ? ` blur(${blur}px)` : ''}`,
      clipPath: `inset(-20% ${(1 - p) * 50}% -20% ${(1 - p) * 50}%)`}}>
      <svg width={rw} height={hh} style={{overflow: 'visible'}}>
        <defs><linearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d8c49a" /><stop offset="0.5" stopColor="#f2e6c9" /><stop offset="1" stopColor="#b89c68" /></linearGradient></defs>
        <path d={d} fill="none" stroke="#6b4b26" strokeWidth={th + 6 * U} strokeLinecap="butt" />
        <path d={d} fill="none" stroke={`url(#r${id})`} strokeWidth={th} strokeLinecap="butt" />
        <path id={`p${id}`} d={`M${th * 0.3},${y0 + size * 0.34 * U} Q${rw / 2},${y0 - sag * 2 + size * 0.34 * U} ${rw - th * 0.3},${y0 + size * 0.34 * U}`} fill="none" />
        <text style={{font: `400 ${size * U}px ${FONT}`}} fill={C.text}>
          <textPath href={`#p${id}`} startOffset="50%" textAnchor="middle">{text}</textPath>
        </text>
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------- photos and props

// Photo print with a cream border, a typed caption at the bottom and a paper clip at the top left.
// Photos take the style's photo tone (theme photo.filter); `color` keeps the original.
export const Polaroid: React.FC<{
  src: string; at: number; out?: number; w?: number; h?: number; caption?: string; rotate?: number; clip?: boolean; pos?: string; color?: boolean;
}> = ({src, at, out, w = 460, h = 540, caption, rotate = -4, clip = true, pos = 'center 25%', color}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const push = 1 + 0.03 * clamp01((t - at) / 6);
  const b = 22 * U, cap = caption ? 92 * U : b;
  return (
    <div style={{position: 'relative', width: w * U + 2 * b, height: h * U + b + cap, opacity: clamp01(p * 2) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `translateY(${(1 - p) * -50 * U}px) rotate(${rotate + (1 - p) * 5}deg) scale(${(1.06 - 0.06 * p) * push})`,
      background: 'linear-gradient(160deg, #f3ead6, #ddcfae)', boxShadow: SHADOW}}>
      <div style={{position: 'absolute', left: b, top: b, width: w * U, height: h * U, overflow: 'hidden', background: '#2a2119',
        boxShadow: 'inset 0 0 18px rgba(0,0,0,0.5)'}}>
        <Img src={src_(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: photoFilter(color)}} />
      </div>
      {caption && (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: cap, display: 'flex', alignItems: 'center', justifyContent: 'center',
          font: `400 ${40 * U}px ${DISPLAY}`, color: C.text, whiteSpace: 'nowrap'}}>{caption}</div>
      )}
      {clip && <PaperClip x={w * U * 0.16} y={-30 * U} />}
    </div>
  );
};

const PaperClip: React.FC<{x: number; y: number}> = ({x, y}) => (
  <svg width={60 * U} height={150 * U} viewBox="0 0 40 100" style={{position: 'absolute', left: x, top: y, transform: 'rotate(-8deg)', overflow: 'visible',
    filter: 'drop-shadow(1px 3px 2px rgba(0,0,0,0.45))'}}>
    <path d="M12,80 L12,16 A10,10 0 0 1 32,16 L32,86 A14,14 0 0 1 4,86 L4,26" fill="none" stroke="#8d8a82" strokeWidth={4.5} strokeLinecap="round" />
    <path d="M12,80 L12,16 A10,10 0 0 1 32,16 L32,86 A14,14 0 0 1 4,86 L4,26" fill="none" stroke="#d6d3cb" strokeWidth={1.6} strokeLinecap="round" />
  </svg>
);

const Pin: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => {
  const r = 17 * U * s;
  return (
    <div style={{position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: '50%',
      background: `radial-gradient(circle at 35% 32%, #ff8a7a, ${C.accent} 45%, #4a0d08 100%)`, boxShadow: `${4 * U}px ${8 * U}px ${8 * U}px rgba(0,0,0,0.5)`}} />
  );
};

// Evidence board: clippings or photos pinned to the surface with red pins, joined by red string.
// items: {src, x, y (centre, frame px), w, h, rotate, at, pos?, color?}; each drops in at its `at`.
// `string`: time the string starts drawing pin to pin (in item order). `out`: all blur away.
export const PinBoard: React.FC<{
  items: {src: string; x: number; y: number; w?: number; h?: number; rotate?: number; at: number; pos?: string; color?: boolean}[];
  string?: number; out?: number;
}> = ({items, string, out}) => {
  const t = useT();
  const [o, blur] = leave(t, out);
  if (o <= 0) return null;
  const pins = items.map((it) => ({x: it.x, y: it.y - ((it.h ?? 380) * U) / 2 + 30 * U, at: it.at}));
  const sp = string === undefined ? 0 : ease(t, string, 0.4 + 0.3 * pins.length);
  const d = pins.map((p, i) => {
    if (!i) return `M${p.x},${p.y}`;
    const q = pins[i - 1];
    return `Q${(p.x + q.x) / 2},${Math.max(p.y, q.y) + 70 * U} ${p.x},${p.y}`;
  }).join(' ');
  return (
    <AbsoluteFill style={{opacity: o, filter: blur ? `blur(${blur}px)` : undefined}}>
      {items.map((it, i) => {
        const p = settle(t, it.at);
        if (p <= 0.001) return null;
        const w = (it.w ?? 320) * U, h = (it.h ?? 380) * U, pad = 14 * U;
        return (
          <div key={i} style={{position: 'absolute', left: it.x - w / 2 - pad, top: it.y - h / 2 - pad, width: w + 2 * pad, height: h + 2 * pad,
            opacity: clamp01(p * 2), transform: `translateY(${(1 - p) * -40 * U}px) rotate(${(it.rotate ?? 0) + (1 - p) * 4}deg) scale(${1.06 - 0.06 * p})`}}>
            <PaperShape w={w + 2 * pad} h={h + 2 * pad} seed={20 + i} amp={5} tone="white" />
            <div style={{position: 'absolute', left: pad, top: pad, width: w, height: h, overflow: 'hidden'}}>
              <Img src={src_(it.src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: it.pos ?? 'center', filter: photoFilter(it.color)}} />
            </div>
          </div>
        );
      })}
      {sp > 0 && (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible', filter: `drop-shadow(0 ${5 * U}px ${4 * U}px rgba(0,0,0,0.45))`}}>
          <path d={d} fill="none" stroke={C.accent} strokeWidth={4 * U} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - sp} strokeLinecap="round" />
        </svg>
      )}
      {pins.map((p, i) => (t >= p.at + 0.25 ? <Pin key={i} x={p.x} y={p.y} s={0.8 + 0.2 * pop(t, p.at + 0.25)} /> : null))}
    </AbsoluteFill>
  );
};

// Ticket stub (notched ends, perforation, serial number up the side) with a year or word that writes
// itself on, left to right, from `at`.
export const Ticket: React.FC<{text: string; at: number; out?: number; w?: number; serial?: string; size?: number; rotate?: number}> = ({
  text, at, out, w = 560, serial = '146017', size = 130, rotate = -2,
}) => {
  const t = useT();
  const p = settle(t, at - 0.3);
  const wr = ease(t, at, 0.7);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const tw = w * U, th = w * 0.42 * U, n = th * 0.13;
  const mask = `radial-gradient(circle ${n}px at 0 50%, transparent ${n}px, #000 ${n + 1}px) left/51% 100% no-repeat, radial-gradient(circle ${n}px at 100% 50%, transparent ${n}px, #000 ${n + 1}px) right/51% 100% no-repeat`;
  return (
    <div style={{position: 'relative', width: tw, height: th, opacity: clamp01(p * 2) * o, filter: `drop-shadow(0 ${14 * U}px ${14 * U}px rgba(20,10,2,0.5))${blur ? ` blur(${blur}px)` : ''}`,
      transform: `translateY(${(1 - p) * 40 * U}px) rotate(${rotate}deg)`}}>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(170deg, #efe3c3, #d4bd8b)', WebkitMask: mask, mask}} />
      <div style={{position: 'absolute', top: th * 0.1, bottom: th * 0.1, right: tw * 0.17, borderLeft: `${3 * U}px dashed rgba(90,60,30,0.5)`}} />
      <div style={{position: 'absolute', right: tw * 0.03, top: 0, bottom: 0, width: tw * 0.12, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{transform: 'rotate(90deg)', font: `400 ${40 * U}px ${DISPLAY}`, color: C.text, whiteSpace: 'nowrap'}}>{serial}</div>
      </div>
      <div style={{position: 'absolute', left: tw * 0.08, right: tw * 0.2, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        font: `400 ${size * U}px ${FONT}`, color: C.text, clipPath: `inset(0 ${(1 - wr) * 100}% 0 0)`, whiteSpace: 'nowrap'}}>{text}</div>
    </div>
  );
};

// Envelope with a red wax seal, for letters, patents and secrets (often half off the frame edge).
export const Envelope: React.FC<{at: number; out?: number; w?: number; rotate?: number}> = ({at, out, w = 520, rotate = -6}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const ew = w * U, eh = ew * 0.62, r = ew * 0.09;
  return (
    <div style={{position: 'relative', width: ew, height: eh, opacity: clamp01(p * 2) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `translateY(${(1 - p) * -40 * U}px) rotate(${rotate + (1 - p) * 4}deg)`, boxShadow: SHADOW, background: 'linear-gradient(170deg, #efe5cd, #d6c59e)'}}>
      <svg width={ew} height={eh} style={{position: 'absolute', inset: 0}}>
        <path d={`M0,0 L${ew / 2},${eh * 0.58} L${ew},0`} fill="#e6d8b6" stroke="rgba(90,60,30,0.35)" strokeWidth={2 * U} />
        <path d={`M0,${eh} L${ew * 0.42},${eh * 0.5} M${ew},${eh} L${ew * 0.58},${eh * 0.5}`} stroke="rgba(90,60,30,0.25)" strokeWidth={2 * U} />
      </svg>
      <div style={{position: 'absolute', left: ew / 2 - r, top: eh * 0.58 - r, width: 2 * r, height: 2 * r, borderRadius: '46% 54% 50% 50%',
        background: `radial-gradient(circle at 40% 35%, #d65a4c, ${C.accent} 50%, #4d0e09)`, boxShadow: `0 ${4 * U}px ${8 * U}px rgba(0,0,0,0.45)`}}>
        <div style={{position: 'absolute', inset: r * 0.28, borderRadius: '50%', border: `${3 * U}px solid rgba(60,8,4,0.45)`}} />
      </div>
    </div>
  );
};

// An open book: two aged pages around a spine; the leather cover swings open at `open` (default 0.3 s
// after `at`). `left` / `right` = what is printed on each page (text, a Year, a photo). w = the spread.
export const Book: React.FC<{at: number; out?: number; open?: number; w?: number; h?: number; left?: React.ReactNode; right?: React.ReactNode}> = ({
  at, out, open, w = 900, h = 640, left, right,
}) => {
  const t = useT();
  const p = settle(t, at);
  const op = ease(t, open ?? at + 0.3, 0.8);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const bw = w * U, bh = h * U, pg = bw / 2, e = 14 * U;
  const page = (side: 'l' | 'r'): React.CSSProperties => ({
    position: 'absolute', top: 0, height: bh, width: pg, [side === 'l' ? 'left' : 'right']: 0, overflow: 'hidden',
    background: `linear-gradient(${side === 'l' ? '90deg' : '270deg'}, #e9d6aa 0%, #e4cd9b 80%, #b89662 100%), #e6d2a4`,
  });
  const ang = -180 * op;
  return (
    <div style={{position: 'relative', width: bw, height: bh, opacity: clamp01(p * 2) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `translateY(${(1 - p) * 50 * U}px) scale(${1.05 - 0.05 * p})`, perspective: 2400 * U}}>
      <div style={{position: 'absolute', inset: -e, background: 'linear-gradient(160deg, #5a3820, #2c1a0d)', borderRadius: 8 * U, boxShadow: SHADOW}} />
      <div style={page('l')}><div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{op > 0.5 ? left : null}</div></div>
      <div style={page('r')}><div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{right}</div></div>
      {op < 1 && (
        <div style={{position: 'absolute', top: -e, left: pg, width: pg + e, height: bh + 2 * e, transformOrigin: 'left center', transform: `rotateY(${ang}deg)`,
          background: ang > -90 ? 'linear-gradient(160deg, #6a4426, #2f1c0e)' : 'linear-gradient(90deg, #b89662, #e6d2a4)', borderRadius: 8 * U,
          boxShadow: `inset 0 0 ${30 * U}px rgba(0,0,0,0.5)`}} />
      )}
    </div>
  );
};
