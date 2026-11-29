import React from 'react';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {LucideIcon} from 'lucide-react';
import {C, DISPLAY, FONT, FS, H, HS, MONO, RF, STYLE, W} from './theme';
import {WORDS} from '@gen/words';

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

// ---------------------------------------------------------------- background (per style)

const Grain: React.FC<{opacity: number}> = ({opacity}) => (
  <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity, mixBlendMode: 'overlay'}}>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
    <rect width="100%" height="100%" filter="url(#grain)" />
  </svg>
);

// styles/<id>/theme.json "bg": {"kind": "grain" | "paper" | "gradient", ...}
export const Bg: React.FC = () => {
  const bg = STYLE.bg as any;
  if (bg.kind === 'paper') {
    // flat light paper with a faint dot grid
    return (
      <AbsoluteFill style={{background: C.bg}}>
        <AbsoluteFill style={{backgroundImage: `radial-gradient(${bg.dot ?? 'rgba(0,0,0,0.07)'} 2px, transparent 2px)`, backgroundSize: `${bg.grid ?? 48}px ${bg.grid ?? 48}px`}} />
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
  return (
    <div style={{width: size, height: size, borderRadius: round ? size : size * 0.28, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: fill ? color : C.surface, border: `2px solid ${fill ? color : C.line}`}}>
      <I size={size * 0.5} color={fill ? C.onAccent : color} strokeWidth={2.2} />
    </div>
  );
};

export const Chip: React.FC<{icon?: LucideIcon; text: string; color?: string; size?: number; solid?: boolean; mono?: boolean}> = ({
  icon: I, text, color = C.text, size: size0 = 28, solid, mono,
}) => {
  const size = Math.max(size0 * 1.25, 30);
  return (
    <div style={{display: 'inline-flex', alignItems: 'center', gap: size * 0.4, padding: `${size * 0.4}px ${size * 0.75}px`, borderRadius: 999,
      background: solid ? color : C.surface, border: `2px solid ${solid ? color : color + '66'}`,
      font: `700 ${size * FS * RF}px ${mono ? MONO : FONT}`, color: solid ? C.onAccent : color, whiteSpace: 'nowrap'}}>
      {I && <I size={size * 1.1} color={solid ? C.onAccent : color} strokeWidth={2.4} />}
      {text}
    </div>
  );
};

export const Card: React.FC<{w?: number; h?: number; children: React.ReactNode; style?: React.CSSProperties; glow?: boolean}> = ({w, h, children, style, glow: g}) => (
  <div style={{width: w, height: h, boxSizing: 'border-box', padding: 28, borderRadius: 28, background: C.surface,
    border: `2px solid ${g ? C.accent : C.line}`, boxShadow: STYLE.card?.shadow, ...style}}>
    {children}
  </div>
);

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
  return (
    <div style={{position: 'relative', width: w, height: h, opacity: dead ? 0.55 : 1}}>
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
  const o = win(t, a, b, 0.3);
  if (o <= 0) return null;
  const qx = cx ?? (x1 + x2) / 2, qy = cy ?? (y1 + y2) / 2;
  const d = `M${x1},${y1} Q${qx},${qy} ${x2},${y2}`;
  const dots: {x: number; y: number; f: number}[] = [];
  if (!lineOnly && t >= a) {
    for (let i = 0; i < n; i++) {
      const u = ((t - a) / period + i / n) % 1;
      dots.push({...qpt(u, x1, y1, qx, qy, x2, y2), f: Math.sin(u * Math.PI)});
    }
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: o, overflow: 'visible', pointerEvents: 'none'}}>
      {line && <path d={d} fill="none" stroke={color} strokeOpacity={0.4} strokeWidth={4} strokeDasharray="12 14" strokeDashoffset={-t * 50} strokeLinecap="round" />}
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

export const Meter: React.FC<{w?: number; v: number; label?: string; color?: string}> = ({w = 420, v, label, color = C.accent}) => (
  <div style={{width: w}}>
    <div style={{display: 'flex', justifyContent: 'space-between', font: `700 ${24 * FS * RF}px ${FONT}`, color: C.muted, letterSpacing: 1, marginBottom: 10}}>
      <span>{label}</span>
      <span style={{color: C.text}}>{Math.round(v * 100)}%</span>
    </div>
    <div style={{height: 16, borderRadius: 16, background: C.line, overflow: 'hidden'}}>
      <div style={{width: `${clamp01(v) * 100}%`, height: '100%', borderRadius: 16, background: color}} />
    </div>
  </div>
);

// ring burst, e.g. for impacts
export const Ring: React.FC<{t: number; a: number; size?: number; color?: string}> = ({t, a, size = 240, color = C.accent}) => {
  if (t < a || t > a + 0.8) return null;
  const p = ease(t, a, 0.8);
  return <div style={{width: size, height: size, borderRadius: size, border: `4px solid ${color}`, transform: `scale(${0.4 + p})`, opacity: 1 - p}} />;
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
