import React from 'react';
import {CheckCircle2, Code2, FileText, Loader2, PenLine, Search, Server, TrendingUp, User, AlertTriangle, Eye} from 'lucide-react';
import {C, CX, FS} from '../brand';
import {At, Card, Chip, DB, Flow, IconBadge, Phone, Ring, Text, Title, ease, lerp, pop, shake, useT, win} from '../lib';

const RING = Array.from({length: 10}).map((_, i) => {
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
  return {x: CX + Math.cos(a) * 370, y: 900 + Math.sin(a) * 300};
});

const PhoneScreen: React.FC<{t: number}> = ({t}) => {
  const users = Math.round(lerp(1200, 48000, ease(t, 3.1, 1.8)));
  const graph = ease(t, 0.3, 2.2);
  const loading = t > 5.2;
  return (
    <div style={{position: 'absolute', inset: 0, padding: '60px 22px 22px', display: 'flex', flexDirection: 'column', gap: 18}}>
      <Text size={22} color={C.muted}>LIVE USERS</Text>
      <Text size={50} weight={800}>{users.toLocaleString('en-US')}</Text>
      <svg width={250} height={150} style={{overflow: 'visible'}}>
        <polyline points="0,140 40,128 80,132 120,100 160,90 200,40 250,8" fill="none" stroke={C.hi} strokeWidth={6}
          strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - graph} />
      </svg>
      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
        <TrendingUp color={C.hi} size={34} />
        <Text size={26} color={C.hi}>Trending #1</Text>
      </div>
      {loading && (
        <div style={{position: 'absolute', inset: 0, background: 'rgba(5,5,5,0.92)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, opacity: ease(t, 5.2, 0.3)}}>
          <Loader2 size={90} color={C.white} style={{transform: `rotate(${t * 360}deg)`}} />
          <Text size={28} color={C.muted}>Loading…</Text>
        </div>
      )}
    </div>
  );
};

export const S1: React.FC = () => {
  const t = useT();
  const A = win(t, 0, 7.6), B = win(t, 7.6, 10.6), D = ease(t, 10.6, 0.4);
  const err = pop(t, 6.8);
  const overload = t > 12.7;
  return (
    <>

      {A > 0 && (
        <div style={{opacity: A}}>
          <At x={CX} y={480}><Title t={t} a={0.1} text="Your app goes viral overnight" accent={['viral']} size={72} /></At>
          {RING.map((p, i) => {
            const s = pop(t, 3.1 + i * 0.07);
            return <At key={i} x={p.x} y={p.y + 40} s={s * 0.9} o={s}><IconBadge icon={User} size={64} round color={i % 4 === 0 ? C.hi : C.white} /></At>;
          })}
          <At x={CX + shake(t, t > 6.8 && t < 7.4 ? 8 : 0)} y={940} s={0.85 + 0.15 * pop(t, 0.2)}>
            <Phone w={300} h={540}><PhoneScreen t={t} /></Phone>
          </At>
          <At x={CX} y={1170} s={err} o={err} z={4}><Chip icon={AlertTriangle} text="504 · Checkout timed out" color={C.hi} solid size={30} /></At>
        </div>
      )}

      {B > 0 && (
        <div style={{opacity: B}}>
          <At x={CX} y={800}>
            <Card w={680}>
              <Text size={26} color={C.muted} style={{letterSpacing: 1, marginBottom: 18}}>DIAGNOSIS</Text>
              {[
                {icon: Code2, label: 'Your code', at: 8.4},
                {icon: Server, label: 'Your servers', at: 9.8},
              ].map((r, i) => {
                const ok = pop(t, r.at);
                return (
                  <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24, padding: '18px 0', opacity: ease(t, 7.7 + i * 1.3, 0.4)}}>
                    <IconBadge icon={r.icon} size={84} />
                    <Text hand size={46} style={{flex: 1}}>{r.label}</Text>
                    <div style={{transform: `scale(${ok})`}}><CheckCircle2 size={64} color={C.white} /></div>
                  </div>
                );
              })}
            </Card>
          </At>
        </div>
      )}

      {D > 0 && (
        <div style={{opacity: D}}>
          <At x={CX} y={470}><Title t={t} a={10.7} text="The real bottleneck?" accent={['bottleneck']} size={80} /></At>
          {RING.filter((_, i) => i % 2 === 1).map((p, i) => (
            <React.Fragment key={i}>
              <Flow t={t} a={12.4} b={99} x1={p.x} y1={p.y + 40} x2={CX} y2={900} color={i % 2 ? C.hi : C.white} n={3} period={0.9} />
              <At x={p.x} y={p.y + 40} s={pop(t, 12.2 + i * 0.05)}><IconBadge icon={User} size={64} round /></At>
            </React.Fragment>
          ))}
          <At x={CX} y={900}><Ring t={t} a={12.7} size={300} /></At>
          <At x={CX + shake(t, overload ? 5 : 0)} y={900} s={pop(t, 12.2)}>
            <DB kind={overload ? 'primary' : 'replica'} size={170} label="ONE DATABASE" glow={overload ? 1 + 0.5 * Math.sin(t * 12) : 0.6} />
          </At>
          {[
            {icon: Eye, text: 'Reads', x: CX - 250, y: 700},
            {icon: PenLine, text: 'Writes', x: CX + 250, y: 700},
            {icon: Search, text: 'Search', x: CX - 270, y: 1180},
            {icon: FileText, text: 'Reports', x: CX + 270, y: 1180},
          ].map((c, i) => {
            const s = pop(t, 13.2 + i * 0.15);
            return <At key={i} x={c.x} y={c.y} s={s} o={s}><Chip icon={c.icon} text={c.text} color={i === 1 ? C.hi : C.white} /></At>;
          })}
        </div>
      )}
    </>
  );
};
