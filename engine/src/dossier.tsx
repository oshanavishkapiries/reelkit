// Dossier kit: the pieces of the dossier style (cold-war / aviation / engineering documentaries told
// from a desk full of files): a camera that never stands still, blueprint spec sheets with rows, big
// years and growing data bars, photos turned into technical line drawings, red marker callouts with
// curved arrows and red-tinted parts, checklists with red ticks, flags, archival footage framed on
// black with a flag caption, full-bleed photos, stacked caps title boxes, secret typed documents in a
// manila folder, photo prints with a red measurement line, pink record tables with red underlines,
// newspaper clippings, an old TV set, and painted atlas maps (tools/maps/maps.py) with chevron arrows.
// Import in scenes from '@rk/dossier'. Colours from C.* or STYLE.dossier (paper tones are props, not
// text colours); sizes are px for a 1080 px short side, scaled by U. Every timed object takes `at`
// (from cue()) and, where it can leave, `out` (blurs away). Works in every style.
import React, {createContext, useContext, useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, staticFile} from 'remotion';
import {loadFont as loadHand} from '@remotion/google-fonts/Kalam';
import {loadFont as loadType} from '@remotion/google-fonts/SpecialElite';
import {loadFont as loadNews} from '@remotion/google-fonts/OldStandardTT';
import {loadFont as loadGrot} from '@remotion/google-fonts/LibreFranklin';
import {C, CX, CY, DISPLAY, FONT, FPS, H, STYLE, W} from './theme';
import {clamp01, ease, lerp, pop, useT} from './lib';
import {leave, settle, timeWords, PenArrow} from './archive';

export const U = Math.min(W, H) / 1080;
const ON = !!STYLE.dossier;
// extra fonts load only in the dossier style; other styles fall back to their own fonts
const HAND = ON ? loadHand('normal', {weights: ['700'], subsets: ['latin']}).fontFamily : DISPLAY;
const TYPE = ON ? loadType('normal', {weights: ['400'], subsets: ['latin']}).fontFamily : 'monospace';
const NEWS = ON ? loadNews('normal', {weights: ['700'], subsets: ['latin']}).fontFamily : 'serif';
const GROT = ON ? loadGrot('normal', {weights: ['800'], subsets: ['latin']}).fontFamily : FONT;

// prop colours (paper, panel, bars ...): theme.json "dossier": {...}, with defaults for other styles
const D = {
  paper: '#f6f6f2', panel: '#d5e5ec', bar: '#7fc3dd', ink: C.text, hand: C.accent, pink: '#f5d3db', manila: '#d9bf86',
  newsprint: '#efede6', frame: '#0b0b0b', arrow: 'rgba(34,52,96,0.72)',
  ...((STYLE.dossier ?? {}) as Record<string, any>),
};
const src_ = (s: string) => (/^https?:/.test(s) ? s : staticFile(s));
const isVideo = (s: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s);

// A still or a moving clip in the same box. A video src (.mp4/.webm/.mov) plays muted from `at`
// (absolute seconds), starting `start` s into the file, at `rate`; keep the file at least as long as
// it is on screen (prepare clips with ffmpeg, pad the end with tpad if needed).
const Pic: React.FC<{src: string; at: number; start?: number; rate?: number; style: React.CSSProperties}> = ({src, at, start = 0, rate = 1, style}) =>
  isVideo(src) ? (
    <Sequence from={Math.round(at * FPS)} layout="none">
      <OffthreadVideo src={src_(src)} muted startFrom={Math.round(start * FPS)} playbackRate={rate} style={style} />
    </Sequence>
  ) : (
    <Img src={src_(src)} style={style} />
  );
const SHADOW = '0 30px 50px -18px rgba(30,15,5,0.6), 0 8px 16px rgba(30,15,5,0.28)';

const useBox = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [b, setB] = useState<{w: number; h: number} | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (!b || b.w !== el.offsetWidth || b.h !== el.offsetHeight)) setB({w: el.offsetWidth, h: el.offsetHeight});
  });
  return [ref, b] as const;
};
const rnd = (i: number) => {
  const x = Math.sin(i * 78.233 + 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const blurF = (b: number) => (b > 0.3 ? `blur(${b}px)` : undefined);

// Photo tones for archive material: sepia (1940s-50s prints), mono (b/w), faded (60s-70s colour film), color.
export type Tone = 'sepia' | 'mono' | 'faded' | 'color';
export const toneFilter = (tone: Tone = 'color') =>
  tone === 'sepia' ? 'sepia(0.65) contrast(1.08) brightness(0.96) saturate(0.85)'
    : tone === 'mono' ? 'grayscale(1) contrast(1.15) brightness(0.98)'
      : tone === 'faded' ? 'saturate(0.6) contrast(0.94) brightness(1.04) sepia(0.18) hue-rotate(-6deg)'
        : (STYLE.photo?.filter ?? '');

// ---------------------------------------------------------------- camera

// The camera never stands still: wrap a whole scene (or one group) in <Camera>. keys = moves, each
// eased from the previous value starting at `at` over `d` s (default 1.4): x / y = content shift in px
// (negative y = the camera pans down the sheet), s = zoom, r = roll in degrees. `drift` = extra slow
// zoom per second (default 0.006) so a hold is never frozen.
export const Camera: React.FC<{keys?: {at: number; x?: number; y?: number; s?: number; r?: number; d?: number}[]; drift?: number; children: React.ReactNode}> = ({
  keys = [{at: 0}], drift = 0.006, children,
}) => {
  const t = useT();
  const k0 = keys[0] ?? {at: 0};
  let x = k0.x ?? 0, y = k0.y ?? 0, s = k0.s ?? 1, r = k0.r ?? 0;
  for (const k of keys.slice(1)) {
    const p = ease(t, k.at, k.d ?? 1.4);
    x = lerp(x, k.x ?? x, p);
    y = lerp(y, k.y ?? y, p);
    s = lerp(s, k.s ?? s, p);
    r = lerp(r, k.r ?? r, p);
  }
  s *= 1 + drift * Math.max(0, t - k0.at);
  return (
    <AbsoluteFill style={{transform: `translate(${x * U}px, ${y * U}px) scale(${s}) rotate(${r}deg)`, transformOrigin: `${CX}px ${CY}px`}}>
      {children}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- spec sheet

// A printed spec sheet lying on the desk: white paper with an optional bold `title` and a pale-blue
// panel; children are placed inside the panel (absolute px from its top-left). Seen at a slight angle
// (`tilt` = lean back in degrees, `rotate` = turn on the desk). Slides up and settles at `at`.
// panelPad = paper margin round the panel; `pink` = pink record paper instead of white.
export const SpecSheet: React.FC<{
  at: number; out?: number; w?: number; h?: number; title?: string; tilt?: number; rotate?: number; panel?: boolean; panelPad?: number;
  titleSize?: number; children?: React.ReactNode;
}> = ({at, out, w = 960, h = 1240, title, tilt = 7, rotate = -1.2, panel = true, panelPad = 44, titleSize = 54, children}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const pad = panelPad * U, top = title ? titleSize * 2.3 * U : pad;
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, opacity: clamp01(p * 2) * o, filter: blurF(blur),
      transform: `perspective(${2600 * U}px) translateY(${(1 - p) * 90 * U}px) rotateX(${tilt}deg) rotate(${rotate + (1 - p) * 2}deg)`,
      background: `linear-gradient(175deg, ${D.paper}, #e9eae4)`, boxShadow: SHADOW}}>
      {title && (
        <div style={{position: 'absolute', left: pad, top: top * 0.24, font: `800 ${titleSize * U}px ${DISPLAY}`, color: D.ink, whiteSpace: 'nowrap',
          letterSpacing: '-0.01em', borderTop: `${5 * U}px solid ${D.ink}`, paddingTop: 10 * U}}>{title}</div>
      )}
      <div style={{position: 'absolute', left: pad, right: pad, top, bottom: pad, background: panel ? D.panel : undefined, overflow: 'visible'}}>
        {children}
      </div>
      {/* paper sheen */}
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,255,255,0.18), transparent 40%, rgba(0,0,0,0.05))', pointerEvents: 'none'}} />
    </div>
  );
};

