import React from 'react';
import {Smartphone, Zap} from 'lucide-react';
import {C, CX} from '../brand';
import {At, Chip, IconBadge, Title, cue, ease, pop, useT} from '../lib';

// Example scene. Every scene file is S<n>.tsx exporting `S<n>`, one per script scene.
// Positions are absolute px on the 1080x1920 frame; keep content inside the safe area
// (x 64..940, y 250..1500), centred on CX. Times are absolute seconds: prefer cue('spoken words')
// over hard-coded numbers so a re-recorded voice-over keeps everything in sync.
export const S1: React.FC = () => {
  const t = useT();
  const a = cue('stops the scroll');
  return (
    <>
      <At x={CX} y={520}><Title t={t} a={0.1} text="Your hook goes here" accent={['hook']} size={84} /></At>
      <At x={CX} y={900} s={pop(t, a)}><IconBadge icon={Smartphone} size={150} /></At>
      <At x={CX} y={1120} o={ease(t, a + 0.4)}><Chip icon={Zap} text="Technical label" color={C.hi} /></At>
    </>
  );
};
