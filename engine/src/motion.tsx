// Motion kit: kinetic captions, logo bubbles, connectors, tiles, image cards and transitions,
// modelled on the clean-light reference (styles/clean-light/reference). Works in any style; it uses
// only the semantic colours. Import in scenes from '@rk/motion'.
//
// Sizes are given for a 1080 px short side and scaled by U, so the same numbers work on every aspect.
import React, {useMemo} from 'react';
import {Easing, Img, interpolate, interpolateColors, spring, staticFile} from 'remotion';
import {C, DISPLAY, FONT, FPS, H, STYLE, SA, W} from './theme';
import {TechIcon, clamp01, ease, useT} from './lib';
import {WORDS} from '@gen/words';

export const U = Math.min(W, H) / 1080;
export const SHADOW: string = STYLE.card?.shadow ?? '0 24px 44px -12px rgba(0,0,0,0.28), 0 6px 14px rgba(0,0,0,0.08)';
export const SHADOW_BIG: string = STYLE.card?.shadowBig ?? '0 40px 70px -18px rgba(0,0,0,0.35), 0 10px 22px rgba(0,0,0,0.10)';

// springy 0 -> ~1.1 -> 1 scale for things that pop in (lower damping = more overshoot)
export const overshoot = (t: number, a: number, damping = 10) =>
  t < a ? 0 : spring({frame: (t - a) * FPS, fps: FPS, config: {damping, stiffness: 180, mass: 0.6}});

// ---------------------------------------------------------------- kinetic captions

const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
type Tok = {text: string; bold: boolean; t: number};