// A white divider line across the panel at y (px), drawing in from the left at `at`.
export const Divider: React.FC<{at: number; y: number; w?: number}> = ({at, y, w = 880}) => {
  const t = useT();
  const p = ease(t, at, 0.6);
  if (p <= 0) return null;
  return <div style={{position: 'absolute', left: 0, top: y * U, width: w * U * p, height: 6 * U, background: 'rgba(255,255,255,0.9)'}} />;
};

// Bold name over a light sub line (aircraft, model, person): "Mikoyan-Gurevich" / "MiG-25". Fades up at `at`.
export const NameBlock: React.FC<{name: string; sub?: string; at: number; out?: number; size?: number; swap?: boolean}> = ({
  name, sub, at, out, size = 44, swap,
}) => {
  const t = useT();
  const p = ease(t, at, 0.5);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const a = <div style={{font: `800 ${size * U}px ${DISPLAY}`, color: D.ink, whiteSpace: 'nowrap'}}>{name}</div>;
  const b = sub ? <div style={{font: `300 ${size * 0.92 * U}px ${DISPLAY}`, color: D.ink, whiteSpace: 'nowrap'}}>{sub}</div> : null;
  return (
    <div style={{opacity: p * o, filter: blurF(blur), transform: `translateY(${(1 - p) * 16 * U}px)`, lineHeight: 1.15}}>
      {swap ? <>{b}{a}</> : <>{a}{b}</>}
    </div>
  );
};

// A big heavy year or number on the sheet ("1964"), rising in at `at`.
export const SheetYear: React.FC<{text: string; at: number; out?: number; size?: number; color?: string}> = ({text, at, out, size = 96, color}) => {
  const t = useT();
  const p = ease(t, at, 0.5);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  return (
    <div style={{font: `900 ${size * U}px ${DISPLAY}`, color: color ?? D.ink, lineHeight: 1, whiteSpace: 'nowrap', letterSpacing: '-0.01em',
      opacity: p * o, filter: blurF(blur), transform: `translateY(${(1 - p) * 24 * U}px)`}}>{text}</div>
  );
};

