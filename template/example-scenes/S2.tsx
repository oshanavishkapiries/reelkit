import React from 'react';
import {Eye} from 'lucide-react';
import {C, CX} from '../brand';
import {At, Chip, DB, Flow, Text, cue, pop, useT} from '../lib';

// Example: handwritten `Text hand` for explanation, Roboto (default Text/Chip/DB) for technical labels.
export const S2: React.FC = () => {
  const t = useT();
  const a = cue('The idea');
  const b = cue('one concrete example');
  return (
    <>
      <At x={CX} y={480} o={pop(t, a)}><Text hand size={70}>The idea, simply</Text></At>
      <Flow t={t} a={a + 0.5} b={999} x1={CX - 220} y1={820} x2={CX + 220} y2={820} color={C.grey} />
      <At x={CX - 220} y={820} s={pop(t, a + 0.2)}><DB kind="primary" size={110} label="PRIMARY" /></At>
      <At x={CX + 220} y={820} s={pop(t, a + 0.4)}><DB size={110} label="REPLICA" /></At>
      <At x={CX} y={1130} s={pop(t, b)}><Chip icon={Eye} text="SELECT * FROM orders" /></At>
    </>
  );
};
