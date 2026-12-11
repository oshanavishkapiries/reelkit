import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, Audio, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {LucideIcon} from 'lucide-react';
import rough from 'roughjs';
import * as SI from 'simple-icons';
import {C, DISPLAY, FONT, FPS, FS, H, HS, MONO, RF, SOUND, STYLE, W} from './theme';
import {WORDS} from '@gen/words';
import {ArchivePaper} from './archive-bg';
import {DeskBg} from './desk-bg';

// ---------------------------------------------------------------- time helpers

// absolute time in seconds
export const useT = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return f / fps;
};

const EZ = Easing.bezier(0.22, 1, 0.36, 1);
const SPEED = STYLE.motion?.speed ?? 1; // style-wide motion tempo: >1 snappier, <1 calmer
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
// 0 -> 1 ease starting at a, lasting d seconds
export const ease = (t: number, a: number, d = 0.5) =>
  interpolate(t, [a, a + d / SPEED], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EZ});
// spring pop starting at a
export const pop = (t: number, a: number) =>
  t < a ? 0 : spring({frame: (t - a) * 30 * SPEED, fps: 30, config: {damping: 12, stiffness: 160, mass: 0.7}});
// fade in at a, fade out ending at b
export const win = (t: number, a: number, b: number, d = 0.35) => Math.min(ease(t, a, d), 1 - ease(t, b - d, d));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const shake = (t: number, amt: number) => (amt ? Math.sin(t * 55) * amt : 0);

// Start time (s) of the first spoken occurrence of `phrase` at or after `after`.
// Lets scenes follow the voice instead of hard-coded seconds: cue('checkouts time out').
// Before the voice-over exists, WORDS are estimated from the script (draft timing).
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
export const cue = (phrase: string, after = 0, offset = 0): number => {
  const ps = phrase.split(/\s+/).map(norm).filter(Boolean);
  for (let i = 0; i < WORDS.length; i++) {
    if (WORDS[i][0] < after) continue;
    if (ps.every((p, k) => WORDS[i + k] && norm(WORDS[i + k][2]) === p)) return WORDS[i][0] + offset;
  }
  throw new Error(`cue not found in voice-over: "${phrase}" (after ${after}s). Check voice/word_timings.txt`);
};

// ---------------------------------------------------------------- sound

// A sound effect at absolute time `at` (seconds). Use in scenes, timed to the voice:
//   <Sfx name="click" at={cue('press the button')} />
// Names: python3 tools/sound/sound.py sfx --list (or your own assets/sfx/<name>.wav).
export const Sfx: React.FC<{name: string; at: number; volume?: number}> = ({name, at, volume = 1}) => {
  if (!SOUND.sfx) return null;
  return (
    <Sequence from={Math.max(0, Math.round(at * FPS))} layout="none">
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume * SOUND.sfx.volume} />
    </Sequence>
  );
};

// ---------------------------------------------------------------- layout