// A data bar that grows from the left at `at` to `v` (0..1) of `w` px, with its value written inside
// ("Mach 2.83", "2,122 km/h"). `hot`: the end of the bar burns into the accent red (a record, a limit).
export const StatBar: React.FC<{at: number; v: number; text?: string; w?: number; h?: number; out?: number; hot?: boolean; color?: string; size?: number}> = ({
  at, v, text, w = 560, h = 62, out, hot, color, size = 36,
}) => {
  const t = useT();
  const p = ease(t, at, 0.9);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const bar = color ?? D.bar;
  const bw = Math.max(0, w * clamp01(v) * p) * U;
  return (
    <div style={{position: 'relative', height: h * U, width: w * U, opacity: o, filter: blurF(blur)}}>
      <div style={{position: 'absolute', left: 0, top: 0, height: '100%', width: bw,
        background: hot ? `linear-gradient(90deg, ${bar} 0%, ${bar} 70%, ${C.accent}cc 100%)` : bar}} />
      {text && (
        <div style={{position: 'absolute', left: 16 * U, top: 0, height: '100%', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap',
          font: `400 ${size * U}px ${FONT}`, color: D.ink, opacity: clamp01((p - 0.25) * 3)}}>{text}</div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- pictures

// A picture of the subject on a sheet. look = 'line': a background-removed photo (images.py cutout)
// turned into a technical line drawing (ink outline, edge lines, pale fill) in code; 'ink': grey print
// tone that blends into the panel; 'photo': as is. It draws on from left to right at `at` (0.8 s).
// w/h = box in px; the picture is fitted inside. `flip` mirrors it.
export const LineArt: React.FC<{src: string; at: number; out?: number; w?: number; h?: number; look?: 'line' | 'ink' | 'photo'; flip?: boolean; detail?: number; pos?: string}> = ({
  src, at, out, w = 560, h = 260, look = 'line', flip, detail = 1, pos = 'center',
}) => {
  const t = useT();
  const id = 'la' + useId().replace(/:/g, '');
  const p = ease(t, at, 0.8);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const ink = D.ink;
  const hex = (c: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(c);
    const n = m ? parseInt(m[1], 16) : 0x1b252c;
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((x) => x.toFixed(3));
  };
  const [ir, ig, ib] = hex(ink);
  const k = (60 * detail).toFixed(2);
  const filter = look === 'line' ? `url(#${id})` : look === 'ink' ? 'grayscale(1) contrast(1.35) brightness(1.06)' : undefined;
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, opacity: o, filter: blurF(blur), clipPath: `inset(-5% ${(1 - p) * 105}% -5% -5%)`}}>
      {look === 'line' && (
        <svg width={0} height={0} style={{position: 'absolute'}}>
          <filter id={id} colorInterpolationFilters="sRGB" x="-2%" y="-2%" width="104%" height="104%">
            {/* solid silhouette: threshold the cutout's soft alpha and close pin holes, so they don't get outlines */}
            <feComponentTransfer in="SourceAlpha" result="a0"><feFuncA type="discrete" tableValues="0 1 1 1" /></feComponentTransfer>
            <feMorphology in="a0" operator="dilate" radius={Math.max(1.5, 3 * U)} result="a1" />
            <feMorphology in="a1" operator="erode" radius={Math.max(1.5, 3 * U)} result="sa" />
            <feColorMatrix in="SourceGraphic" type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" result="g" />
            <feGaussianBlur in="g" stdDeviation={Math.max(2, 4 * U)} result="gb" />
            <feConvolveMatrix in="gb" order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" result="e" />
            <feColorMatrix in="e" type="matrix" values={`0 0 0 0 ${ir}  0 0 0 0 ${ig}  0 0 0 0 ${ib}  ${k} ${k} ${k} 0 -2.6`} result="ln" />
            <feComposite in="ln" in2="sa" operator="in" result="lines" />
            <feComponentTransfer in="g" result="fill0">
              <feFuncR type="linear" slope="0.28" intercept="0.66" />
              <feFuncG type="linear" slope="0.28" intercept="0.7" />
              <feFuncB type="linear" slope="0.26" intercept="0.73" />
            </feComponentTransfer>
            <feComposite in="fill0" in2="sa" operator="in" result="fill" />
            <feMorphology in="sa" operator="dilate" radius={Math.max(1.5, 2.6 * U)} result="dil" />
            <feComposite in="dil" in2="sa" operator="out" result="ring" />
            <feFlood floodColor={ink} />
            <feComposite in2="ring" operator="in" result="outline" />
            <feMerge><feMergeNode in="fill" /><feMergeNode in="lines" /><feMergeNode in="outline" /></feMerge>
          </filter>
        </svg>
      )}
      <Img src={src_(src)} style={{width: '100%', height: '100%', objectFit: 'contain', objectPosition: pos, filter,
        mixBlendMode: look === 'ink' ? 'multiply' : undefined, transform: flip ? 'scaleX(-1)' : undefined}} />
    </div>
  );
};

// A red tint over part of a picture (the engine, the titanium skin, the radar): a soft-edged ellipse or
// rectangle at x, y (centre, px of the parent), w x h, turned `rotate` degrees. Glows in at `at`.
export const Tint: React.FC<{at: number; out?: number; x: number; y: number; w: number; h: number; rotate?: number; shape?: 'ellipse' | 'rect'; strength?: number; color?: string}> = ({
  at, out, x, y, w, h, rotate = 0, shape = 'ellipse', strength = 0.6, color,
}) => {
  const t = useT();
  const p = ease(t, at, 0.6);
  const [o] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const c = color ?? C.accent;
  return (
    <div style={{position: 'absolute', left: (x - w / 2) * U, top: (y - h / 2) * U, width: w * U, height: h * U, opacity: p * o * strength,
      transform: `rotate(${rotate}deg) scale(${0.9 + 0.1 * p})`, mixBlendMode: 'multiply', pointerEvents: 'none',
      borderRadius: shape === 'ellipse' ? '50%' : 8 * U,
      background: shape === 'ellipse' ? `radial-gradient(ellipse at center, ${c} 0%, ${c}cc 45%, transparent 72%)` : `linear-gradient(90deg, transparent, ${c} 18%, ${c} 82%, transparent)`}} />
  );
};

// A red marker label in handwritten caps ("TUMANSKY R-15 TURBOJET") with a curved arrow drawn to the
// point it names. x, y = where the label sits (px in the parent; `align` = which end of the label is at x);
// to = [x, y] the arrow tip. The words write on left to right at `at`, the arrow draws 0.3 s later.
// bend = arrow curve (-0.6..0.6, sign = side). size = letter px (34-48).
export const Callout: React.FC<{
  text: string; at: number; out?: number; x: number; y: number; to?: [number, number]; align?: 'left' | 'right' | 'center'; bend?: number; size?: number; color?: string;
}> = ({text, at, out, x, y, to, align = 'left', bend = 0.3, size = 40, color}) => {
  const t = useT();
  const [ref, b] = useBox();
  const p = ease(t, at, 0.18 + text.length * 0.025);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const c = color ?? D.hand;
  const bw = (b?.w ?? 0) / U;
  const lx0 = align === 'left' ? x : align === 'right' ? x - bw : x - bw / 2, lx1 = lx0 + bw;
  let from: [number, number] | null = null;
  if (to && b) {
    const gap = 14;
    if (to[0] > lx1) from = [lx1 + gap, y];
    else if (to[0] < lx0) from = [lx0 - gap, y];
    else from = [(lx0 + lx1) / 2, to[1] > y ? y + size * 0.7 : y - size * 0.7];
  }
  return (
    <div style={{position: 'absolute', left: 0, top: 0, opacity: o, filter: blurF(blur)}}>
      <div ref={ref} style={{position: 'absolute', left: lx0 * U, top: (y - size * 0.62) * U, whiteSpace: 'nowrap', font: `700 ${size * U}px ${HAND}`,
        color: c, letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1.25, clipPath: `inset(-20% ${(1 - p) * 100}% -20% -2%)`,
        visibility: b ? 'visible' : 'hidden'}}>{text}</div>
      {from && to && <PenArrow at={at + 0.3} x1={from[0] * U} y1={from[1] * U} x2={to[0] * U} y2={to[1] * U} bend={bend} color={c} sw={4} dur={0.45} />}
    </div>
  );
};

// A red measurement line with arrow heads at both ends and a handwritten value along it ("14.01 M (46 FT)").
// x1,y1 -> x2,y2 in px of the parent; draws out from the middle at `at`.
export const Measure: React.FC<{at: number; out?: number; x1: number; y1: number; x2: number; y2: number; text?: string; size?: number; color?: string}> = ({
  at, out, x1, y1, x2, y2, text, size = 42, color,
}) => {
  const t = useT();
  const p = ease(t, at, 0.6);
  const [o, blur] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const c = color ?? D.hand;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const ax = lerp(mx, x1, p), ay = lerp(my, y1, p), bx = lerp(mx, x2, p), by = lerp(my, y2, p);
  const ang = Math.atan2(y2 - y1, x2 - x1), L = 26;
  const head = (x: number, y: number, a: number) =>
    `M${(x - L * Math.cos(a - 0.45)) * U},${(y - L * Math.sin(a - 0.45)) * U} L${x * U},${y * U} L${(x - L * Math.cos(a + 0.45)) * U},${(y - L * Math.sin(a + 0.45)) * U}`;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, opacity: o, filter: blurF(blur)}}>
      <svg width={1} height={1} style={{position: 'absolute', overflow: 'visible'}}>
        <path d={`M${ax * U},${ay * U} L${bx * U},${by * U}`} stroke={c} strokeWidth={4 * U} strokeLinecap="round" fill="none" />
        {p > 0.95 && <path d={`${head(x2, y2, ang)} ${head(x1, y1, ang + Math.PI)}`} stroke={c} strokeWidth={4 * U} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      </svg>
      {text && (
        <div style={{position: 'absolute', left: mx * U, top: my * U, transform: `translate(-50%, -115%) rotate(${(ang * 180) / Math.PI}deg)`, transformOrigin: '50% 115%',
          font: `700 ${size * U}px ${HAND}`, color: c, whiteSpace: 'nowrap', letterSpacing: '0.04em', opacity: clamp01((p - 0.6) * 3), textTransform: 'uppercase',
          textShadow: `0 0 ${6 * U}px rgba(255,255,255,0.95), 0 0 ${2 * U}px rgba(255,255,255,0.9)`}}>{text}</div>
      )}
    </div>
  );
};

