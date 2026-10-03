import React from 'react';
import {DollarSign, Eye, Hourglass, PenLine, ShoppingCart} from 'lucide-react';
import {C, CX, FS} from '../brand';
import {At, Chip, DB, Flow, IconBadge, Meter, Ring, Text, Title, ease, lerp, pop, shake, useT, win} from '../lib';

export const S2: React.FC = () => {
  const t = useT();
  const A = win(t, 15.4, 22.1), B = win(t, 22.1, 26.8), Cc = win(t, 26.8, 31.6), D = ease(t, 31.6, 0.4);
  const load = lerp(0.3, 1, ease(t, 22.6, 2.7));
  const grow = ease(t, 27.4, 3.2);
  const sp = ease(t, 33.1, 0.9);
  return (
    <>

      {A > 0 && (
        <div style={{opacity: A}}>
          <At x={CX} y={490}><Title t={t} a={15.6} text="Apps read far more than they write" accent={['read', 'write']} size={68} /></At>
          {Array.from({length: 48}).map((_, i) => {
            const c = i % 6, r = Math.floor(i / 6);
            const p = pop(t, 19.3 + i * 0.016);
            return <At key={i} x={130 + c * 62} y={700 + r * 50} s={p} o={p}><Eye size={38} color={i % 7 === 3 ? C.muted : C.white} strokeWidth={2} /></At>;
          })}
          <At x={285} y={1150} o={ease(t, 19.8)}><Chip icon={Eye} text="1,000 look" /></At>
          <At x={545} y={870} o={ease(t, 20.4)}><Text hand size={52} weight={800} color={C.muted}>vs</Text></At>
          <At x={760} y={870} s={pop(t, 20.6)}><IconBadge icon={ShoppingCart} size={170} color={C.hi} fill /></At>
          <At x={760} y={1150} o={ease(t, 21.0)}><Chip icon={ShoppingCart} text="1 buys" color={C.hi} /></At>
        </div>
      )}

      {B > 0 && (
        <div style={{opacity: B}}>
          <At x={CX} y={480}><Title t={t} a={22.2} text="Reads and writes fight" accent={['fight']} size={76} /></At>
          {[{x: 140, y: 660}, {x: 140, y: 1080}].map((p, i) => (
            <React.Fragment key={'r' + i}>
              <Flow t={t} a={22.5} b={99} x1={p.x} y1={p.y} x2={CX - 40} y2={870} color={C.grey} n={4} period={lerp(0.9, 2.2, ease(t, 24.5, 1.5))} />
              <At x={p.x} y={p.y}><IconBadge icon={Eye} size={86} /></At>
            </React.Fragment>
          ))}
          {[{x: 864, y: 660}, {x: 864, y: 1080}].map((p, i) => (
            <React.Fragment key={'w' + i}>
              <Flow t={t} a={23.1} b={99} x1={p.x} y1={p.y} x2={CX + 40} y2={870} color={C.hi} n={4} period={lerp(0.9, 2.2, ease(t, 24.5, 1.5))} />
              <At x={p.x} y={p.y}><IconBadge icon={PenLine} size={86} color={C.hi} /></At>
            </React.Fragment>
          ))}
          <At x={CX} y={870}><Ring t={t} a={23.4} size={280} /></At>
          <At x={CX + shake(t, t > 25.1 ? 5 : 0)} y={870}><DB kind={load > 0.9 ? 'primary' : 'replica'} size={200} /></At>
          <At x={CX + 140} y={730} s={pop(t, 25.5)}><IconBadge icon={Hourglass} size={80} color={C.hi} round /></At>
          <At x={CX} y={1170}><Meter v={load} label="DB LOAD" w={440} /></At>
        </div>
      )}

      {Cc > 0 && (
        <div style={{opacity: Cc}}>
          <At x={CX} y={470}><Title t={t} a={26.9} text="Bigger server?" size={84} /></At>
          {(() => {
            const o = ease(t, 30.4, 0.3);
            return (
              <>
                <div style={{position: 'absolute', left: 80, top: 640, width: 850, borderTop: `4px dashed ${C.hi}`, opacity: o}} />
                <At x={CX} y={642} o={o} s={1 + 0.15 * pop(t, 30.7) - 0.15 * ease(t, 31.0)}>
                  <div style={{background: '#000', padding: '0 18px'}}><Text size={28} color={C.hi} style={{letterSpacing: 1}}>HARDWARE CEILING</Text></div>
                </At>
              </>
            );
          })()}
          <At x={CX + shake(t, t > 30.7 && t < 31.2 ? 6 : 0)} y={lerp(980, 900, grow)} s={lerp(1, 1.75, grow)}>
            <DB kind="replica" size={190} glow={0.4} />
          </At>
          {[{x: 150, y: 860, a: 28.9}, {x: 860, y: 780, a: 29.1}, {x: 860, y: 1080, a: 29.3}].map((d, i) => (
            <At key={i} x={d.x} y={d.y} s={pop(t, d.a)}><IconBadge icon={DollarSign} size={96} color={C.hi} fill round /></At>
          ))}
        </div>
      )}

      {D > 0 && (
        <div style={{opacity: D}}>
          <At x={CX} y={490}><Title t={t} a={31.7} text="There's a smarter way: split the work" accent={['split', 'work']} size={66} /></At>
          <At x={lerp(CX, CX - 250, sp)} y={lerp(880, 1060, sp)} o={sp}><DB size={150} /></At>
          <At x={lerp(CX, CX + 250, sp)} y={lerp(880, 1060, sp)} o={sp}><DB size={150} /></At>
          <At x={CX} y={lerp(880, 760, sp)}><DB kind={sp > 0.5 ? 'primary' : 'replica'} size={180} /></At>
        </div>
      )}
    </>
  );
};
