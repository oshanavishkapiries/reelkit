// Archive kit: the pieces of the archive-mono style (vintage documentary reels): photos whose subject
// breaks out of a frame, taped photos, photo montages, stacked mixed-weight words, typewriter text,
// giant ghost words, pen arrows and pen circles, and the line-sweep transition.
// Import in scenes from '@rk/archive'. Uses only semantic colours; sizes are for a 1080 px short side
// and scaled by U, like the motion kit.
import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Easing, Img, interpolate, interpolateColors, spring, staticFile} from 'remotion';
import {loadFont as loadSign} from '@remotion/google-fonts/MrsSaintDelafield';
import {C, DISPLAY, FONT, FPS, H, STYLE, W} from './theme';
import {clamp01, ease, useT} from './lib';
import {WORDS} from '@gen/words';

export const U = Math.min(W, H) / 1080;
const SIGN = STYLE.bg?.kind === 'archive' ? loadSign('normal', {weights: ['400'], subsets: ['latin']}).fontFamily : 'cursive';
const MONO_PHOTO = STYLE.photo?.mono !== false; // style default: photos turn black and white
// photo.mono = black and white; otherwise photo.filter (a CSS filter, e.g. a sepia tone) unless `color` keeps the original
export const photoFilter = (color?: boolean) => (color ? '' : MONO_PHOTO ? `grayscale(1) contrast(${STYLE.photo?.contrast ?? 1.08})` : STYLE.photo?.filter ?? '');
const src_ = (s: string) => (/^https?:/.test(s) ? s : staticFile(s));
export const SHADOW_DEEP = '0 50px 80px -20px rgba(0,0,0,0.55), 0 16px 30px rgba(0,0,0,0.25)';

// soft settle used by most entrances (shared with the desk kit) (little overshoot, documentary-calm)
export const settle = (t: number, a: number) => (t < a ? 0 : spring({frame: (t - a) * FPS, fps: FPS, config: {damping: 18, stiffness: 120, mass: 0.8}}));

// leaving: blur + fade over ~0.4 s. Returns [opacity, blur px]
export const leave = (t: number, out?: number, d = 0.4): [number, number] => {
  if (out === undefined) return [1, 0];
  const p = ease(t, out, d);
  return [1 - p, p * 22 * U];
};

// ---------------------------------------------------------------- timing helpers

const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

// Spoken time of each word in `words`, matched in order from `at` (a cue()). Words the voice says
// differently (numbers, symbols) get an estimate just after the previous one.
export const timeWords = (words: string[], at: number): number[] => {
  let i = WORDS.findIndex(([s]) => s >= at - 0.03);
  if (i < 0) i = WORDS.length;
  let last = at - 0.22;
  return words.map((w) => {
    const n = norm(w);
    let tt = last + 0.22;
    for (let k = i; k < Math.min(i + 5, WORDS.length); k++) {
      if (norm(WORDS[k][2]) === n) {
        tt = WORDS[k][0];
        i = k + 1;
        break;
      }
    }
    last = tt;
    return tt;
  });
};

// ---------------------------------------------------------------- photos

// The signature look: a grey gradient frame (rect or circle) with the subject cut out of its photo,
// standing in the frame with head and shoulders breaking out above it. src = a background-removed PNG
// (images.py cutout). w/h = the frame in px; `tall` = photo height as a multiple of the frame height
// (1.2-1.45). `dx` shifts the subject sideways (px). Arrives: the frame settles in, the subject rises
// into it 0.12 s later; then a slow push-in while it stays. `out`: blur away.
export const CutoutPhoto: React.FC<{
  src: string; at: number; w?: number; h?: number; frame?: 'rect' | 'circle' | 'none'; tall?: number; dx?: number; out?: number; color?: boolean;
}> = ({src, at, w = 620, h = 720, frame = 'rect', tall = 1.3, dx = 0, out, color}) => {
  const t = useT();
  const f = settle(t, at);
  const r = ease(t, at + 0.12, 0.6);
  const [o, blur] = leave(t, out);
  if (f <= 0.001 || o <= 0) return null;
  const fw = w * U, fh = (frame === 'circle' ? w : h) * U;
  const push = 1 + 0.05 * clamp01((t - at) / 7);
  const frameBg = `linear-gradient(180deg, ${STYLE.photo?.frameTop ?? '#5a5a5a'} 0%, ${STYLE.photo?.frameBottom ?? '#a9a9a9'} 100%)`;
  return (
    <div style={{position: 'relative', width: fw, height: fh, opacity: clamp01(f * 1.6) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `scale(${(0.92 + 0.08 * f) * push})`}}>
      {frame !== 'none' && (
        <div style={{position: 'absolute', inset: 0, background: frameBg, borderRadius: frame === 'circle' ? '50%' : 0, boxShadow: SHADOW_DEEP}} />
      )}
      <div style={{position: 'absolute', left: '-50%', right: '-50%', bottom: 0, height: fh * tall, display: 'flex', justifyContent: 'center',
        alignItems: 'flex-end', transform: `translate(${dx * U}px, ${(1 - r) * 70 * U}px)`, opacity: clamp01(r * 1.5)}}>
        <Img src={src_(src)} style={{display: 'block', height: '100%', width: 'auto', maxWidth: '100%', objectFit: 'contain', objectPosition: 'bottom',
          filter: `${photoFilter(color)} drop-shadow(0 ${30 * U}px ${36 * U}px rgba(0,0,0,0.45))`}} />
      </div>
    </div>
  );
};