// A checklist: a box per item and a red tick drawn into it when the item is confirmed. items:
// {text, at (line appears), tick? (time the red tick draws; leave out = stays empty)}. size = text px.
export const Checklist: React.FC<{items: {text: string; at: number; tick?: number}[]; out?: number; size?: number; gap?: number}> = ({items, out, size = 38, gap = 0.5}) => {
  const t = useT();
  const [o, blur] = leave(t, out);
  if (o <= 0) return null;
  const bx = size * 0.82 * U;
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: size * gap * U, opacity: o, filter: blurF(blur)}}>
      {items.map((it, i) => {
        const p = ease(t, it.at, 0.4);
        const k = it.tick === undefined ? 0 : ease(t, it.tick, 0.35);
        return (
          <div key={i} style={{display: 'flex', alignItems: 'center', gap: size * 0.45 * U, opacity: p, transform: `translateX(${(1 - p) * -14 * U}px)`}}>
            <div style={{position: 'relative', width: bx, height: bx, flex: 'none', border: `${2.5 * U}px solid ${D.ink}`, boxSizing: 'border-box'}}>
              {k > 0 && (
                <svg width={bx} height={bx} viewBox="0 0 10 10" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
                  <path d="M1.2,5.2 L4.1,8.4 L10.6,-1.2" fill="none" stroke={D.hand} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round"
                    pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} />
                </svg>
              )}
            </div>
            <div style={{font: `400 ${size * U}px ${FONT}`, color: D.ink, whiteSpace: 'nowrap'}}>{it.text}</div>
          </div>
        );
      })}
    </div>
  );
};

// A flag: an image (src, e.g. a public-domain flag from Wikimedia via images.py) or simple stripes
// (`stripes` colours, `dir` 'h' rows or 'v' columns). w px wide, 3:2. Pops in at `at`.
export const Flag: React.FC<{at: number; out?: number; src?: string; stripes?: string[]; dir?: 'h' | 'v'; w?: number; ratio?: number}> = ({
  at, out, src, stripes = [C.accent], dir = 'h', w = 120, ratio = 1.5,
}) => {
  const t = useT();
  const p = pop(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  return (
    <div style={{width: w * U, height: (w / ratio) * U, opacity: clamp01(p * 2) * o, filter: blurF(blur), transform: `scale(${0.7 + 0.3 * p})`, transformOrigin: 'left center',
      display: 'flex', flexDirection: dir === 'h' ? 'column' : 'row', overflow: 'hidden', boxShadow: `0 ${2 * U}px ${4 * U}px rgba(0,0,0,0.2)`}}>
      {src ? <Img src={src_(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : stripes.map((s, i) => <div key={i} style={{flex: 1, background: s}} />)}
    </div>
  );
};

// ---------------------------------------------------------------- footage

// Small caps caption with a flag chip, as under archival footage ("1967 AIR SHOW, MOSCOW").
export const Caption: React.FC<{text: string; at: number; out?: number; flag?: string[]; flagSrc?: string; size?: number; color?: string}> = ({
  text, at, out, flag, flagSrc, size = 34, color = '#ffffff',
}) => {
  const t = useT();
  const p = ease(t, at, 0.4);
  const [o] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: size * 0.4 * U, opacity: p * o, whiteSpace: 'nowrap'}}>
      {(flag || flagSrc) && (
        <div style={{width: size * 1.25 * U, height: size * 0.83 * U, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
          {flagSrc ? <Img src={src_(flagSrc)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : flag!.map((s, i) => <div key={i} style={{flex: 1, background: s}} />)}
        </div>
      )}
      <div style={{font: `800 ${size * U}px ${FONT}`, color, textTransform: 'uppercase', letterSpacing: '0.02em',
        textShadow: color === '#ffffff' ? `0 ${2 * U}px ${8 * U}px rgba(0,0,0,0.85), 0 0 ${2 * U}px rgba(0,0,0,0.6)` : undefined}}>{text}</div>
    </div>
  );
};

// One archival frame: the photo inside a hard-edged frame, toned (sepia / mono / faded / color) with a
// faint flicker and an inner vignette, pushing in slowly. w x h px; appears with a quick fade at `at`.
export const Footage: React.FC<{src: string; at: number; out?: number; w?: number; h?: number; tone?: Tone; pos?: string; push?: number; flicker?: boolean; start?: number; rate?: number}> = ({
  src, at, out, w = 900, h = 675, tone = 'faded', pos = 'center', push = 0.06, flicker = true, start, rate,
}) => {
  const t = useT();
  const p = ease(t, at, 0.3);
  const [o, blur] = leave(t, out, 0.3);
  if (p <= 0 || o <= 0) return null;
  const fl = flicker && tone !== 'color' ? 1 + 0.025 * Math.sin(t * 41) * Math.sin(t * 17.3) : 1;
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, overflow: 'hidden', opacity: p * o, filter: blurF(blur), background: '#111'}}>
      <Pic src={src} at={at} start={start} rate={rate} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos,
        filter: `${toneFilter(tone)} brightness(${fl})`, transform: `scale(${1.02 + push * clamp01((t - at) / 8)})`}} />
      <div style={{position: 'absolute', inset: 0, boxShadow: `inset 0 0 ${90 * U}px rgba(0,0,0,${tone === 'color' ? 0.25 : 0.55})`}} />
    </div>
  );
};

// The archive screen: black frame, one or two Footage frames (side by side on wide video, stacked on
// tall), and a Caption with a flag under the left frame. items: {src, at?, pos?, tone?}; the second one
// may arrive later. caption / flag (stripe colours) / flagSrc. Put it first in the scene; it fills the frame.
export const ArchiveScreen: React.FC<{
  items: {src: string; at?: number; pos?: string; tone?: Tone; start?: number; rate?: number}[]; at: number; out?: number; caption?: string; flag?: string[]; flagSrc?: string; tone?: Tone; aspect?: number;
}> = ({items, at, out, caption, flag, flagSrc, tone = 'faded', aspect = 4 / 3}) => {
  const t = useT();
  const [o] = leave(t, out, 0.3);
  if (t < at - 0.05 || o <= 0) return null;
  const wide = W > H;
  const n = Math.max(1, items.length);
  const gap = 36;
  const boxW = wide ? (n === 1 ? (H / U) * 0.78 * aspect : (W / U - 3 * gap - 60) / 2) : Math.min(W / U - 80, 960);
  const boxH = boxW / aspect;
  const totalH = wide ? boxH : n * boxH + (n - 1) * gap;
  const top = (H / U - totalH) / 2 - 20;
  const left = wide ? (W / U - (n * boxW + (n - 1) * gap)) / 2 : (W / U - boxW) / 2;
  return (
    <AbsoluteFill style={{background: D.frame, opacity: o}}>
      {items.map((it, i) => (
        <div key={i} style={{position: 'absolute', left: (wide ? left + i * (boxW + gap) : left) * U, top: (wide ? top : top + i * (boxH + gap)) * U}}>
          <Footage src={it.src} at={it.at ?? at} w={boxW} h={boxH} tone={it.tone ?? tone} pos={it.pos} start={it.start} rate={it.rate} />
        </div>
      ))}
      {caption && (
        <div style={{position: 'absolute', left: left * U, top: (top + totalH + 22) * U}}>
          <Caption text={caption} at={at + 0.2} flag={flag} flagSrc={flagSrc} />
        </div>
      )}
    </AbsoluteFill>
  );
};