// absolutely positioned, centered on (x, y)
export const At: React.FC<{
  x: number; y: number; o?: number; s?: number; r?: number; z?: number;
  children: React.ReactNode; style?: React.CSSProperties;
}> = ({x, y, o = 1, s = 1, r = 0, z, children, style}) => {
  if (o <= 0.001) return null;
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${s}) rotate(${r}deg)`, opacity: clamp01(o), zIndex: z, ...style}}>
      {children}
    </div>
  );
};

// ---------------------------------------------------------------- hand-drawn (roughjs) rendering

// styles/<id>/theme.json "rough": {...}. When a style has it, Card, Chip, IconBadge, DB, Flow, Meter and Ring are
// drawn like Excalidraw: wobbly outlines and hachure fills. Without it they keep their clean CSS look.
type RoughCfg = {
  roughness?: number; bowing?: number; strokeWidth?: number; fillStyle?: string; hachureGap?: number;
  fillWeight?: number; hachureAngle?: number; accentHatch?: string; neutralHatch?: string;
};
export const ROUGH = STYLE.rough as RoughCfg | undefined;
const gen = rough.generator();
type PathInfo = {d: string; stroke: string; strokeWidth: number; fill: string};

// Shapes use a fixed seed, so the wobble is identical on every frame (no jitter).
const opts = (seed: number, o: Record<string, any> = {}) => ({
  roughness: ROUGH?.roughness ?? 1.6, bowing: ROUGH?.bowing ?? 1, strokeWidth: ROUGH?.strokeWidth ?? 4,
  fillStyle: ROUGH?.fillStyle ?? 'hachure', hachureGap: ROUGH?.hachureGap ?? 14, fillWeight: ROUGH?.fillWeight ?? 3,
  hachureAngle: ROUGH?.hachureAngle ?? -41, seed, ...o,
});
const paths = (d: any): PathInfo[] => gen.toPaths(d) as PathInfo[];
const rrPath = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} ` +
  `L${x + r},${y + h} Q${x},${y + h} ${x},${y + h - r} L${x},${y + r} Q${x},${y} ${x + r},${y} Z`;
const roundRect = (w: number, h: number, r: number, seed: number, o: Record<string, any> = {}) =>
  paths(gen.path(rrPath(3, 3, Math.max(w - 6, 1), Math.max(h - 6, 1), Math.min(r, (h - 6) / 2, (w - 6) / 2)), opts(seed, o)));

const Strokes: React.FC<{items: PathInfo[]; reveal?: number; dash?: string; dashOffset?: number; opacity?: number}> = ({items, reveal, dash, dashOffset, opacity}) => (
  <>
    {items.map((p, i) => (
      <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill} strokeLinecap="round" strokeLinejoin="round" opacity={opacity}
        {...(reveal !== undefined ? {pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - reveal} : {})}
        {...(dash ? {strokeDasharray: dash, strokeDashoffset: dashOffset} : {})} />
    ))}
  </>
);

// measures a box once its content has laid out, so the sketchy outline can match it
const useBox = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [b, setB] = useState<{w: number; h: number} | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (!b || b.w !== el.offsetWidth || b.h !== el.offsetHeight)) setB({w: el.offsetWidth, h: el.offsetHeight});
  });
  return [ref, b] as const;
};

// a box whose border (and optional hatch fill) is hand-drawn behind its children
const SketchBox: React.FC<{r: number; stroke: string; fill?: string; hatch?: string; sw?: number; seed?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({
  r, stroke, fill, hatch, sw, seed, style, children,
}) => {
  const [ref, b] = useBox();
  const items = useMemo(
    () => (b ? roundRect(b.w, b.h, r, seed ?? Math.round(b.w * 7 + b.h * 13), {stroke, fill: hatch, ...(sw ? {strokeWidth: sw} : {})}) : []),
    [b?.w, b?.h, r, stroke, hatch, sw, seed],
  );
  return (
    <div ref={ref} style={{position: 'relative', isolation: 'isolate', background: fill, borderRadius: r, ...style}}>
      {b && (
        <svg width={b.w} height={b.h} style={{position: 'absolute', left: 0, top: 0, zIndex: -1, overflow: 'visible', pointerEvents: 'none'}}>
          <Strokes items={items} />
        </svg>
      )}
      {children}
    </div>
  );
};

// hand-drawn scribble underline, drawn on as p goes 0 -> 1
export const ScribbleUnderline: React.FC<{w: number; p?: number; color?: string; sw?: number}> = ({w, p = 1, color = C.accent, sw = 6}) => {
  const items = useMemo(
    () => [
      ...paths(gen.line(2, 8, w - 2, 2, opts(21, {stroke: color, strokeWidth: sw, roughness: 1.8}))),
      ...paths(gen.line(w * 0.07, 26, w * 0.93, 20, opts(22, {stroke: color, strokeWidth: sw * 0.85, roughness: 1.8}))),
    ],
    [w, color, sw],
  );
  return (
    <svg width={w} height={34} style={{overflow: 'visible', display: 'block'}}>
      <Strokes items={items} reveal={clamp01(p)} />
    </svg>
  );
};

// ---------------------------------------------------------------- background (per style)

const Grain: React.FC<{opacity: number}> = ({opacity}) => (
  <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity, mixBlendMode: 'overlay'}}>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
    <rect width="100%" height="100%" filter="url(#grain)" />
  </svg>
);

