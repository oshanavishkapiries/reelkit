import React from 'react';
import {BarChart3, CheckCircle2, Crown, PenLine, Plus, ShieldCheck, TrendingUp, User, XCircle} from 'lucide-react';
import {C, CX} from '../brand';
import {At, Card, Chip, DB, Flow, IconBadge, Meter, Ring, Text, Title, ease, lerp, pop, shake, useT, win} from '../lib';

const PY = 720, RY = 1030;
const R3 = [CX - 280, CX, CX + 280];

export const S6: React.FC = () => {
  const t = useT();
  const A = win(t, 123.4, 133.2), B = win(t, 133.2, 139.2), Cc = ease(t, 139.2, 0.4);
  const spread = ease(t, 127.6, 0.6);
  // two replicas spread apart to make room for the third
  const repX = (i: number) => (i === 0 ? lerp(CX - 150, R3[0], spread) : i === 1 ? lerp(CX + 150, R3[2], spread) : R3[1]);
  const dead = t > 135.8;
  const promote = ease(t, 136.7, 0.9);
  return (
    <>

      {A > 0 && (
        <div style={{opacity: A}}>
          <At x={CX} y={470}><Title t={t} a={123.6} text="Scaling reads gets easy" accent={['easy']} size={66} /></At>
          <At x={CX} y={555} s={pop(t, 126.8)}><Chip icon={TrendingUp} text="Traffic × 2" color={C.hi} solid size={28} /></At>

          {[0, 1, 2].map((i) => (
            <Flow key={i} t={t} a={i === 2 ? 128.1 : 124.0} b={99} x1={CX} y1={PY + 80} x2={repX(i)} y2={RY - 70} color={C.hi} n={1} period={1.5} size={10} />
          ))}
          <Flow t={t} a={129.4} b={99} x1={110} y1={PY} x2={CX - 90} y2={PY} color={C.hi} n={3} period={0.8} />
          <At x={110} y={PY} s={pop(t, 129.3)}><IconBadge icon={PenLine} size={74} color={C.hi} round /></At>

          <At x={CX} y={PY} s={pop(t, 123.8)}><DB kind="primary" size={140} label="PRIMARY" /></At>

          {[0, 1, 2].map((i) => {
            const s = i === 2 ? pop(t, 128.1) : pop(t, 124.2 + i * 0.15);
            const x = repX(i);
            return (
              <React.Fragment key={i}>
                <Flow t={t} a={131.5} b={99} x1={x} y1={1240} x2={x} y2={RY + 75} color={C.grey} n={2} period={0.9} />
                <At x={x} y={RY} s={s} o={s}><DB size={120} /></At>
                <At x={x} y={1240} o={ease(t, 131.5)}><IconBadge icon={User} size={58} round /></At>
              </React.Fragment>
            );
          })}
          <At x={CX} y={RY} s={pop(t, 127.7) * (1 - ease(t, 128.4, 0.3))} z={4}><IconBadge icon={Plus} size={90} color={C.hi} fill round /></At>
          <At x={CX} y={1145} o={ease(t, 132.0)}><Text hand size={30} color={C.muted}>reads shared · ~33% each</Text></At>
        </div>
      )}

      {B > 0 && (
        <div style={{opacity: B}}>
          <At x={CX} y={470}>
            <div style={{display: 'flex', alignItems: 'center', gap: 20, transform: `scale(${pop(t, 133.4)})`}}>
              <ShieldCheck size={84} color={C.hi} />
              <Text hand size={84} weight={800}>Resilience</Text>
            </div>
          </At>
          {R3.map((x, i) => (
            <Flow key={i} t={t} a={133.3} b={135.8} x1={CX} y1={PY + 80} x2={x} y2={RY - 70} color={C.hi} n={1} period={1.5} size={10} lineOnly />
          ))}
          <At x={CX + shake(t, dead && t < 136.6 ? 7 : 0) + lerp(0, 300, ease(t, 136.6, 0.8))} y={PY} s={lerp(1, 0.6, ease(t, 136.6, 0.8))} o={1 - 0.6 * ease(t, 136.6, 0.8)}>
            <DB kind={dead ? 'dead' : 'primary'} size={140} label={dead ? 'FAILED' : 'PRIMARY'} />
          </At>
          <At x={CX + 60 + lerp(0, 270, ease(t, 136.6, 0.8))} y={PY - 70} s={pop(t, 135.8)} z={5}><XCircle size={64} color={C.white} fill={C.hi} /></At>

          {[0, 2].map((i) => <At key={i} x={R3[i]} y={RY}><DB size={120} /></At>)}
          <At x={CX} y={lerp(RY, PY, promote)} s={lerp(1, 1.17, promote)}>
            <DB kind={promote > 0.6 ? 'primary' : 'replica'} size={120} label={promote > 0.6 ? 'NEW PRIMARY' : undefined} />
          </At>
          <At x={CX} y={lerp(RY, PY, promote)}><Ring t={t} a={137.4} size={260} /></At>
          <At x={CX} y={PY - 160} s={pop(t, 137.4)}><Crown size={70} color={C.hi} fill={C.hi} /></At>
        </div>
      )}

      {Cc > 0 && (
        <div style={{opacity: Cc}}>
          <At x={CX} y={470}><Title t={t} a={139.3} text="Heavy reports, no slowdown" accent={['no', 'slowdown']} size={70} /></At>
          {R3.map((x, i) => <Flow key={i} t={t} a={139.4} b={99} x1={CX} y1={PY + 80} x2={x} y2={RY - 70} color={C.hi} n={1} period={1.5} size={10} />)}
          <At x={CX} y={PY}><DB kind="primary" size={140} label="PRIMARY" /></At>
          {R3.map((x, i) => <At key={i} x={x} y={RY}><DB size={120} /></At>)}
          <Flow t={t} a={140.0} b={99} x1={R3[0]} y1={RY + 70} x2={R3[0]} y2={1150} color={C.grey} n={4} period={0.6} />
          <At x={R3[0]} y={1210} s={pop(t, 139.8)}><Chip icon={BarChart3} text="Big report" size={26} /></At>
          <Flow t={t} a={142.0} b={99} x1={R3[2]} y1={1150} x2={R3[2]} y2={RY + 70} color={C.grey} n={2} period={0.9} />
          <At x={R3[2]} y={1210} s={pop(t, 142.6)}><Chip icon={CheckCircle2} text="Users: fast" size={26} color={C.hi} solid /></At>
        </div>
      )}
    </>
  );
};
