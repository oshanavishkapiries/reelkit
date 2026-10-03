import React from 'react';
import {Eye, PenLine, RefreshCw} from 'lucide-react';
import {C, CX, LOGO_AT} from '../brand';
import {At, Card, IconBadge, Text, Title, ease, useT, win} from '../lib';

export const S8: React.FC = () => {
  const t = useT();
  const A = win(t, 167.4, LOGO_AT); // the engine's Outro shows the logo from LOGO_AT
  return (
    <>
      {A > 0 && (
        <div style={{opacity: A}}>
          {[
            {icon: PenLine, text: <>Writes → <span style={{color: C.hi}}>Primary</span></>, a: 167.8, red: true},
            {icon: Eye, text: <>Reads → <span style={{color: C.hi}}>Replicas</span></>, a: 169.3},
            {icon: RefreshCw, text: <>Replication keeps them in sync</>, a: 170.8},
          ].map((r, i) => {
            const p = ease(t, r.a, 0.5);
            return (
              <At key={i} x={CX} y={520 + i * 165} o={p} style={{transform: `translate(-50%,-50%) translateX(${(1 - p) * -80}px)`}}>
                <Card w={820} style={{display: 'flex', alignItems: 'center', gap: 26, padding: '22px 28px'}}>
                  <IconBadge icon={r.icon} size={86} color={r.red ? C.hi : C.white} fill={!!r.red} />
                  <Text hand size={42}>{r.text}</Text>
                </Card>
              </At>
            );
          })}
          <At x={CX} y={1080}><Title t={t} a={172.8} text="Simple idea. Massive scale." accent={['Massive', 'scale.']} size={74} /></At>
        </div>
      )}

    </>
  );
};