// Splits `text` into words and finds when each one is spoken, starting at `at` (a cue()).
// *stars* mark bold key words: "the *things* that used to *require*". Words the voice-over says
// differently (numbers, symbols) get an estimated time right after the previous word.
export const timedWords = (text: string, at: number): Tok[] => {
  let i = WORDS.findIndex(([s]) => s >= at - 0.03);
  if (i < 0) i = WORDS.length;
  let last = at - 0.22;
  let bold = false;
  return text.split(/\s+/).filter(Boolean).map((raw) => {
    let s = raw;
    let b = bold;
    if (s.startsWith('*')) {
      b = bold = true;
      s = s.slice(1);
    }
    if (/\*[.,!?:;"')]*$/.test(s)) {
      bold = false;
      s = s.replace(/\*([.,!?:;"')]*)$/, '$1');
    }
    const n = norm(s);
    let t = last + 0.22;
    for (let k = i; k < Math.min(i + 5, WORDS.length); k++) {
      if (norm(WORDS[k][2]) === n) {
        t = WORDS[k][0];
        i = k + 1;
        break;
      }
    }
    last = t;
    return {text: s, bold: b, t};
  });
};

// The style's main text. Every word appears exactly when it is spoken: it arrives light grey and a
// little low, then darkens and settles into place (~0.3 s). Bold key words are heavier and a bit
// bigger. Lines are laid out for the whole sentence from the start, so nothing jumps while it builds.
// `out`: time the sentence leaves (fades to light grey and away).
// `swoosh`: a word of the text (usually the bold key word). A pen-flick underline draws under it and
// the few words before it (up to ~14 letters) while they are spoken, then retracts as the key word lands.
export const KineticText: React.FC<{
  text: string; at: number; out?: number; size?: number; w?: number; align?: 'center' | 'left'; color?: string; swoosh?: string;
}> = ({text, at, out, size = 80, w = SA.w * 0.9, align = 'center', color = C.text, swoosh}) => {
  const t = useT();
  const toks = useMemo(() => timedWords(text, at), [text, at]);
  const swIdx = swoosh ? toks.findIndex((k) => norm(k.text) === norm(swoosh)) : -1;
  const groups = useMemo(() => {
    const out: number[][] = [];
    // the key word plus the words before it, up to ~14 letters, so the underlined group still fits on one line
    let s0 = swIdx;
    while (s0 > 0 && swIdx - s0 < 3 && toks.slice(s0 - 1, swIdx + 1).reduce((n, k) => n + k.text.length + 1, 0) <= 15) s0--;
    toks.forEach((_, i) => {
      if (i > s0 && i <= swIdx) out[out.length - 1].push(i);
      else out.push([i]);
    });
    return out;
  }, [toks, swIdx]);
  const gone = out !== undefined ? ease(t, out, 0.3) : 0;
  if (gone >= 1 || t < toks[0].t - 0.05) return null;
  return (
    <div style={{width: w, textAlign: align, font: `400 ${size * U}px ${DISPLAY}`, lineHeight: 1.16, letterSpacing: '-0.02em', color}}>
      {groups.map((g, gi) => {
        const spans = g.map((i) => {
          const k = toks[i];
          const p = ease(t, k.t - 0.03, 0.32);
          const col = interpolateColors(gone, [0, 1], [interpolateColors(p, [0, 1], [C.muted, color]), C.dim]);
          return (
            <React.Fragment key={i}>
              {i > g[0] && ' '}
              <span style={{display: 'inline-block', color: col, opacity: clamp01(p * 3) * (1 - gone), fontWeight: k.bold ? 800 : 400,
                fontSize: k.bold ? '1.1em' : undefined, transform: `translateY(${(1 - p) * 0.18}em)`}}>
                {k.text}
              </span>
            </React.Fragment>
          );
        });
        const sw = g.length > 1 || g[0] === swIdx;
        return (
          <React.Fragment key={`g${gi}`}>
            {gi > 0 && ' '}
            {sw && swIdx >= 0 ? (
              <span style={{display: 'inline-block', position: 'relative', whiteSpace: 'nowrap'}}>
                {spans}
                <span style={{position: 'absolute', left: '-2%', right: '-2%', top: '96%'}}>
                  <SwooshFill at={toks[g[0]].t} key_t={toks[swIdx].t} />
                </span>
              </span>
            ) : spans}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// Pen-flick underline: a thin curved stroke draws in left to right under a phrase, then its tail
// follows and it vanishes (about `dur` s). Place it just under the words, ending at the key word.
export const Swoosh: React.FC<{at: number; w: number; dur?: number; color?: string}> = ({at, w, dur = 0.8, color = C.text}) => {
  const t = useT();
  const head = ease(t, at, dur * 0.5);
  const tail = ease(t, at + dur * 0.45, dur * 0.55);
  if (head <= 0 || tail >= 1) return null;
  const h = Math.max(14, w * 0.06);
  return (
    <svg width={w} height={h * 1.5} style={{overflow: 'visible', display: 'block'}}>
      <path d={`M4,4 Q${w * 0.5},${h * 1.4} ${w - 4},${h * 0.3}`} fill="none" stroke={color} strokeWidth={4.5 * U} strokeLinecap="round"
        pathLength={1} strokeDasharray={`${Math.max(0.001, head - tail)} 2`} strokeDashoffset={-tail} />
    </svg>
  );
};

// Swoosh that fills its container's width (used inside KineticText).
const SwooshFill: React.FC<{at: number; key_t: number}> = ({at, key_t}) => {
  const t = useT();
  const head = clamp01((t - at) / Math.max(0.3, key_t + 0.25 - at)); // follows the voice, reaches the end as the key word lands
  const tail = ease(t, key_t + 0.2, 0.45);
  if (head <= 0 || tail >= 1) return null;
  return (
    <svg width="100%" height={22 * U} viewBox="0 0 100 10" preserveAspectRatio="none"
      style={{display: 'block', overflow: 'visible', clipPath: `inset(-50% ${(1 - head) * 100}% -50% ${tail * 100}%)`}}>
      <path d="M1,2 Q50,12 99,3" fill="none" stroke={C.text} strokeWidth={4.5 * U} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
};

// ---------------------------------------------------------------- objects

// Round white bubble with a soft shadow, holding a real logo (`name`, see icons.py) or anything else.
// Pops in at `at` with an overshoot. `dark` = the near-black hub version for the central product.
export const Bubble: React.FC<{at: number; size?: number; name?: string; dark?: boolean; out?: number; children?: React.ReactNode}> = ({
  at, size = 170, name, dark, out, children,
}) => {
  const t = useT();
  const s = overshoot(t, at);
  const o = out !== undefined ? 1 - ease(t, out, 0.25) : 1;
  if (s <= 0.001 || o <= 0) return null;
  const px = size * U;
  return (
    <div style={{width: px, height: px, borderRadius: '50%', background: dark ? '#10131a' : '#ffffff', boxShadow: SHADOW,
      display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${s * (0.7 + 0.3 * o)})`, opacity: o}}>
      {name ? <TechIcon name={name} size={px * 0.5} /> : children}
    </div>
  );
};

// Thin dark line that draws itself from (x1,y1) to (x2,y2), optionally with one right-angle elbow
// ('hv' = horizontal then vertical). Absolute frame coordinates. Render connectors *before* the
// bubbles they join, so the bubbles sit on top of the line ends.
export const Connector: React.FC<{at: number; x1: number; y1: number; x2: number; y2: number; elbow?: 'hv' | 'vh'; dur?: number; color?: string}> = ({
  at, x1, y1, x2, y2, elbow, dur = 0.35, color = C.sub,
}) => {
  const t = useT();
  const p = ease(t, at, dur);
  if (p <= 0) return null;
  const d = elbow === 'hv' ? `M${x1},${y1} L${x2},${y1} L${x2},${y2}` : elbow === 'vh' ? `M${x1},${y1} L${x1},${y2} L${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`;
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}>
      <path d={d} fill="none" stroke={color} strokeWidth={3.5 * U} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

// Rounded label tile (logo/icon + text) with a soft shadow. Slides in from `from` with a small settle.
// `dark` = charcoal tile with light text (product/model cards).
export const Tile: React.FC<{
  at: number; label?: string; name?: string; icon?: React.ReactNode; dark?: boolean; from?: 'below' | 'right' | 'left' | 'pop';
  size?: number; w?: number; h?: number; out?: number; children?: React.ReactNode;
}> = ({at, label, name, icon, dark, from = 'below', size = 62, w, h, out, children}) => {
  const t = useT();
  const p = overshoot(t, at, 14);
  const o = out !== undefined ? 1 - ease(t, out, 0.25) : 1;
  const fs = size * U; // before it arrives it still takes its space (invisible), so groups never jump
  const dx = from === 'right' ? (1 - p) * 200 * U : from === 'left' ? -(1 - p) * 200 * U : 0;
  const dy = from === 'below' ? (1 - p) * 50 * U : 0;
  const sc = from === 'pop' ? p : 1;
  return (
    <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: fs * 0.35, width: w && w * U, height: h && h * U,
      padding: `${fs * 0.34}px ${fs * 0.55}px`, boxSizing: 'border-box', borderRadius: 18 * U, background: dark ? '#262a31' : '#ffffff',
      color: dark ? '#f4f4f4' : C.text, boxShadow: SHADOW, font: `600 ${fs}px ${FONT}`, letterSpacing: '-0.01em', whiteSpace: 'nowrap',
      opacity: clamp01(p * 2) * o, transform: `translate(${dx}px, ${dy}px) scale(${sc})`}}>
      {name && <TechIcon name={name} size={fs * 1.05} />}
      {icon}
      {label}
      {children}
    </div>
  );
};

// A screenshot or photo as a floating card: rounded, big soft shadow, slow push-in while it stays.
// src: a file in projects/<slug>/assets/ (or a URL). Give w (and h to crop; fit 'contain' letterboxes on black).
export const ImageCard: React.FC<{
  src: string; at: number; w: number; h?: number; from?: 'below' | 'right' | 'left' | 'scale'; fit?: 'cover' | 'contain'; out?: number; radius?: number;
}> = ({src, at, w, h, from = 'scale', fit = 'cover', out, radius = 26}) => {
  const t = useT();
  const p = overshoot(t, at, 16);
  const o = out !== undefined ? 1 - ease(t, out, 0.3) : 1;
  if (p <= 0.001 || o <= 0) return null;
  const push = 1 + 0.05 * clamp01((t - at) / 6);
  const dx = from === 'right' ? (1 - p) * 260 * U : from === 'left' ? -(1 - p) * 260 * U : 0;
  const dy = from === 'below' ? (1 - p) * 120 * U : 0;
  const sc = (from === 'scale' ? 0.86 + 0.14 * p : 1) * push;
  return (
    <div style={{width: w * U, height: h && h * U, borderRadius: radius * U, overflow: 'hidden', boxShadow: SHADOW_BIG, background: '#000',
      opacity: clamp01(p * 2) * o, transform: `translate(${dx}px, ${dy}px) scale(${sc})`}}>
      <Img src={/^https?:/.test(src) ? src : staticFile(src)} style={{display: 'block', width: '100%', height: h ? '100%' : 'auto', objectFit: fit}} />
    </div>
  );
};

// Four-point star bullet + text; the star pops, the text slides in from the left.
export const Bullet: React.FC<{at: number; text: string; size?: number}> = ({at, text, size = 68}) => {
  const t = useT();
  const s = overshoot(t, at);
  const p = ease(t, at + 0.05, 0.35);
  const fs = size * U; // takes its space before it arrives
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: fs * 0.55, font: `600 ${fs}px ${DISPLAY}`, letterSpacing: '-0.02em', color: C.text, whiteSpace: 'nowrap'}}>
      <svg width={fs * 0.8} height={fs * 0.8} viewBox="0 0 24 24" style={{transform: `scale(${s})`, flex: 'none', opacity: s > 0.001 ? 1 : 0}}>
        <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill={C.text} />
      </svg>
      <span style={{opacity: p, transform: `translateX(${(1 - p) * -30 * U}px)`}}>{text}</span>
    </div>
  );
};

// Faint square grid that fades out at the edges, behind a hero object (name tiles, outro logo).
export const LocalGrid: React.FC<{x: number; y: number; w: number; h: number; at?: number; cell?: number}> = ({x, y, w, h, at = 0, cell = 44}) => {
  const t = useT();
  const o = ease(t, at, 0.5);
  if (o <= 0) return null;
  const line = 'rgba(0,0,0,0.07)';
  const mask = 'radial-gradient(ellipse at center, #000 25%, transparent 70%)';
  return (
    <div style={{position: 'absolute', left: x - (w * U) / 2, top: y - (h * U) / 2, width: w * U, height: h * U, opacity: o,
      backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
      backgroundSize: `${cell * U}px ${cell * U}px`, WebkitMaskImage: mask, maskImage: mask}} />
  );
};

// ---------------------------------------------------------------- transitions

// Wrap a group to blur it away at `at`: blur + fade + slight zoom, with a soft white bloom.
// Use it when a screenshot or photo hands over to the next idea.
export const BlurOut: React.FC<{at: number; dur?: number; children: React.ReactNode}> = ({at, dur = 0.45, children}) => {
  const t = useT();
  const p = ease(t, at, dur);
  if (p >= 1) return null;
  return (
    <div style={{position: 'absolute', inset: 0, filter: p > 0 ? `blur(${p * 30 * U}px)` : undefined, opacity: 1 - p, transform: `scale(${1 + 0.05 * p})`}}>
      {children}
      {p > 0 && <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.9), transparent 60%)', opacity: Math.sin(p * Math.PI)}} />}
    </div>
  );
};

// A soft light-grey panel that glides across the frame right to left with feathered edges. It fully
// covers the frame at its midpoint, so the engine swaps scenes behind it. Engine plays it at every
// scene change when the style sets "transition": {"kind": "wipe"} (centred on the cut).
export const SoftWipe: React.FC<{at: number; dur?: number; color?: string}> = ({at, dur = 1.0, color}) => {
  const t = useT();
  const p = clamp01((t - at) / dur);
  if (p <= 0 || p >= 1) return null;
  const e = Easing.bezier(0.65, 0, 0.35, 1)(p); // smooth in-out, no jerk at the ends
  const col = color ?? STYLE.transition?.color ?? C.dim;
  const feather = W * 0.45;
  const pw = W + 2 * feather;
  const x = interpolate(e, [0, 1], [W, -pw]);
  const f = (feather / pw) * 100;
  return (
    <div style={{position: 'absolute', left: x, top: 0, width: pw, height: H, pointerEvents: 'none',
      background: `linear-gradient(90deg, transparent 0%, ${col} ${f}%, ${col} ${100 - f}%, transparent 100%)`}} />
  );
};

// A thick light-grey ring segment sweeping diagonally across the frame while it rotates; the
// engine plays it at every scene change when the style sets "transition": {"kind": "arc"}.
export const ArcWipe: React.FC<{at: number; dur?: number; color?: string}> = ({at, dur = 0.9, color}) => {
  const t = useT();
  const p = clamp01((t - at) / dur);
  if (p <= 0 || p >= 1) return null;
  const e = Easing.inOut(Easing.cubic)(p);
  const R = Math.max(W, H) * 0.32;
  const cx = interpolate(e, [0, 1], [W * 1.2, -W * 0.2]);
  const cy = interpolate(e, [0, 1], [H * 0.9, H * 0.1]);
  const a2 = (150 * Math.PI) / 180;
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}>
      <g transform={`translate(${cx},${cy}) rotate(${e * 240})`}>
        <path d={`M${R},0 A${R},${R} 0 0 1 ${R * Math.cos(a2)},${R * Math.sin(a2)}`} fill="none"
          stroke={color ?? STYLE.transition?.color ?? C.dim} strokeWidth={R * 0.3} />
      </g>
    </svg>
  );
};
