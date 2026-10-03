import React from 'react';
import {AlertTriangle, Check, Clock, PenLine, RefreshCw, Split, X} from 'lucide-react';
import {C, CX, FS} from '../brand';
import {At, Card, Chip, DB, IconBadge, Text, Title, ease, lerp, pop, useT, win} from '../lib';

const Field: React.FC<{label: string; value: string; warn?: boolean; caret?: boolean}> = ({label, value, warn, caret}) => (
  <div>
    <Text size={20} color={C.muted} style={{letterSpacing: 1, marginBottom: 8}}>{label}</Text>
    <div style={{border: `2px solid ${warn ? C.hi : '#3f3f46'}`, borderRadius: 14, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10}}>
      <Text size={36} weight={800}>{value}{caret && <span style={{color: C.hi}}>|</span>}</Text>
      {warn && <AlertTriangle size={30} color={C.hi} style={{marginLeft: 'auto'}} />}
    </div>
  </div>
);

export const S7: React.FC = () => {
  const t = useT();
  const A = win(t, 144.6, 153.8), B = win(t, 153.8, 160.5), D = ease(t, 160.5, 0.4);
  const typed = 'Alexa'.slice(0, t < 147.7 ? 4 : 4 + Math.min(1, Math.floor((t - 147.7) / 0.2) + 1));
  const sync = ease(t, 151.8, 1.8);
  return (
    <>

      {A > 0 && (
        <div style={{opacity: A}}>
          <At x={CX} y={480}>
            <div style={{display: 'flex', alignItems: 'center', gap: 20, transform: `scale(${pop(t, 146.2)})`}}>
              <Clock size={78} color={C.hi} />
              <Text hand size={78} weight={800}>Replication <span style={{color: C.hi}}>lag</span></Text>
            </div>
          </At>

          <At x={CX - 215} y={790} s={pop(t, 147.3)}>
            <Card w={400} style={{display: 'flex', flexDirection: 'column', gap: 18}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 12}}><PenLine size={30} color={C.hi} /><Text size={28} weight={800}>Edit profile</Text></div>
              <Field label="NAME" value={typed} caret={t < 148.2} />
              <div style={{background: t > 148.2 ? C.hi : '#27272a', borderRadius: 14, padding: '10px 0', textAlign: 'center'}}>
                <Text size={26} weight={800} color={t > 148.2 ? C.white : C.white}>{t > 148.2 ? 'Saved' : 'Save'}</Text>
              </div>
              <Text size={22} color={C.hi}>→ PRIMARY · v2</Text>
            </Card>
          </At>

          <At x={CX + 215} y={790} s={pop(t, 149.2)}>
            <Card w={400} glow={t > 150.6} style={{display: 'flex', flexDirection: 'column', gap: 18}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                <RefreshCw size={30} color={C.white} style={{transform: `rotate(${ease(t, 149.2, 0.8) * 360}deg)`}} />
                <Text size={28} weight={800}>After refresh</Text>
              </div>
              <Field label="NAME" value="Alex" warn={t > 150.6} />
              <Text size={26} weight={800} color={t > 150.6 ? C.hi : C.muted}>{t > 150.6 ? 'Old data!' : 'Loading…'}</Text>
              <Text size={22} color={C.muted}>← REPLICA · v1</Text>
            </Card>
          </At>

          <At x={CX} y={1150} o={ease(t, 151.6)}>
            <div style={{width: 760}}>
              <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 12}}>
                <Text size={24} color={C.hi}>PRIMARY v2</Text>
                <Text size={24} color={sync >= 1 ? C.white : C.muted}>REPLICA {sync >= 1 ? 'v2 · synced' : 'v1 · catching up'}</Text>
              </div>
              <div style={{height: 14, borderRadius: 14, background: 'rgba(255,255,255,0.1)', overflow: 'hidden'}}>
                <div style={{width: `${lerp(15, 100, sync)}%`, height: '100%', background: C.hi, borderRadius: 14}} />
              </div>
            </div>
          </At>
        </div>
      )}

      {B > 0 && (
        <div style={{opacity: B}}>
          <At x={CX} y={480}><Title t={t} a={153.9} text="Common fixes" accent={['fixes']} size={84} /></At>
          {[
            {n: '1', title: 'Read from the primary', sub: 'right after a write · e.g. your own profile', a: 155.0},
            {n: '2', title: 'Accept eventual consistency', sub: 'where it doesn’t matter · e.g. like counts', a: 157.4},
          ].map((f, i) => {
            const p = ease(t, f.a, 0.5);
            return (
              <At key={i} x={CX} y={730 + i * 260} o={p} style={{transform: `translate(-50%,-50%) translateX(${(1 - p) * 80}px)`}}>
                <Card w={820} glow={i === 0 ? t < 157.4 : true} style={{display: 'flex', alignItems: 'center', gap: 28}}>
                  <div style={{width: 90, height: 90, borderRadius: 90, background: C.hi, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
                    <Text size={48} weight={800} color={C.white}>{f.n}</Text>
                  </div>
                  <div style={{whiteSpace: 'normal'}}>
                    <Text hand size={40}>{f.title}</Text>
                    <Text hand size={28} color={C.muted} style={{marginTop: 6}}>{f.sub}</Text>
                  </div>
                </Card>
              </At>
            );
          })}
        </div>
      )}

      {D > 0 && (
        <div style={{opacity: D}}>
          <At x={CX} y={470}><Title t={t} a={160.7} text="This pattern scales…" size={72} /></At>
          <At x={CX} y={640} s={pop(t, 161.7)}>
            <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
              <IconBadge icon={Check} size={96} color={C.white} round />
              <Text hand size={92} weight={800}>Reads</Text>
            </div>
          </At>
          <At x={CX} y={790} s={pop(t, 163.0)}>
            <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
              <IconBadge icon={X} size={96} color={C.hi} fill round />
              <Text hand size={92} weight={800} color={C.muted} style={{textDecoration: 'line-through', textDecorationColor: C.hi}}>Writes</Text>
            </div>
          </At>
          <At x={CX} y={930} s={pop(t, 164.0)}><Chip icon={Split} text="Write-heavy? → Sharding" color={C.hi} solid size={32} /></At>
          {['A–H', 'I–P', 'Q–Z'].map((k, i) => {
            const s = pop(t, 165.6 + i * 0.15);
            return <At key={k} x={CX - 270 + i * 270} y={1110} s={s} o={s}><DB kind="primary" size={100} label={`SHARD ${k}`} glow={0.4} /></At>;
          })}
        </div>
      )}
    </>
  );
};