// Two dark strips of tape across the top corners.
const Tape: React.FC<{w: number}> = ({w}) => {
  const tw = Math.max(150 * U, w * 0.32), th = 58 * U;
  const strip = (left: boolean): React.CSSProperties => ({
    position: 'absolute', top: -th * 0.15, [left ? 'left' : 'right']: -tw * 0.22, width: tw, height: th,
    transform: `rotate(${left ? -38 : 38}deg)`, background: 'linear-gradient(180deg, rgba(48,48,48,0.94), rgba(28,28,28,0.94))',
    boxShadow: '0 4px 8px rgba(0,0,0,0.35)', clipPath: 'polygon(2% 0, 98% 4%, 100% 96%, 0 100%)',
  });
  return (
    <>
      <div style={strip(true)} />
      <div style={strip(false)} />
    </>
  );
};

// A photo taped to the page: dark tape on the two top corners, deep shadow, optional handwritten
// signature across the bottom (`sign`). Drops in with a small rotation settle (`cut` = appears at
// once, for montages). Push-in while it stays.
export const TapedPhoto: React.FC<{
  src: string; at: number; w?: number; h?: number; rotate?: number; sign?: string; out?: number; cut?: boolean; color?: boolean; pos?: string;
  children?: React.ReactNode;
}> = ({src, at, w = 700, h = 880, rotate = 0, sign, out, cut, color, pos = 'center 25%', children}) => {
  const t = useT();
  const p = cut ? (t >= at ? 1 : 0) : settle(t, at);
  const [o, blur] = leave(t, out);
  if (p <= 0.001 || o <= 0) return null;
  const pw = w * U, ph = h * U;
  const push = 1 + 0.04 * clamp01((t - at) / 6);
  return (
    <div style={{position: 'relative', width: pw, height: ph, opacity: clamp01(p * 2) * o, filter: blur ? `blur(${blur}px)` : undefined,
      transform: `translateY(${(1 - p) * -40 * U}px) rotate(${rotate + (1 - p) * 4}deg) scale(${(1.06 - 0.06 * p) * push})`}}>
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#1a1a1a', boxShadow: SHADOW_DEEP}}>
        <Img src={src_(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: photoFilter(color)}} />
        {children}
        {sign && (
          <div style={{position: 'absolute', left: '6%', bottom: '2%', font: `400 ${86 * U}px ${SIGN}`, color: '#111', whiteSpace: 'nowrap',
            textShadow: '0 0 6px rgba(255,255,255,0.65)', transform: 'rotate(-3deg)'}}>{sign}</div>
        )}
      </div>
      <Tape w={pw} />
    </div>
  );
};