// styles/<id>/theme.json "bg": {"kind": "plain" | "grain" | "paper" | "gradient" | "archive" | "desk", ...}
export const Bg: React.FC = () => {
  const bg = STYLE.bg as any;
  if (bg.kind === 'plain') return <AbsoluteFill style={{background: C.bg}} />; // flat canvas, nothing else
  if (bg.kind === 'archive') return <ArchivePaper />; // old typed letter on grey paper (archive-bg.tsx)
  if (bg.kind === 'desk') return <DeskBg />; // vintage wood/parchment/plaster under a lamp (desk-bg.tsx)
  if (bg.kind === 'paper') {
    // flat light paper with a faint dot grid (dot = colour, grid = spacing px, r = dot radius px)
    return (
      <AbsoluteFill style={{background: C.bg}}>
        <AbsoluteFill style={{backgroundImage: `radial-gradient(${bg.dot ?? 'rgba(0,0,0,0.07)'} ${bg.r ?? 2}px, transparent ${(bg.r ?? 2) + 0.5}px)`, backgroundSize: `${bg.grid ?? 48}px ${bg.grid ?? 48}px`}} />
      </AbsoluteFill>
    );
  }
  if (bg.kind === 'gradient') {
    // deep two-tone gradient with soft glows and a thin grid
    return (
      <AbsoluteFill style={{background: C.bg}}>
        <AbsoluteFill style={{background: `radial-gradient(ellipse 90% 60% at 20% 15%, ${bg.from}, transparent 60%), radial-gradient(ellipse 80% 60% at 85% 85%, ${bg.to}, transparent 60%)`}} />
        <AbsoluteFill style={{backgroundImage: `linear-gradient(${bg.grid} 1px, transparent 1px), linear-gradient(90deg, ${bg.grid} 1px, transparent 1px)`, backgroundSize: '90px 90px'}} />
      </AbsoluteFill>
    );
  }
  // "grain": matte flat base, faint centre lift, fine static grain
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 80% 60% at 50% 42%, ${bg.glow ?? 'rgba(255,255,255,0.045)'}, transparent 70%)`}} />
      {bg.grain ? <Grain opacity={bg.grain} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- text

const titleCfg = (STYLE.title ?? {}) as {uppercase?: boolean; glow?: boolean; weight?: number};
const glow = (color: string) => (titleCfg.glow ? `0 0 18px ${color}, 0 0 42px ${color}88` : undefined);

export const Kicker: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 16, font: `700 ${26 * FS}px ${FONT}`, letterSpacing: 1, color: C.accent, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>
    <div style={{width: 40, height: 4, background: C.accent, borderRadius: 4}} />
    {text}
    <div style={{width: 40, height: 4, background: C.accent, borderRadius: 4}} />
  </div>
);

// word-by-word reveal in the display font; words listed in `accent` use the accent color
export const Title: React.FC<{t: number; a: number; text: string; size?: number; w?: number; accent?: string[]; color?: string}> = ({
  t, a, text, size = 72, w = 860, accent = [], color = C.text,
}) => (
  <div style={{width: w, textAlign: 'center', font: `${titleCfg.weight ?? 700} ${size * HS}px ${DISPLAY}`, lineHeight: 1.05,
    textTransform: titleCfg.uppercase ? 'uppercase' : undefined, color}}>
    {text.split(' ').map((wd, i) => {
      const p = ease(t, a + i * 0.06, 0.5);
      const hot = accent.includes(wd.replace(/[.,?!:]/g, ''));
      return (
        <span key={i} style={{display: 'inline-block', margin: `0 ${size * 0.12}px`, opacity: p, transform: `translateY(${(1 - p) * 40}px)`,
          color: hot ? C.accent : undefined, textShadow: hot ? glow(C.accent) : undefined}}>
          {wd}
        </span>
      );
    })}
  </div>
);

// `display` (or legacy `hand`) = explanatory display font; default = UI font
export const Text: React.FC<{size?: number; color?: string; weight?: number; mono?: boolean; hand?: boolean; display?: boolean; children: React.ReactNode; style?: React.CSSProperties}> = ({
  size = 32, color = C.text, weight = 700, mono, hand, display, children, style,
}) => (
  <div style={{font: hand || display ? `700 ${size * HS}px ${DISPLAY}` : `${Math.min(weight, 700)} ${Math.max(size, 26) * FS * RF}px ${mono ? MONO : FONT}`, color, whiteSpace: 'nowrap', ...style}}>{children}</div>
);

// ---------------------------------------------------------------- shapes

export const IconBadge: React.FC<{icon: LucideIcon; size?: number; color?: string; fill?: boolean; round?: boolean}> = ({
  icon: I, size: size0 = 96, color = C.text, fill = false, round = false,
}) => {
  const size = Math.max(size0 * 1.15, 72);
  const radius = round ? size : size * 0.28;
  const icon = <I size={size * 0.5} color={fill ? C.onAccent : color} strokeWidth={2.2} />;
  const flex: React.CSSProperties = {width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center'};
  if (ROUGH) {
    return (
      <SketchBox r={radius} stroke={fill ? color : color === C.text ? C.line : color} fill={fill ? color : C.surface} style={flex}>{icon}</SketchBox>
    );
  }
  return (
    <div style={{...flex, borderRadius: radius, background: fill ? color : C.surface, border: `2px solid ${fill ? color : C.line}`}}>{icon}</div>
  );
};

export const Chip: React.FC<{icon?: LucideIcon; text: string; color?: string; size?: number; solid?: boolean; mono?: boolean}> = ({
  icon: I, text, color = C.text, size: size0 = 28, solid, mono,
}) => {
  const size = Math.max(size0 * 1.25, 30);
  const inner = (
    <>
      {I && <I size={size * 1.1} color={solid ? C.onAccent : color} strokeWidth={2.4} />}
      {text}
    </>
  );
  const base: React.CSSProperties = {display: 'inline-flex', alignItems: 'center', gap: size * 0.4, padding: `${size * 0.4}px ${size * 0.75}px`,
    font: `700 ${size * FS * RF}px ${mono ? MONO : FONT}`, color: solid ? C.onAccent : color, whiteSpace: 'nowrap'};
  if (ROUGH) {
    return <SketchBox r={999} stroke={color === C.text ? C.line : color} fill={solid ? color : C.surface} style={base}>{inner}</SketchBox>;
  }
  return <div style={{...base, borderRadius: 999, background: solid ? color : C.surface, border: `2px solid ${solid ? color : color + '66'}`}}>{inner}</div>;
};

// `glow` marks the focus card (accent outline; red hatch fill in hand-drawn styles). `hatch` = hatch fill colour (hand-drawn styles only).
export const Card: React.FC<{w?: number; h?: number; children: React.ReactNode; style?: React.CSSProperties; glow?: boolean; hatch?: string}> = ({
  w, h, children, style, glow: g, hatch,
}) => {
  const box: React.CSSProperties = {width: w, height: h, boxSizing: 'border-box', padding: 28, ...style};
  if (ROUGH) {
    return (
      <SketchBox r={28} stroke={g ? C.accent : C.line} fill={C.surface} hatch={hatch ?? (g ? ROUGH.accentHatch : undefined)} style={box}>
        {children}
      </SketchBox>
    );
  }
  return <div style={{...box, borderRadius: 28, background: C.surface, border: `2px solid ${g ? C.accent : C.line}`, boxShadow: STYLE.card?.shadow}}>{children}</div>;
};

// database cylinder; (At) centers on the cylinder, label hangs below
export const DB: React.FC<{kind?: 'primary' | 'replica' | 'dead'; size?: number; label?: string; sub?: string}> = ({
  kind = 'replica', size = 160, label, sub,
}) => {
  size = size * 1.2 * (kind === 'primary' ? 1.2 : 1); // primary looks like a replica, just bigger
  const w = size, h = size * 1.15, rx = w / 2 - 3, ry = w * 0.15, top = ry + 3, bot = h - ry - 3, L = 3, R = w - 3;
  const dead = kind === 'dead';
  const db = STYLE.db;
  const stroke = dead ? C.dim : db.stroke;
  const id = `g-${kind}`;
  const band = (y: number) => `M${L},${y} A${rx},${ry} 0 0 0 ${R},${y}`;
  const sketch = useMemo(() => {
    if (!ROUGH) return [];
    const o = (seed: number, extra: Record<string, any> = {}) => opts(seed, {stroke, ...extra});
    return [
      ...paths(gen.ellipse(w / 2, top, rx * 2, ry * 2, o(14, {fill: db.top}))),
      ...paths(gen.line(L, top, L, bot, o(15))),
      ...paths(gen.line(R, top, R, bot, o(16))),
      ...paths(gen.path(`M${L},${bot} A${rx},${ry} 0 0 0 ${R},${bot}`, o(17))),
      ...paths(gen.path(band(top + (bot - top) / 2), o(18))),
    ];
  }, [w, h, stroke, db.top]);
  return (
    <div style={{position: 'relative', width: w, height: h, opacity: dead ? 0.55 : 1}}>
      {ROUGH ? (
        <svg width={w} height={h} style={{overflow: 'visible'}}><Strokes items={sketch} /></svg>
      ) : (
      <svg width={w} height={h} style={{overflow: 'visible'}}>
        <defs>
          <linearGradient id={id} x1="0" x2="1">
            <stop offset="0" stopColor={db.edge} />
            <stop offset="0.45" stopColor={db.mid} />
            <stop offset="1" stopColor={db.edge} />
          </linearGradient>
        </defs>
        <path d={`M${L},${top} L${L},${bot} A${rx},${ry} 0 0 0 ${R},${bot} L${R},${top} Z`} fill={`url(#${id})`} stroke={stroke} strokeWidth={3} />
        <path d={band(top + (bot - top) / 3)} fill="none" stroke={stroke} strokeWidth={3} opacity={0.75} />
        <path d={band(top + (2 * (bot - top)) / 3)} fill="none" stroke={stroke} strokeWidth={3} opacity={0.75} />
        <ellipse cx={w / 2} cy={top} rx={rx} ry={ry} fill={db.top} stroke={stroke} strokeWidth={3} />
      </svg>
      )}
      {(label || sub) && (
        <div style={{position: 'absolute', top: h + 10, left: '50%', transform: 'translateX(-50%)', textAlign: 'center', whiteSpace: 'nowrap'}}>
          {label && <div style={{font: `700 ${Math.max(30, size * 0.17) * FS * RF}px ${FONT}`, letterSpacing: 1, color: dead ? C.dim : C.text}}>{label}</div>}
          {sub && <div style={{font: `500 ${Math.max(24, size * 0.13) * FS * RF}px ${FONT}`, color: C.muted}}>{sub}</div>}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- motion

const qpt = (u: number, x1: number, y1: number, cx: number, cy: number, x2: number, y2: number) => ({
  x: (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2,
  y: (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * cy + u * u * y2,
});

// dashed connection with packets streaming along it, visible from a to b
export const Flow: React.FC<{
  t: number; a: number; b: number; x1: number; y1: number; x2: number; y2: number; cx?: number; cy?: number;
  color?: string; n?: number; period?: number; size?: number; line?: boolean; lineOnly?: boolean;
}> = ({t, a, b, x1, y1, x2, y2, cx, cy, color = C.text, n = 3, period = 1.1, size = 16, line = true, lineOnly = false}) => {
  const qx = cx ?? (x1 + x2) / 2, qy = cy ?? (y1 + y2) / 2;
  const d = `M${x1},${y1} Q${qx},${qy} ${x2},${y2}`;
  const sketchLine = useMemo(
    () => (ROUGH ? paths(gen.path(d, opts(Math.round(x1 + y1 * 3 + x2 * 5 + y2 * 7), {stroke: color, strokeWidth: 4, roughness: 1.4}))) : []),
    [d, color],
  );
  const o = win(t, a, b, 0.3);
  if (o <= 0) return null;
  const dots: {x: number; y: number; f: number}[] = [];
  if (!lineOnly && t >= a) {
    for (let i = 0; i < n; i++) {
      const u = ((t - a) / period + i / n) % 1;
      dots.push({...qpt(u, x1, y1, qx, qy, x2, y2), f: Math.sin(u * Math.PI)});
    }
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: o, overflow: 'visible', pointerEvents: 'none'}}>
      {line && ROUGH && <Strokes items={sketchLine} dash="12 14" dashOffset={-t * 50} opacity={0.6} />}
      {line && !ROUGH && <path d={d} fill="none" stroke={color} strokeOpacity={0.4} strokeWidth={4} strokeDasharray="12 14" strokeDashoffset={-t * 50} strokeLinecap="round" />}
      {dots.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={size * 0.65} fill={color} opacity={p.f} />)}
    </svg>
  );
};

// moves children once along a curve from a to a+dur
export const Mover: React.FC<{t: number; a: number; dur: number; x1: number; y1: number; x2: number; y2: number; cx?: number; cy?: number; hold?: number; children: React.ReactNode}> = ({
  t, a, dur, x1, y1, x2, y2, cx, cy, hold = 0.15, children,
}) => {
  if (t < a || t > a + dur + hold) return null;
  const u = ease(t, a, dur);
  const p = qpt(u, x1, y1, cx ?? (x1 + x2) / 2, cy ?? (y1 + y2) / 2, x2, y2);
  return <At x={p.x} y={p.y} o={Math.min(ease(t, a, 0.15), 1 - ease(t, a + dur, hold))} z={5}>{children}</At>;
};

export const Meter: React.FC<{w?: number; v: number; label?: string; color?: string}> = ({w = 420, v, label, color = C.accent}) => {
  const bh = ROUGH ? 32 : 16;
  // hand-drawn bar: the full hatched bar is drawn once and revealed to v by clipping, so the wobble never changes
  const sketch = useMemo(() => (ROUGH ? {
    track: roundRect(w, bh, bh / 2, 5, {stroke: C.line}),
    fill: roundRect(w, bh, bh / 2, 6, {stroke: color, fill: color, hachureGap: 8, fillWeight: 4}),
  } : null), [w, color]);
  return (
    <div style={{width: w}}>
      <div style={{display: 'flex', justifyContent: 'space-between', font: `700 ${24 * FS * RF}px ${FONT}`, color: C.muted, letterSpacing: 1, marginBottom: 10}}>
        <span>{label}</span>
        <span style={{color: C.text}}>{Math.round(v * 100)}%</span>
      </div>
      {sketch ? (
        <div style={{position: 'relative', width: w, height: bh}}>
          <div style={{position: 'absolute', inset: 0, width: `${clamp01(v) * 100}%`, overflow: 'hidden'}}>
            <svg width={w} height={bh} style={{display: 'block', overflow: 'visible'}}><Strokes items={sketch.fill} /></svg>
          </div>
          <svg width={w} height={bh} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}><Strokes items={sketch.track} /></svg>
        </div>
      ) : (
        <div style={{height: bh, borderRadius: 16, background: C.line, overflow: 'hidden'}}>
          <div style={{width: `${clamp01(v) * 100}%`, height: '100%', borderRadius: 16, background: color}} />
        </div>
      )}
    </div>
  );
};