// A full-bleed photo (the hero shot of the machine, a place): fills the frame, slow push from `from` to
// `to` scale while panning by (dx, dy) px, soft vignette. Put it first in the scene.
export const FullPhoto: React.FC<{src: string; at: number; out?: number; from?: number; to?: number; dx?: number; dy?: number; pos?: string; tone?: Tone; dur?: number; start?: number; rate?: number}> = ({
  src, at, out, from = 1.04, to = 1.14, dx = 0, dy = 0, pos = 'center', tone = 'color', dur = 8, start, rate,
}) => {
  const t = useT();
  const p = clamp01((t - at) / dur);
  const [o, blur] = leave(t, out, 0.3);
  if (t < at - 0.05 || o <= 0) return null;
  return (
    <AbsoluteFill style={{overflow: 'hidden', opacity: o, filter: blurF(blur), background: D.frame}}>
      <Pic src={src} at={at} start={start} rate={rate} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: toneFilter(tone),
        transform: `translate(${dx * p * U}px, ${dy * p * U}px) scale(${lerp(from, to, p)})`}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 75% at 50% 50%, transparent 55%, rgba(0,0,0,0.42) 100%)'}} />
    </AbsoluteFill>
  );
};

// The title card: heavy white caps, each line on its own translucent grey box ("THE / MIG-25 / FOXBAT"),
// left-aligned. Each line's box wipes in when its first word is spoken (from `at`). size = letter px.
export const TitleBoxes: React.FC<{lines: string[]; at: number; out?: number; size?: number; box?: string; instant?: boolean}> = ({
  lines, at, out, size = 120, box = 'rgba(92,96,96,0.74)', instant,
}) => {
  const t = useT();
  const firsts = useMemo(() => lines.map((l) => l.split(/\s+/)[0]), [lines]);
  const times = useMemo(() => (instant ? lines.map((_, i) => at + i * 0.15) : timeWords(firsts, at)), [firsts, at, instant]);
  const [o, blur] = leave(t, out);
  if (t < times[0] - 0.1 || o <= 0) return null;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: size * 0.08 * U, opacity: o, filter: blurF(blur)}}>
      {lines.map((l, i) => {
        const p = ease(t, times[i] - 0.08, 0.4);
        const q = ease(t, times[i] + 0.05, 0.35);
        if (p <= 0) return null;
        return (
          <div key={i} style={{position: 'relative', padding: `${size * 0.02 * U}px ${size * 0.1 * U}px ${size * 0.0 * U}px`}}>
            <div style={{position: 'absolute', inset: 0, background: box, transformOrigin: 'left', transform: `scaleX(${p})`}} />
            <div style={{position: 'relative', font: `900 ${size * U}px ${DISPLAY}`, color: '#ffffff', textTransform: 'uppercase', lineHeight: 1.02,
              whiteSpace: 'nowrap', letterSpacing: '-0.01em', opacity: q, transform: `translateX(${(1 - q) * -20 * U}px)`}}>{l}</div>
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------- documents

const FILLER = 'the aircraft reported during the period was observed at high altitude and speed by several sources and the data indicate a new type of interceptor with two engines large intakes and twin fins capable of sustained flight above mach two the report recommends further study of materials engines and radar before any estimate of numbers or role is accepted'.split(' ');
const filler = (seed: number, n: number) => Array.from({length: n}, (_, i) => FILLER[Math.floor(rnd(seed * 31 + i) * FILLER.length)]).join(' ');

// Decorative typed lines (texture, not meant to be read): `lines` rows of typewriter filler, size px.
export const TypedFill: React.FC<{lines?: number; size?: number; w?: number; seed?: number; color?: string; cols?: number}> = ({lines = 8, size = 24, w = 700, seed = 1, color, cols = 1}) => (
  <div style={{display: 'flex', gap: size * 1.6 * U, width: w * U}}>
    {Array.from({length: cols}, (_, c) => (
      <div key={c} style={{flex: 1, font: `400 ${size * U}px ${TYPE}`, color: color ?? '#2a2a2a', opacity: 0.82, lineHeight: 1.28, textAlign: 'justify', overflow: 'hidden',
        height: lines * size * 1.28 * U}}>{filler(seed + c * 7, lines * Math.round((w / cols) / (size * 0.62) / 5.2))}</div>
    ))}
  </div>
);

// A typed document page in a manila folder: `stamp` (struck-through classification line at the top),
// `heading` (typed caps title), typed filler below, and `children` laid on top (a Print, a Measure ...;
// absolute px from the page's top-left). `folder` shows the folder edge behind. Settles in at `at`.
export const DocPage: React.FC<{at: number; out?: number; w?: number; h?: number; stamp?: string; heading?: string; rotate?: number; folder?: boolean; seed?: number; children?: React.ReactNode}> = ({
  at, out, w = 880, h = 1160, stamp = 'SECRET', heading, rotate = -1, folder = true, seed = 3, children,
}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, opacity: clamp01(p * 2) * o, filter: blurF(blur),
      transform: `translateY(${(1 - p) * 70 * U}px) rotate(${rotate + (1 - p) * 2}deg)`}}>
      {folder && (
        <div style={{position: 'absolute', left: -50 * U, top: -30 * U, right: -60 * U, bottom: -50 * U, background: `linear-gradient(160deg, ${D.manila}, #c4a66a)`,
          boxShadow: SHADOW, borderRadius: 6 * U}}>
          <div style={{position: 'absolute', right: 90 * U, top: -46 * U, width: 230 * U, height: 60 * U, background: D.manila, borderRadius: `${10 * U}px ${10 * U}px 0 0`}} />
        </div>
      )}
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(175deg, #fbfaf6, #ecebe4)', boxShadow: '0 10px 24px rgba(30,15,5,0.3)'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 30 * U, textAlign: 'center', font: `400 ${34 * U}px ${TYPE}`, color: '#222', letterSpacing: '0.2em'}}>
          <span style={{textDecoration: 'line-through', textDecorationThickness: 3 * U}}>{stamp}</span>
        </div>
        {heading && (
          <div style={{position: 'absolute', left: 0, right: 0, top: 100 * U, textAlign: 'center', font: `400 ${40 * U}px ${TYPE}`, color: '#1a1a1a', whiteSpace: 'nowrap'}}>{heading}</div>
        )}
        <div style={{position: 'absolute', left: 70 * U, top: (heading ? 175 : 120) * U}}>
          <TypedFill lines={Math.floor((h - (heading ? 230 : 170)) / 31)} w={w - 140} seed={seed} cols={2} />
        </div>
        {children}
      </div>
    </div>
  );
};

// A photo print laid on a document or the desk: white border, soft shadow, toned. Settles at `at`.
// children are drawn over the photo (a Measure, a Callout; px from the print's top-left).
export const Print: React.FC<{src: string; at: number; out?: number; w?: number; h?: number; rotate?: number; tone?: Tone; pos?: string; border?: number; start?: number; rate?: number; children?: React.ReactNode}> = ({
  src, at, out, w = 760, h = 470, rotate = 0, tone = 'sepia', pos = 'center', border = 14, start, rate, children,
}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, padding: border * U, background: '#fdfdfb', boxShadow: SHADOW, opacity: clamp01(p * 2) * o, filter: blurF(blur),
      transform: `translateY(${(1 - p) * -50 * U}px) rotate(${rotate + (1 - p) * 3}deg) scale(${1.05 - 0.05 * p})`}}>
      <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
        <Pic src={src} at={at} start={start} rate={rate} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: toneFilter(tone)}} />
      </div>
      <div style={{position: 'absolute', left: border * U, top: border * U}}>{children}</div>
    </div>
  );
};

