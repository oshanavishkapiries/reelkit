import React from 'react';
import {Check, PenLine, ScrollText, Timer} from 'lucide-react';
import {C, CX, FS} from '../brand';
import {At, Card, Chip, DB, Flow, IconBadge, Mover, Ring, Text, Title, ease, pop, useT, win} from '../lib';

const REP = [CX - 290, CX, CX + 290];
const RY = 1080;
const LOG = [
  {id: 1041, op: 'INSERT', what: 'order', a: 64.5},
  {id: 1042, op: 'UPDATE', what: 'stock', a: 64.9},
  {id: 1043, op: 'INSERT', what: 'payment', a: 65.3},
  {id: 1044, op: 'DELETE', what: 'cart', a: 65.7},
  {id: 1045, op: 'INSERT', what: 'review', a: 72.0},
];

export const S4: React.FC = () => {
  const t = useT();
  const Q = win(t, 59.5, 61.7);
  const D = ease(t, 62.8, 0.4);
  const rep = pop(t, 61.8);
  return (
    <>

      {Q > 0 && <At x={CX} y={780} o={Q}><Title t={t} a={59.7} text="How do the copies stay up to date?" accent={['up', 'to', 'date?']} size={80} /></At>}

      {t > 61.6 && (
        <At x={CX} y={lerp3(t)} s={lerpS(t) * rep} o={rep}>
          <Text hand size={96} weight={800} color={C.hi} style={{textShadow: '0 0 60px rgba(255,255,255,0.15)'}}>Replication</Text>
        </At>
      )}

      {D > 0 && (
        <div style={{opacity: D}}>
          <Flow t={t} a={63.2} b={99} x1={270} y1={650} x2={360} y2={650} color={C.hi} n={2} period={0.8} size={12} />
          {REP.map((x, i) => (
            <Flow key={i} t={t} a={66.4 + i * 0.15} b={99} x1={640} y1={850} x2={x} y2={RY - 80}
              color={t > 72.7 ? C.hi : C.white} n={t > 72.7 ? 4 : 3} period={t > 72.7 ? 0.6 : 1.2} size={14} />
          ))}

          <At x={185} y={650} s={pop(t, 63.0)}><DB kind="primary" size={140} label="PRIMARY" /></At>
          <At x={185} y={650}><Ring t={t} a={72.1} size={220} /></At>
          <Mover t={t} a={71.6} dur={0.5} x1={185} y1={470} x2={185} y2={590}><IconBadge icon={PenLine} size={70} color={C.hi} fill round /></Mover>

          <At x={640} y={690} s={pop(t, 64.3)}>
            <Card w={560} style={{padding: '22px 26px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12}}>
                <ScrollText size={34} color={C.hi} />
                <Text size={26} color={C.muted} style={{letterSpacing: 1}}>REPLICATION LOG</Text>
              </div>
              {LOG.map((r) => {
                const p = ease(t, r.a, 0.35);
                return (
                  <div key={r.id} style={{display: 'flex', gap: 18, padding: '7px 0', opacity: p, transform: `translateX(${(1 - p) * 40}px)`, height: p > 0 ? undefined : 0, overflow: 'hidden'}}>
                    <Text mono size={27} color={C.muted}>#{r.id}</Text>
                    <Text mono size={27} color={r.op === 'DELETE' ? C.hi : C.white}>{r.op}</Text>
                    <Text mono size={27} color={C.muted}>{r.what}</Text>
                  </div>
                );
              })}
            </Card>
          </At>

          {REP.map((x, i) => {
            const s = pop(t, 66.4 + i * 0.2);
            // replicas apply entries one by one, in order
            const k = Math.max(0, Math.min(4, Math.floor((t - 68.7 - i * 0.25) / 0.45) + 1));
            const applied = t > 73.3 + i * 0.25 ? 1045 : 1040 + k;
            return (
              <React.Fragment key={i}>
                <At x={x} y={RY} s={s} o={s}><DB size={120} label="REPLICA" /></At>
                <At x={x} y={RY}><Ring t={t} a={73.2 + i * 0.25} size={190} /></At>
                {t > 68.5 && (
                  <At x={x} y={1268} o={ease(t, 68.5)}><Chip icon={Check} text={`#${applied}`} mono size={24} color={applied === 1045 ? C.hi : C.white} /></At>
                )}
              </React.Fragment>
            );
          })}

          <At x={640} y={920} s={pop(t, 74.6)}><Chip icon={Timer} text="within milliseconds" color={C.hi} solid size={26} /></At>
        </div>
      )}
    </>
  );
};

// "Replication" pops big in the middle, then settles as the headline
function lerp3(t: number) {
  return 780 + (470 - 780) * ease(t, 62.6, 0.6);
}
function lerpS(t: number) {
  return 1 - 0.3 * ease(t, 62.6, 0.6);
}