// Rapid photo montage: each item replaces the one before it with a hard cut, on its own cue.
// All share one taped frame; text laid over them goes in `children` (drawn on top of every photo), over a
// dark gradient at the bottom (`scrim`, on by default) so light text stays readable on bright photos.
export const Montage: React.FC<{
  items: {src: string; at: number; pos?: string; color?: boolean}[]; w?: number; h?: number; sign?: string; out?: number; scrim?: boolean;
  children?: React.ReactNode;
}> = ({items, w = 700, h = 880, sign, out, scrim = true, children}) => {
  const t = useT();
  let cur = -1;
  items.forEach((it, i) => {
    if (t >= it.at) cur = i;
  });
  if (cur < 0) return null;
  const it = items[cur];
  return (
    <TapedPhoto key={cur} src={it.src} at={it.at} cut={cur > 0} w={w} h={h} sign={sign} out={out} pos={it.pos} color={it.color}>
      {children && (
        <div style={{position: 'absolute', inset: 0}}>
          {scrim && <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 30%, rgba(0,0,0,0.62) 78%, rgba(0,0,0,0.7) 100%)'}} />}
          {children}
        </div>
      )}
    </TapedPhoto>
  );
};

// ---------------------------------------------------------------- words

type Tok = {text: string; kind: 'plain' | 'bold' | 'huge' | 'box' | 'cond'; line: number};
const parseStack = (markup: string): Tok[] => {
  const out: Tok[] = [];
  markup.split('/').forEach((line, li) => {
    const re = /\[([^\]]+)\]|\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_|(\S+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m[1]) out.push({text: m[1], kind: 'box', line: li});
      else if (m[2]) out.push({text: m[2], kind: 'huge', line: li});
      else if (m[3]) out.push({text: m[3], kind: 'bold', line: li});
      else if (m[4]) out.push({text: m[4], kind: 'cond', line: li});
      else out.push({text: m[5], kind: 'plain', line: li});
    }
  });
  return out;
};
const KIND = {
  plain: {s: 0.55, w: 400, font: 'display'}, bold: {s: 1.0, w: 800, font: 'display'}, huge: {s: 1.55, w: 800, font: 'display'},
  box: {s: 0.5, w: 400, font: 'display'}, cond: {s: 0.95, w: 700, font: 'ui'},
} as const;

// The style's main text: a few spoken words stacked in lines of very different sizes, e.g.
//   markup="[a genius] / *wasn't* / at **first**"
// "/" starts a new line. plain = small light; *bold* = big heavy; **huge** = the punch word;
// [box] = small on a grey label; _cond_ = condensed bold (second voice). A group in brackets/stars may
// hold several words. Each word stamps in when it is spoken (fades from pale, scales down from 1.12,
// unblurs). `size` = the bold size in px (90-130). `out`: the block blurs away. `light`: white text,
// for words laid over a dark photo.
export const WordStack: React.FC<{
  markup: string; at: number; out?: number; size?: number; align?: 'left' | 'center' | 'right'; indent?: number[]; color?: string; light?: boolean;
}> = ({markup, at, out, size = 112, align = 'left', indent = [], color: color0, light}) => {
  const color = color0 ?? (light ? '#f4f4f4' : C.text);
  const sub = light ? '#e6e6e6' : C.sub;
  const from = light ? 'rgba(255,255,255,0.25)' : C.dim;
  const t = useT();
  const toks = useMemo(() => parseStack(markup), [markup]);
  const times = useMemo(() => {
    const flat = toks.flatMap((k) => k.text.split(/\s+/));
    const ts = timeWords(flat, at);
    let n = 0;
    return toks.map((k) => {
      const first = ts[n];
      n += k.text.split(/\s+/).length;
      return first;
    });
  }, [toks, at]);
  const [o, blur] = leave(t, out);
  if (o <= 0 || t < times[0] - 0.1) return null;
  const lines = Math.max(...toks.map((k) => k.line)) + 1;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center',
      opacity: o, filter: blur ? `blur(${blur}px)` : undefined}}>
      {Array.from({length: lines}, (_, li) => (
        <div key={li} style={{display: 'flex', alignItems: 'baseline', gap: size * U * 0.18, whiteSpace: 'nowrap', marginLeft: (indent[li] ?? 0) * U,
          lineHeight: 0.98}}>
          {toks.map((k, i) => {
            if (k.line !== li) return null;
            const K = KIND[k.kind];
            const p = ease(t, times[i] - 0.04, 0.32);
            const col = interpolateColors(p, [0, 1], [from, k.kind === 'plain' || k.kind === 'box' ? sub : color]);
            const word = (
              <span style={{display: 'inline-block', font: `${K.w} ${size * K.s * U}px ${K.font === 'ui' ? FONT : DISPLAY}`,
                letterSpacing: k.kind === 'cond' ? '-0.01em' : '-0.025em', color: col, opacity: clamp01(p * 2.5),
                textShadow: light ? '0 2px 14px rgba(0,0,0,0.55)' : undefined,
                transform: `scale(${1.12 - 0.12 * p})`, transformOrigin: 'left bottom', filter: p < 1 ? `blur(${(1 - p) * 5 * U}px)` : undefined}}>
                {k.text}
              </span>
            );
            return k.kind === 'box' ? (
              <span key={i} style={{display: 'inline-block', padding: `${2 * U}px ${12 * U}px`, background: `rgba(0,0,0,${0.13 * clamp01(p * 2)})`,
                borderRadius: 4 * U}}>{word}</span>
            ) : <React.Fragment key={i}>{word}</React.Fragment>;
          })}
        </div>
      ))}
    </div>
  );
};