// A typed record table on pink (or `paper`) stock: header row, dashed separators, rows that type on
// at their `at`, and red pen underlines drawn under chosen cells. cols: [{label, w (px)}]; rows:
// {cells: string[], at}; marks: {row, col, at}. title = typed line above. size = text px (30-40).
export const RecordTable: React.FC<{
  at: number; out?: number; title?: string; cols: {label: string; w: number}[]; rows: {cells: string[]; at: number}[]; marks?: {row: number; col: number; at: number}[];
  size?: number; paper?: string; rotate?: number; pad?: number;
}> = ({at, out, title, cols, rows, marks = [], size = 34, paper, rotate = -0.8, pad = 50}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const rowH = size * 2.4;
  const tw = cols.reduce((s, c) => s + c.w, 0);
  const dash = `repeating-linear-gradient(90deg, #3a2a2a 0 ${10 * U}px, transparent ${10 * U}px ${18 * U}px)`;
  const cell = (txt: string, w: number, k: number, key: number, bold?: boolean) => (
    <div key={key} style={{width: w * U, flex: 'none', font: `400 ${size * U}px ${TYPE}`, color: '#2b2222', whiteSpace: 'nowrap', overflow: 'visible',
      clipPath: `inset(-20% ${(1 - k) * 100}% -20% 0)`, opacity: bold ? 0.85 : 1}}>{txt}</div>
  );
  return (
    <div style={{position: 'relative', padding: pad * U, background: `linear-gradient(170deg, ${paper ?? D.pink}, ${paper ? '#e8e6de' : '#ecc4cd'})`, boxShadow: SHADOW,
      opacity: clamp01(p * 2) * o, filter: blurF(blur), transform: `translateY(${(1 - p) * 60 * U}px) rotate(${rotate}deg)`}}>
      {title && <div style={{font: `400 ${size * 1.05 * U}px ${TYPE}`, color: '#2b2222', marginBottom: size * 0.8 * U, whiteSpace: 'nowrap'}}>{title}</div>}
      <div style={{display: 'flex', height: rowH * 0.8 * U, alignItems: 'flex-end'}}>{cols.map((c, i) => cell(c.label, c.w, 1, i, true))}</div>
      {rows.map((r, ri) => {
        const k = ease(t, r.at, 0.7);
        return (
          <div key={ri} style={{position: 'relative'}}>
            <div style={{height: 2.5 * U, width: tw * U, background: dash, opacity: ease(t, r.at - 0.2, 0.3)}} />
            <div style={{display: 'flex', height: rowH * U, alignItems: 'center'}}>{r.cells.map((c, ci) => cell(c, cols[ci]?.w ?? 200, k, ci))}</div>
            {marks.filter((m) => m.row === ri).map((m, mi) => {
              const x = cols.slice(0, m.col).reduce((s, c) => s + c.w, 0);
              const len = Math.min(cols[m.col].w - 20, (r.cells[m.col]?.length ?? 8) * size * 0.6);
              const q = ease(t, m.at, 0.4);
              return (
                <svg key={mi} width={len * U} height={14 * U} style={{position: 'absolute', left: x * U - 4 * U, top: (rowH * 0.8 + 2) * U, overflow: 'visible'}}>
                  <path d={`M0,${8 * U} Q${len * 0.5 * U},${2 * U} ${len * U},${7 * U}`} stroke={D.hand} strokeWidth={4.5 * U} strokeLinecap="round" fill="none"
                    pathLength={1} strokeDasharray={1} strokeDashoffset={1 - q} />
                </svg>
              );
            })}
          </div>
        );
      })}
      <div style={{height: 2.5 * U, width: tw * U, background: dash}} />
    </div>
  );
};

