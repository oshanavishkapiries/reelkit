import React from 'react';
import {C, CX, HAND, HS, LOGO_AT, STYLE} from './brand';
import {At, ease, pop, useT} from './lib';
import {KEYS} from './gen/keys';

// No subtitles: only key phrases, in handwriting, when they are spoken.
// Times come from script.json "keys", matched to the word timings by `rk sync`.
export const KeyWords: React.FC = () => {
  const t = useT();
  if (t >= LOGO_AT) return null;
  const hold = STYLE.keywords.hold;
  const end = (k: number) => Math.min(KEYS[k + 1]?.[0] ?? Infinity, KEYS[k][0] + hold);
  const i = KEYS.findIndex(([a], k) => t >= a - 0.1 && t < end(k));
  if (i < 0) return null;
  const [a, text] = KEYS[i];
  const o = Math.min(ease(t, a - 0.1, 0.25), 1 - ease(t, end(i) - 0.3, 0.3));
  const draw = ease(t, a + 0.15, 0.5);
  return (
    <At x={CX} y={STYLE.keywords.y} o={o} s={0.9 + 0.1 * pop(t, a - 0.1)}>
      <div style={{position: 'relative', textAlign: 'center', whiteSpace: 'nowrap', font: `700 ${STYLE.keywords.size * HS}px ${HAND}`, color: C.white}}>
        {text}
        {/* hand-drawn underline */}
        <svg width="100%" height={30} viewBox="0 0 400 30" preserveAspectRatio="none" style={{position: 'absolute', left: 0, bottom: -18, overflow: 'visible'}}>
          <path d="M6,18 C90,8 200,24 300,12 S380,14 394,10" fill="none" stroke={C.muted} strokeWidth={5} strokeLinecap="round"
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        </svg>
      </div>
    </At>
  );
};