// ring burst, e.g. for impacts
export const Ring: React.FC<{t: number; a: number; size?: number; color?: string}> = ({t, a, size = 240, color = C.accent}) => {
  const ring = useMemo(() => (ROUGH ? paths(gen.ellipse(size / 2, size / 2, size - 10, size - 10, opts(Math.round(size), {stroke: color, strokeWidth: 5}))) : []), [size, color]);
  if (t < a || t > a + 0.8) return null;
  const p = ease(t, a, 0.8);
  const f = {transform: `scale(${0.4 + p})`, opacity: 1 - p};
  if (ROUGH) return <svg width={size} height={size} style={{overflow: 'visible', ...f}}><Strokes items={ring} /></svg>;
  return <div style={{width: size, height: size, borderRadius: size, border: `4px solid ${color}`, ...f}} />;
};

// ---------------------------------------------------------------- hand-drawn annotations (work in every style)

// arrow that draws itself from (x1,y1) to (x2,y2), starting at a, taking dur seconds
export const Arrow: React.FC<{t: number; a: number; x1: number; y1: number; x2: number; y2: number; color?: string; dur?: number; sw?: number}> = ({
  t, a, x1, y1, x2, y2, color = C.text, dur = 0.5, sw = 5,
}) => {
  const items = useMemo(() => {
    const ang = Math.atan2(y2 - y1, x2 - x1), L = 46, seed = Math.round(x1 + y1 * 3 + x2 * 5 + y2 * 7);
    const o = (s: number) => opts(seed + s, {stroke: color, strokeWidth: sw, roughness: 1.8});
    return {
      shaft: paths(gen.line(x1, y1, x2, y2, o(0))),
      head: [
        ...paths(gen.line(x2, y2, x2 - L * Math.cos(ang - 0.5), y2 - L * Math.sin(ang - 0.5), o(1))),
        ...paths(gen.line(x2, y2, x2 - L * Math.cos(ang + 0.5), y2 - L * Math.sin(ang + 0.5), o(2))),
      ],
    };
  }, [x1, y1, x2, y2, color, sw]);
  const p = ease(t, a, dur);
  if (p <= 0) return null;
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}>
      <Strokes items={items.shaft} reveal={p} />
      <Strokes items={items.head} reveal={clamp01((p - 0.7) / 0.3)} />
    </svg>
  );
};