// Typewriter text: each word types out letter by letter while it is spoken, with a blinking cursor.
// The full line is laid out from the start (unrevealed letters are invisible), so nothing shifts.
// `accent`: words drawn in the accent colour (e.g. accent={['improved']}).
export const TypeText: React.FC<{text: string; at: number; out?: number; size?: number; weight?: number; color?: string; cursor?: boolean; thin?: boolean; accent?: string[]}> = ({
  text, at, out, size = 64, weight = 700, color = C.text, cursor = true, thin, accent,
}) => {
  const t = useT();
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const times = useMemo(() => timeWords(words, at), [words, at]);
  const [o, blur] = leave(t, out);
  if (o <= 0 || t < times[0] - 0.05) return null;
  let shown = 0;
  let typing = false;
  let total = 0;
  words.forEach((w, i) => {
    const len = w.length + (i ? 1 : 0);
    const dur = Math.min(0.32, Math.max(0.12, (times[i + 1] ?? times[i] + 0.4) - times[i] - 0.04));
    const k = clamp01((t - times[i]) / dur);
    if (k > 0 && k < 1) typing = true;
    shown += k >= 1 ? len : Math.floor(k * len);
    total += len;
  });
  const full = words.join(' ');
  const blink = typing || Math.floor(t * 2.2) % 2 === 0;
  return (
    <div style={{font: `${thin ? 300 : weight} ${size * U}px ${DISPLAY}`, color, whiteSpace: 'nowrap', opacity: o, filter: blur ? `blur(${blur}px)` : undefined,
      letterSpacing: '-0.01em'}}>
      {accent?.length ? (
        <span>{(() => {
          let pos = 0;
          return words.map((w, i) => {
            const seg = (i ? ' ' : '') + w;
            const vis = seg.slice(0, Math.max(0, shown - pos));
            pos += seg.length;
            const hit = accent.some((a) => norm(a) === norm(w));
            return <span key={i} style={hit ? {color: C.accent} : undefined}>{vis}</span>;
          });
        })()}</span>
      ) : <span>{full.slice(0, shown)}</span>}
      {cursor && shown < total + 1 && (
        <span style={{display: 'inline-block', width: 0, borderLeft: `${Math.max(3, 4 * U)}px solid ${color}`, height: '0.95em', verticalAlign: '-0.12em',
          marginLeft: 2 * U, opacity: blink ? 1 : 0}} />
      )}
      <span style={{visibility: 'hidden'}}>{full.slice(shown)}</span>
    </div>
  );
};

// A giant faded word behind everything (e.g. "BUT" on a turn in the story). It fades in and drifts
// slowly sideways. Place it first in the scene so it sits under the rest; let it run off the frame.
export const GhostWord: React.FC<{text: string; at: number; out?: number; size?: number; opacity?: number}> = ({text, at, out, size = 700, opacity = 0.13}) => {
  const t = useT();
  const p = ease(t, at - 0.1, 0.7);
  const [o] = leave(t, out, 0.5);
  if (p <= 0 || o <= 0) return null;
  return (
    <div style={{font: `800 ${size * U}px ${DISPLAY}`, color: C.text, opacity: p * o * opacity, whiteSpace: 'nowrap', letterSpacing: '-0.04em',
      transform: `translateX(${-(t - at) * 14 * U}px) scale(${1.04 - 0.04 * p})`, lineHeight: 0.8}}>
      {text}
    </div>
  );
};

// ---------------------------------------------------------------- pen marks