// A newspaper clipping: a big headline (`font` serif = old bold serif, sans = heavy grotesk), an
// optional small `kicker` above (a date line), and filler columns below. No mastheads: never imitate a
// real paper's name or logo. Slides in from `from` and settles at `at`. w px; size = headline px.
export const Clipping: React.FC<{
  headline: string; at: number; out?: number; w?: number; size?: number; kicker?: string; font?: 'serif' | 'sans'; rotate?: number; from?: 'left' | 'right' | 'top' | 'bottom'; lines?: number; seed?: number;
}> = ({headline, at, out, w = 620, size = 72, kicker, font = 'serif', rotate = -2, from = 'bottom', lines = 6, seed = 4}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const off = (1 - p) * 420 * U;
  const tx = from === 'left' ? -off : from === 'right' ? off : 0, ty = from === 'top' ? -off : from === 'bottom' ? off : 0;
  return (
    <div style={{position: 'relative', width: w * U, padding: `${26 * U}px ${30 * U}px ${22 * U}px`, background: `linear-gradient(170deg, ${D.newsprint}, #dcdad2)`,
      boxShadow: SHADOW, opacity: clamp01(p * 3) * o, filter: `grayscale(1)${blur > 0.3 ? ` blur(${blur}px)` : ''}`,
      transform: `translate(${tx}px, ${ty}px) rotate(${rotate}deg)`, clipPath: 'polygon(0 1%, 3% 0, 40% 1.2%, 70% 0, 100% 0.8%, 99.4% 40%, 100% 99%, 60% 100%, 20% 99.2%, 0.4% 100%, 0 60%)'}}>
      {kicker && <div style={{font: `400 ${30 * U}px ${NEWS}`, color: '#333', letterSpacing: '0.25em', textTransform: 'uppercase', marginBottom: 8 * U}}>{kicker}</div>}
      <div style={{font: font === 'serif' ? `700 ${size * U}px ${NEWS}` : `800 ${size * U}px ${GROT}`, color: '#111', lineHeight: 1.02, letterSpacing: font === 'sans' ? '-0.01em' : undefined}}>
        {headline}
      </div>
      <div style={{marginTop: 16 * U}}>
        <TypedFill lines={lines} size={24} w={w - 60} seed={seed} cols={2} color="#222" />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- old TV set

// An old television set with a curved screen showing `src` (toned, scanlines, glass glare) or children.
// w px (the set); slides up and settles at `at`.
export const OldTV: React.FC<{at: number; out?: number; w?: number; src?: string; tone?: Tone; pos?: string; start?: number; rate?: number; children?: React.ReactNode}> = ({
  at, out, w = 900, src, tone = 'mono', pos = 'center', start, rate, children,
}) => {
  const t = useT();
  const p = settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const sw = w * 0.74, sh = sw * 0.78, h = sh + 120;
  return (
    <div style={{position: 'relative', width: w * U, height: h * U, opacity: clamp01(p * 2) * o, filter: blurF(blur), transform: `translateY(${(1 - p) * 60 * U}px)`,
      background: 'linear-gradient(160deg, #5a4a3a, #2b2219)', borderRadius: 30 * U, boxShadow: SHADOW}}>
      <div style={{position: 'absolute', left: 50 * U, top: 60 * U, width: sw * U, height: sh * U, borderRadius: '9% / 11%', overflow: 'hidden', background: '#202422',
        boxShadow: `0 0 0 ${16 * U}px #1a1612, inset 0 0 ${60 * U}px rgba(0,0,0,0.8)`}}>
        {src ? <Pic src={src} at={at} start={start} rate={rate} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: `${toneFilter(tone)} brightness(${1.05 + 0.04 * Math.sin(t * 50)})`}} /> : children}
        <div style={{position: 'absolute', inset: 0, background: `repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 ${2 * U}px, transparent ${2 * U}px ${5 * U}px)`}} />
        <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.22), transparent 45%)'}} />
        <div style={{position: 'absolute', inset: 0, boxShadow: `inset 0 0 ${80 * U}px rgba(0,0,0,0.75)`}} />
      </div>
      {[0, 1, 2].map((k) => (
        <div key={k} style={{position: 'absolute', right: 52 * U, top: (90 + k * 120) * U, width: 70 * U, height: 70 * U, borderRadius: '50%',
          background: 'radial-gradient(circle at 35% 30%, #9a9286, #3a342c 70%)', boxShadow: '0 4px 8px rgba(0,0,0,0.5)'}} />
      ))}
    </div>
  );
};

// ---------------------------------------------------------------- maps

// map json written by tools/maps/maps.py: {src, bbox [w,s,e,n], w, h, labels, points, colors}
export type MapData = {
  src: string; bbox: number[]; w: number; h: number;
  labels?: {text: string; lon: number; lat: number; rank: number; group?: boolean; on?: string}[];
  points?: {text: string; lon: number; lat: number}[];
  colors?: Record<string, string>;
};
type Proj = {xy: (lon: number, lat: number) => [number, number]; s: number; map: MapData};
const MapCtx = createContext<Proj | null>(null);
const mercY = (lat: number) => {
  const r = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};

const SPEED_ = STYLE.motion?.speed ?? 1;
const CAM_EZ = Easing.bezier(0.45, 0, 0.25, 1);
const camEase = (t: number, a: number, d: number) =>
  interpolate(t, [a, a + d / SPEED_], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: CAM_EZ});

// Lon/lat -> screen px inside a MapView (for custom overlays).
export const useMap = () => {
  const m = useContext(MapCtx);
  if (!m) throw new Error('useMap / MapArrow / MapPin / MapLabel must sit inside <MapView>');
  return m;
};

// A painted atlas map filling the frame (json from tools/maps/maps.py, imported in the scene:
// import EUROPE from '@project/assets/maps/europe.json'). cam = camera keys {at, lon, lat, zoom, d?}:
// the point (lon, lat) sits at the safe-area centre, zoom 1 = the map just covers the frame; each key
// eases from the previous one over d s (default 1.6). The map always drifts in a little. `labels`
// shows the tool's country and group labels (fading in at labelsAt). children: MapArrow, MapPin, MapLabel.
export const MapView: React.FC<{map: MapData; at: number; out?: number; cam?: {at: number; lon: number; lat: number; zoom?: number; d?: number}[]; labels?: boolean; labelsAt?: number; drift?: number; children?: React.ReactNode}> = ({
  map, at, out, cam, labels = true, labelsAt, drift = 0.008, children,
}) => {
  const t = useT();
  const [o, blur] = leave(t, out, 0.35);
  const [w0, s0, e0, n0] = map.bbox;
  const X = (lon: number) => ((lon - w0) / (e0 - w0)) * map.w;
  const y0 = mercY(n0), y1 = mercY(s0);
  const Y = (lat: number) => ((mercY(lat) - y0) / (y1 - y0)) * map.h;
  const keys = cam?.length ? cam : [{at, lon: (w0 + e0) / 2, lat: (s0 + n0) / 2, zoom: 1}];
  let lon = keys[0].lon, lat = keys[0].lat, zoom = keys[0].zoom ?? 1;
  for (const k of keys.slice(1)) {
    // camera moves ease in AND out (no jolt at the start of a move, smooth hand-over between keys)
    const p = camEase(t, k.at, k.d ?? 1.6);
    lon = lerp(lon, k.lon, p);
    lat = lerp(lat, k.lat, p);
    zoom = lerp(zoom, k.zoom ?? zoom, p);
  }
  zoom *= 1 + drift * Math.max(0, t - at);
  const cover = Math.max(W / map.w, H / map.h);
  const s = cover * zoom;
  const zMax = Math.max(...keys.map((k) => k.zoom ?? 1));
  const base = useMemo(() => cover * zMax * 1.15, [cover, zMax]);
  const cx = X(lon), cy = Y(lat);
  const xy = (lo: number, la: number): [number, number] => [CX + (X(lo) - cx) * s, CY + (Y(la) - cy) * s];
  const proj = useMemo(() => ({xy, s, map}), [lon, lat, s, map]);
  if (t < at - 0.05 || o <= 0) return null;
  const lp = labelsAt === undefined ? 1 : ease(t, labelsAt, 0.6);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: map.colors?.sea ?? '#a9d2e0', opacity: o, filter: blurF(blur)}}>
      {/* drawn once at a fixed size (sharp at the deepest zoom) and moved with a GPU transform: resizing the
          big SVG every frame re-rasterised it and made the map judder */}
      <Img src={staticFile(map.src)} style={{position: 'absolute', left: 0, top: 0, width: map.w * base, height: map.h * base, maxWidth: 'none',
        transformOrigin: '0 0', transform: `translate3d(${CX - cx * s}px, ${CY - cy * s}px, 0) scale(${s / base})`, willChange: 'transform'}} />
      {/* printed-paper feel: fine grain and a soft vignette */}
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: 0.16, mixBlendMode: 'multiply'}}>
        <filter id="map-grain"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves={2} seed={4} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="100%" height="100%" filter="url(#map-grain)" />
      </svg>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 90% 80% at 50% 50%, transparent 60%, rgba(20,30,35,0.28) 100%)'}} />
      <MapCtx.Provider value={proj}>
        {labels && lp > 0 && (map.labels ?? []).map((l, i) => {
          const [x, y] = xy(l.lon, l.lat);
          if (x < -400 * U || x > W + 400 * U || y < -100 * U || y > H + 100 * U) return null;
          const size = (l.group ? 44 : l.rank <= 2 ? 34 : 30) * U * Math.min(1.5, Math.sqrt(zoom));
          return (
            <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', whiteSpace: 'nowrap', opacity: lp,
              font: `${l.group ? 800 : 700} ${size}px ${FONT}`, letterSpacing: l.group ? '0.5em' : '0.18em', textTransform: 'uppercase',
              color: l.group ? 'rgba(70,14,12,0.62)' : 'rgba(22,32,30,0.62)'}}>{l.text}</div>
          );
        })}
        {children}
      </MapCtx.Provider>
    </AbsoluteFill>
  );
};

