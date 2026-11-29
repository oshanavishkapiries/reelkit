import React from 'react';
import {Sparkles} from 'lucide-react';
import {C, CX, CY, SA} from '@rk/theme';
import {At, Chip, IconBadge, Title, cue, ease, pop, useT} from '@rk/lib';

// Scene __N__. Voice-over for this scene:
// __TEXT__
//
// Rules: export `S__N__`. Positions are absolute px on the frame; keep everything inside the safe
// area (SA.x..SA.x+SA.w, SA.y..SA.y+SA.h) and centre on CX. Times are absolute seconds: use
// cue('spoken words') instead of numbers so a new voice-over stays in sync.
export const S__N__: React.FC = () => {
  const t = useT();
  const a = cue('__CUE__');
  return (
    <>
      <At x={CX} y={SA.y + SA.h * 0.25}><Title t={t} a={a} text="__TITLE__" size={84} /></At>
      <At x={CX} y={CY} s={pop(t, a + 0.4)}><IconBadge icon={Sparkles} size={150} color={C.accent} /></At>
      <At x={CX} y={CY + 220} o={ease(t, a + 0.8)}><Chip text="scene __N__" color={C.sub} /></At>
    </>
  );
};