// hand-drawn ellipse around its children, drawn on from a
export const Circled: React.FC<{t: number; a: number; color?: string; pad?: number; children: React.ReactNode}> = ({t, a, color = C.accent, pad = 30, children}) => {
  const [ref, b] = useBox();
  const items = useMemo(
    () => (b ? paths(gen.ellipse(b.w / 2, b.h / 2, b.w + pad * 2, b.h + pad * 2, opts(Math.round(b.w * 3 + b.h), {stroke: color, strokeWidth: 6, roughness: 1.8}))) : []),
    [b?.w, b?.h, color, pad],
  );
  return (
    <div ref={ref} style={{position: 'relative', display: 'inline-block'}}>
      {children}
      {b && <svg width={b.w} height={b.h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}><Strokes items={items} reveal={ease(t, a, 0.6)} /></svg>}
    </div>
  );
};

// scribble underline of width w, drawn on from a
export const Underline: React.FC<{t: number; a: number; w: number; color?: string}> = ({t, a, w, color = C.accent}) => (
  <ScribbleUnderline w={w} p={ease(t, a, 0.5)} color={color} />
);

// ---------------------------------------------------------------- tech logos (Simple Icons, CC0)

type BrandIcon = {title: string; slug: string; path: string; hex: string};
const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
let ICONS: Map<string, BrandIcon> | null = null;
// finds an icon by slug ("nodedotjs") or by title ("Node.js"); look names up with tools/icons/icons.py
export const brandIcon = (name: string): BrandIcon => {
  if (!ICONS) {
    ICONS = new Map();
    for (const v of Object.values(SI) as any[]) if (v && v.slug && v.path) ICONS.set(normName(v.slug), v);
    for (const v of Object.values(SI) as any[]) if (v && v.slug && v.path && !ICONS.has(normName(v.title))) ICONS.set(normName(v.title), v);
  }
  const ic = ICONS.get(normName(name));
  if (!ic) throw new Error(`no tech icon "${name}". Search: python3 tools/icons/icons.py ${name}`);
  return ic;
};
const luminance = (hex: string) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// A tech brand logo, drawn exactly as the brand made it: original shape, original colour, never restyled to the hand-drawn look.
// `name` = Simple Icons slug or title ("redis", "PostgreSQL", "Node.js"); look names up with tools/icons/icons.py.
// Very dark logos (Next.js, GitHub, ...) would vanish on a dark canvas, so they get a light plate behind them; their colour is unchanged.
// color: override the logo colour (rarely wanted). look='sketch': opt-in hand-drawn hatch version.
// label: caption under the logo. Logos are trademarks of their owners: use them to refer to the product, not to imply endorsement.
export const TechIcon: React.FC<{name: string; size?: number; color?: string; look?: 'flat' | 'sketch'; label?: string}> = ({
  name, size = 140, color, look = 'flat', label,
}) => {
  const ic = brandIcon(name);
  const c = color ?? `#${ic.hex}`;
  const canvasDark = /^#[0-9a-f]{6}$/i.test(C.bg) && luminance(C.bg.slice(1)) < 0.4;
  const plate = !color && canvasDark && luminance(ic.hex) < 0.18;
  const k = 24 / size; // the logo is drawn in a 24x24 box; the sizes below are screen px, so divide by the scale
  const items = useMemo(
    () => (look === 'sketch'
      ? paths(gen.path(ic.path, {
        stroke: c, fill: c, fillStyle: 'hachure', strokeWidth: 3 * k, hachureGap: 11 * k, fillWeight: 2.2 * k, hachureAngle: -41,
        roughness: 1, bowing: 0.8, maxRandomnessOffset: 0.35, seed: Math.round(ic.slug.length * 97 + ic.path.length),
      }))
      : []),
    [ic.slug, c, look, size],
  );
  const logo = (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{overflow: 'visible', display: 'block'}}>
      {look === 'sketch' ? (
        <>
          <path d={ic.path} fill={c} opacity={0.18} />
          <Strokes items={items} />
        </>
      ) : (
        <path d={ic.path} fill={c} />
      )}
    </svg>
  );
  return (
    <div style={{display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.12}}>
      {plate ? <div style={{padding: size * 0.16, borderRadius: size * 0.28, background: C.text}}>{logo}</div> : logo}
      {label && <div style={{font: `700 ${Math.max(30, size * 0.26) * FS * RF}px ${FONT}`, color: C.text, whiteSpace: 'nowrap'}}>{label}</div>}
    </div>
  );
};

// phone mock-up; the screen is always dark, like a real phone
export const Phone: React.FC<{w?: number; h?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({w = 320, h = 600, children, style}) => (
  <div style={{width: w, height: h, borderRadius: 52, padding: 12, boxSizing: 'border-box', background: '#18181b', border: '3px solid #3f3f46',
    boxShadow: '0 40px 80px rgba(0,0,0,0.45)', ...style}}>
    <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 40, background: '#050505', overflow: 'hidden'}}>
      <div style={{position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', width: 90, height: 24, borderRadius: 20, background: '#18181b', zIndex: 3}} />
      {children}
    </div>
  </div>
);