// A thick translucent campaign arrow across the map from `from` [lon, lat] to `to`, drawing itself over
// d s from `at`, with white chevrons streaming along it toward the head. bend = curve (-0.6..0.6).
// width = px; color defaults to the style's dark-blue arrow (use C.accent for the subject side).
export const MapArrow: React.FC<{from: [number, number]; to: [number, number]; at: number; out?: number; d?: number; bend?: number; width?: number; color?: string; chevrons?: boolean}> = ({
  from, to, at, out, d = 1.4, bend = 0.18, width = 54, color, chevrons = true,
}) => {
  const t = useT();
  const {xy} = useMap();
  const p = ease(t, at, d);
  const [o] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const [x1, y1] = xy(from[0], from[1]);
  const [x2, y2] = xy(to[0], to[1]);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
  const qx = mx - dy * bend, qy = my + dx * bend;
  const at_ = (u: number) => [(1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * qx + u * u * x2, (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * qy + u * u * y2];
  const tan = (u: number) => Math.atan2(2 * (1 - u) * (qy - y1) + 2 * u * (y2 - qy), 2 * (1 - u) * (qx - x1) + 2 * u * (x2 - qx));
  const wpx = width * U, head = wpx * 1.9;
  const len = Math.hypot(dx, dy);
  const endU = Math.max(0, p - head / Math.max(len, 1) * 0.7);
  const pts: string[] = [];
  for (let k = 0; k <= 40; k++) {
    const [x, y] = at_((endU * k) / 40);
    pts.push(`${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const [hx, hy] = at_(p);
  const a = tan(p);
  const tri = `M${hx + Math.cos(a) * head * 0.35},${hy + Math.sin(a) * head * 0.35} L${hx - Math.cos(a) * head * 0.65 + Math.cos(a + Math.PI / 2) * head * 0.55},${hy - Math.sin(a) * head * 0.65 + Math.sin(a + Math.PI / 2) * head * 0.55} L${hx - Math.cos(a) * head * 0.65 - Math.cos(a + Math.PI / 2) * head * 0.55},${hy - Math.sin(a) * head * 0.65 - Math.sin(a + Math.PI / 2) * head * 0.55} Z`;
  const c = color ?? D.arrow;
  const chev: React.ReactNode[] = [];
  if (chevrons && endU > 0.05) {
    const spacing = (wpx * 1.6) / Math.max(len, 1);
    const shift = ((t - at) * 0.6 * (wpx * 4)) / Math.max(len, 1);
    for (let u = (shift % spacing); u < endU - spacing * 0.3; u += spacing) {
      const [cx, cy] = at_(u);
      const aa = (tan(u) * 180) / Math.PI;
      chev.push(<path key={u.toFixed(4)} d={`M${-wpx * 0.18},${-wpx * 0.28} L${wpx * 0.14},0 L${-wpx * 0.18},${wpx * 0.28}`} transform={`translate(${cx},${cy}) rotate(${aa})`}
        stroke="#ffffff" strokeWidth={wpx * 0.13} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />);
    }
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: o, pointerEvents: 'none'}}>
      <path d={pts.join(' ')} stroke={c} strokeWidth={wpx} fill="none" strokeLinecap="butt" />
      <path d={tri} fill={c} />
      {chev}
    </svg>
  );
};

// A place on the map: a dot (ring + core) and its name, popping in at `at`. side = where the name sits.
export const MapPin: React.FC<{lon: number; lat: number; at: number; out?: number; text?: string; side?: 'right' | 'left' | 'top' | 'bottom'; color?: string; size?: number}> = ({
  lon, lat, at, out, text, side = 'right', color, size = 36,
}) => {
  const t = useT();
  const {xy} = useMap();
  const p = pop(t, at);
  const [o] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const [x, y] = xy(lon, lat);
  const r = 13 * U * p;
  const c = color ?? C.accent;
  const off = 26 * U;
  const pos: React.CSSProperties = side === 'right' ? {left: x + off, top: y, transform: 'translateY(-50%)'}
    : side === 'left' ? {left: x - off, top: y, transform: 'translate(-100%,-50%)'}
      : side === 'top' ? {left: x, top: y - off, transform: 'translate(-50%,-100%)'} : {left: x, top: y + off, transform: 'translateX(-50%)'};
  return (
    <div style={{position: 'absolute', inset: 0, opacity: o}}>
      <div style={{position: 'absolute', left: x - r * 1.9, top: y - r * 1.9, width: r * 3.8, height: r * 3.8, borderRadius: '50%', border: `${3 * U}px solid ${c}`, opacity: 0.7}} />
      <div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: c, boxShadow: `0 0 0 ${3 * U}px #fff`}} />
      {text && (
        <div style={{position: 'absolute', ...pos, whiteSpace: 'nowrap', font: `800 ${size * U}px ${FONT}`, color: D.ink, opacity: clamp01(p),
          textShadow: '0 0 6px rgba(255,255,255,0.9), 0 0 2px rgba(255,255,255,0.9)'}}>{text}</div>
      )}
    </div>
  );
};

// Extra spaced-caps text on the map (a sea, a region, a front), fading in at `at`.
export const MapLabel: React.FC<{lon: number; lat: number; text: string; at: number; out?: number; size?: number; color?: string; rotate?: number; spacing?: number}> = ({
  lon, lat, text, at, out, size = 40, color, rotate = 0, spacing = 0.35,
}) => {
  const t = useT();
  const {xy} = useMap();
  const p = ease(t, at, 0.6);
  const [o] = leave(t, out);
  if (p <= 0 || o <= 0) return null;
  const [x, y] = xy(lon, lat);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rotate}deg)`, whiteSpace: 'nowrap', opacity: p * o,
      font: `800 ${size * U}px ${FONT}`, letterSpacing: `${spacing}em`, textTransform: 'uppercase', color: color ?? 'rgba(22,32,30,0.72)'}}>{text}</div>
  );
};
