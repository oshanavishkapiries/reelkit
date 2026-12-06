import React from 'react';
import {C, CX, DISPLAY, HAS_LOGO, HS, LOGO_AT, SA, STYLE} from './theme';
import {At, ScribbleUnderline, ease, pop, useT} from './lib';
import {KEYS} from '@gen/keys';

// No subtitles: only key phrases, shown when they are spoken.
// Times come from script.json "keys", matched to the word timings by sync.py.
// The look comes from the style: theme.json "keywords": {"kind": "scribble" | "underline" | "highlight" | "glow" | "none"}.
export const KeyWords: React.FC = () => {
  const t = useT();
  if (HAS_LOGO && t >= LOGO_AT) return null;
  const k = STYLE.keywords;
  if (k.kind === 'none') return null; // the style draws its own captions in the scenes
  const hold = k.hold;
  const end = (i: number) => Math.min(KEYS[i + 1]?.[0] ?? Infinity, KEYS[i][0] + hold);
  const i = KEYS.findIndex(([a], n) => t >= a - 0.1 && t < end(n));
  if (i < 0) return null;
  const [a, text] = KEYS[i];
  const o = Math.min(ease(t, a - 0.1, 0.25), 1 - ease(t, end(i) - 0.3, 0.3));
  const draw = ease(t, a + 0.15, 0.5);
  const y = SA.y + SA.h * k.y; // position as a fraction of the safe area height
  const font = `700 ${k.size * HS}px ${DISPLAY}`;

  let body: React.ReactNode;
  if (k.kind === 'highlight') {
    // marker highlight sweeping in behind the words
    body = (
      <div style={{position: 'relative', font, color: C.text, padding: '4px 22px'}}>
        <div style={{position: 'absolute', inset: 0, background: C.accent, opacity: 0.28, borderRadius: 10, transformOrigin: 'left', transform: `scaleX(${draw})`}} />
        <span style={{position: 'relative'}}>{text}</span>
      </div>
    );
  } else if (k.kind === 'scribble') {
    // roughjs scribble underline (Excalidraw look), drawn on as the phrase is spoken
    body = (
      <div style={{position: 'relative', font, color: C.text}}>
        {text}
        <div style={{position: 'absolute', left: 0, right: 0, bottom: -26, display: 'flex', justifyContent: 'center'}}>
          <ScribbleUnderline w={Math.max(120, Math.min(text.length * k.size * 0.5, 900))} p={draw} color={C.accent} />
        </div>
      </div>
    );
  } else if (k.kind === 'glow') {
    body = (
      <div style={{font, color: C.text, textShadow: `0 0 16px ${C.accent}, 0 0 40px ${C.accent}`, textTransform: 'uppercase', letterSpacing: 2}}>
        {text}
      </div>
    );
  } else {
    // hand-drawn underline
    body = (
      <div style={{position: 'relative', font, color: C.text}}>
        {text}
        <svg width="100%" height={30} viewBox="0 0 400 30" preserveAspectRatio="none" style={{position: 'absolute', left: 0, bottom: -18, overflow: 'visible'}}>
          <path d="M6,18 C90,8 200,24 300,12 S380,14 394,10" fill="none" stroke={C.muted} strokeWidth={5} strokeLinecap="round"
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        </svg>
      </div>
    );
  }
  return (
    <At x={CX} y={y} o={o} s={0.9 + 0.1 * pop(t, a - 0.1)}>
      <div style={{textAlign: 'center', whiteSpace: 'nowrap'}}>{body}</div>
    </At>
  );
};