// Thin curved pen arrow that draws itself from (x1,y1) to (x2,y2) (absolute frame px). `bend` curves it
// (-0.6..0.6; sign = side). The head flicks on at the end.
export const PenArrow: React.FC<{at: number; x1: number; y1: number; x2: number; y2: number; bend?: number; dur?: number; color?: string; sw?: number}> = ({
  at, x1, y1, x2, y2, bend = 0.35, dur = 0.5, color = C.sub, sw = 4,
}) => {
  const t = useT();
  const p = ease(t, at, dur);
  if (p <= 0) return null;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * bend, cy = my + dx * bend;
  const ang = Math.atan2(y2 - cy, x2 - cx), L = 26 * U, hp = clamp01((p - 0.75) / 0.25);
  const head = (s: number) => `M${x2},${y2} L${x2 - L * hp * Math.cos(ang + s * 0.55)},${y2 - L * hp * Math.sin(ang + s * 0.55)}`;
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}>
      <path d={`M${x1},${y1} Q${cx},${cy} ${x2},${y2}`} fill="none" stroke={color} strokeWidth={sw * U} strokeLinecap="round"
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      {hp > 0 && <path d={`${head(1)} ${head(-1)}`} fill="none" stroke={color} strokeWidth={sw * U} strokeLinecap="round" />}
    </svg>
  );
};

// measures children once laid out
const useBox = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [b, setB] = useState<{w: number; h: number} | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (!b || b.w !== el.offsetWidth || b.h !== el.offsetHeight)) setB({w: el.offsetWidth, h: el.offsetHeight});
  });
  return [ref, b] as const;
};

// A quick pen loop around its children: one thin oval, drawn on from `at`, starting with a flick at
// the top left and overshooting a little, like a hand circling a word on paper. `out`: blurs away
// (give the circled WordStack the same `out`).
export const PenCircle: React.FC<{at: number; out?: number; pad?: number; color?: string; sw?: number; dur?: number; children: React.ReactNode}> = ({
  at, out, pad = 26, color = C.sub, sw = 4, dur = 0.55, children,
}) => {
  const t = useT();
  const [o, blur] = leave(t, out);
  const [ref, b] = useBox();
  const d = useMemo(() => {
    if (!b) return '';
    const rx = b.w / 2 + pad * U, ry = b.h / 2 + pad * 0.7 * U, cx = b.w / 2, cy = b.h / 2;
    const pts: string[] = [`M${cx - rx * 1.05},${cy - ry * 1.9}`]; // the flick in from above-left
    for (let k = 0; k <= 64; k++) {
      const u = k / 64;
      const a = Math.PI * 1.18 - u * Math.PI * 2.2; // a bit more than a full turn
      const grow = 1 + 0.07 * u;
      pts.push(`L${cx + Math.cos(a) * rx * grow},${cy - Math.sin(a) * ry * grow}`);
    }
    return pts.join(' ');
  }, [b?.w, b?.h, pad]);
  const p = ease(t, at, dur);
  return (
    <div ref={ref} style={{position: 'relative', display: 'inline-block'}}>
      {children}
      {b && p > 0 && (
        <svg width={b.w} height={b.h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', opacity: o,
          filter: blur ? `blur(${blur}px)` : undefined}}>
          <path d={d} fill="none" stroke={color} strokeWidth={sw * U} strokeLinecap="round" strokeLinejoin="round"
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
        </svg>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- transitions

// A thin dark line that swings across the frame on a diagonal (the engine plays it at every scene change
// when the style sets "transition": {"kind": "blur"}; scenes may also use it inside a scene).
export const LineSweep: React.FC<{at: number; dur?: number; color?: string}> = ({at, dur = 0.7, color}) => {
  const t = useT();
  const p = clamp01((t - at) / dur);
  if (p <= 0 || p >= 1) return null;
  const e = Easing.inOut(Easing.cubic)(p);
  const x = interpolate(e, [0, 1], [W * 1.25, -W * 0.25]);
  const len = Math.hypot(W, H) * 1.2;
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}>
      <line x1={x - len * 0.25} y1={H + 40} x2={x + len * 0.25} y2={-40} stroke={color ?? C.sub} strokeWidth={3 * U}
        opacity={Math.sin(p * Math.PI) * 0.8} strokeLinecap="round" />
    </svg>
  );
};
