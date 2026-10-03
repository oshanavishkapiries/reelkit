import React from 'react';
import {Eye, LayoutDashboard, Pencil, Search, ShoppingCart, Smartphone, Trash2} from 'lucide-react';
import {C, CX} from '../brand';
import {At, Card, Chip, DB, Flow, IconBadge, Text, Title, ease, pop, useT, win} from '../lib';

const REP = [CX - 290, CX, CX + 290];
const PY = 680, RY = 1070;

export const S3: React.FC = () => {
  const t = useT();
  const T = win(t, 34.9, 39.3);
  const D = ease(t, 39.3, 0.4);
  const app = pop(t, 55.0);
  const chipsOut = 1 - ease(t, 54.7, 0.4);
  return (
    <>

      {T > 0 && (
        <div style={{opacity: T}}>
          <At x={CX} y={760}><Title t={t} a={35.1} text="Primary – Replica" accent={['Replica']} size={104} /></At>
          <At x={CX} y={900} o={ease(t, 37.1)}>
            <Text hand size={40} color={C.muted}>traditionally called <span style={{color: C.white, fontWeight: 800}}>master / slave</span></Text>
          </At>
        </div>
      )}

      {D > 0 && (
        <div style={{opacity: D}}>
          {/* replication links */}
          {REP.map((x, i) => (
            <Flow key={i} t={t} a={47.4 + i * 0.15} b={99} x1={CX} y1={PY + 60} x2={x} y2={RY - 70} color={C.hi} n={2} period={1.4} size={12} lineOnly={t < 49.0} />
          ))}

          {/* app traffic */}
          <Flow t={t} a={55.7} b={99} x1={CX} y1={500} x2={CX} y2={PY - 110} color={C.hi} n={2} period={0.7} />
          <Flow t={t} a={57.0} b={99} x1={CX - 130} y1={480} x2={REP[0]} y2={RY - 90} color={C.grey} n={3} period={1.0} />
          <Flow t={t} a={57.0} b={99} x1={CX + 130} y1={480} x2={REP[2]} y2={RY - 90} color={C.grey} n={3} period={1.0} />
          <Flow t={t} a={57.1} b={99} x1={CX + 150} y1={500} cx={900} cy={780} x2={CX + 50} y2={RY - 90} color={C.grey} n={3} period={1.1} />

          <At x={CX} y={455} s={app} o={app}>
            <Card w={400} style={{padding: '18px 26px', display: 'flex', alignItems: 'center', gap: 20}}>
              <IconBadge icon={Smartphone} size={66} />
              <Text hand size={38}>Your App</Text>
            </Card>
          </At>

          <At x={CX} y={PY} s={pop(t, 40.4)}>
            <DB kind="primary" size={140} label="PRIMARY" />
          </At>

          {[
            {icon: ShoppingCart, text: 'Orders', x: CX - 270, a: 43.6},
            {icon: Pencil, text: 'Updates', x: CX, a: 44.4},
            {icon: Trash2, text: 'Deletes', x: CX + 270, a: 44.9},
          ].map((c, i) => {
            const s = pop(t, c.a);
            return <At key={i} x={c.x} y={925} s={s} o={Math.min(s, chipsOut)}><Chip icon={c.icon} text={c.text} color={C.hi} size={26} /></At>;
          })}

          {REP.map((x, i) => {
            const s = pop(t, 47.4 + i * 0.2);
            return <At key={i} x={x} y={RY} s={s} o={s}><DB size={115} label="REPLICA" /></At>;
          })}

          {[
            {icon: Eye, text: 'Browse', a: 52.2},
            {icon: Search, text: 'Search', a: 52.9},
            {icon: LayoutDashboard, text: 'Dashboards', a: 53.6},
          ].map((c, i) => {
            const s = pop(t, c.a);
            return <At key={i} x={REP[i]} y={1265} s={s} o={Math.min(s, chipsOut)}><Chip icon={c.icon} text={c.text} size={24} /></At>;
          })}

          <At x={CX - 200} y={1265} o={ease(t, 55.7)}><Chip text="Writes → Primary" color={C.hi} solid size={26} /></At>
          <At x={CX + 200} y={1265} o={ease(t, 57.0)}><Chip text="Reads → Replicas" size={26} /></At>
        </div>
      )}
    </>
  );
};
