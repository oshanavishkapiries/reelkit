import React from 'react';
import {BarChart3, CheckCircle2, Clock, Eye, Headphones, HeartPulse, ScrollText, Search, ShoppingCart, Star, Tag, User} from 'lucide-react';
import {C, CX} from '../brand';
import {At, Card, Chip, DB, Flow, IconBadge, Mover, Phone, Ring, Text, Title, ease, pop, useT, win} from '../lib';

const PX = 250, PY = 830; // phone
const P = {x: 740, y: 560}; // primary
const R1 = {x: 620, y: 960}, R2 = {x: 850, y: 960};

const ProductScreen: React.FC<{t: number}> = ({t}) => {
  const press = t > 93.25 && t < 93.6 ? 0.92 : 1;
  return (
    <div style={{position: 'absolute', inset: 0, padding: '52px 18px 18px', display: 'flex', flexDirection: 'column', gap: 12}}>
      <div style={{background: C.hi, borderRadius: 14, padding: '8px 12px', textAlign: 'center'}}><Text size={22} weight={800} color={C.white}>FLASH SALE −50%</Text></div>
      <div style={{height: 170, borderRadius: 18, background: 'linear-gradient(135deg,#27272a,#0a0a0a)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <Headphones size={100} color={C.white} strokeWidth={1.6} />
      </div>
      <Text size={26} weight={800}>Wireless Pro</Text>
      <div style={{display: 'flex', gap: 4}}>{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={20} color={C.hi} fill={i < 4 ? C.hi : 'none'} />)}</div>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
        <Text size={40} weight={800}>$49</Text>
        <Text size={24} color={C.muted} style={{textDecoration: 'line-through'}}>$99</Text>
      </div>
      <div style={{marginTop: 'auto', position: 'relative', background: C.hi, borderRadius: 16, padding: '14px 0', textAlign: 'center', transform: `scale(${press})`,
        boxShadow: t > 93.2 ? '0 0 30px rgba(255,255,255,0.15)' : 'none'}}>
        <Text size={26} weight={800} color={C.white}>Buy now</Text>
      </div>
    </div>
  );
};

const ConfirmScreen: React.FC<{t: number}> = ({t}) => (
  <div style={{position: 'absolute', inset: 0, padding: '70px 20px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16}}>
    <div style={{transform: `scale(${pop(t, 104.1)})`}}><CheckCircle2 size={110} color={C.hi} /></div>
    <Text size={30} weight={800}>Order confirmed</Text>
    <Text mono size={26} color={C.muted}>#4821</Text>
    <div style={{width: '100%', marginTop: 10, borderRadius: 16, border: '2px solid #27272a', padding: 14, display: 'flex', gap: 12, alignItems: 'center'}}>
      <Headphones size={40} color={C.white} />
      <div><Text size={22}>Wireless Pro</Text><Text size={20} color={C.muted}>1 × $49</Text></div>
    </div>
    <Text size={20} color={C.muted} style={{marginTop: 'auto'}}>read from PRIMARY</Text>
  </div>
);

const ReportCard: React.FC<{t: number}> = ({t}) => (
  <Card w={330} style={{padding: 24}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18}}>
      <BarChart3 size={36} color={C.hi} />
      <Text size={28} weight={800}>Sales report</Text>
    </div>
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 14, height: 200}}>
      {[0.35, 0.55, 0.45, 0.8, 0.65, 1].map((h, i) => (
        <div key={i} style={{flex: 1, height: `${h * 100 * ease(t, 113.6 + i * 0.12, 0.6)}%`, borderRadius: 8, background: i === 5 ? C.hi : '#52525b'}} />
      ))}
    </div>
    <Text size={22} color={C.muted} style={{marginTop: 14}}>12,480 orders · $611k</Text>
  </Card>
);

export const S5: React.FC = () => {
  const t = useT();
  const A = win(t, 76.95, 81.4);
  const M = win(t, 81.3, 118.3);
  const F = ease(t, 118.3, 0.4);
  const phoneO = 1 - ease(t, 111.6, 0.5);
  const report = ease(t, 112.6, 0.5);
  const lag = t > 108.6 && t < 111.6;
  return (
    <>

      {A > 0 && (
        <div style={{opacity: A}}>
          <At x={CX} y={560}><Title t={t} a={77.2} text="Let's see it in action" accent={['action']} size={84} /></At>
          <At x={CX} y={880} s={pop(t, 80.4)}><IconBadge icon={Tag} size={220} color={C.hi} fill /></At>
          <At x={CX} y={1090} o={ease(t, 79.1)}><Text hand size={48}>Online store · <span style={{color: C.hi}}>Flash sale</span></Text></At>
        </div>
      )}

      {M > 0 && (
        <div style={{opacity: M}}>
          {/* replication links primary -> replicas */}
          <Flow t={t} a={81.6} b={99} x1={P.x} y1={P.y + 90} x2={R1.x} y2={R1.y - 75} color={C.hi} n={t > 100.2 && t < 103 ? 3 : 1} period={t > 100.2 && t < 103 ? 0.5 : 1.6} size={12} lineOnly={t < 100.2} />
          <Flow t={t} a={81.6} b={99} x1={P.x} y1={P.y + 90} x2={R2.x} y2={R2.y - 75} color={C.hi} n={t > 100.2 && t < 103 ? 3 : 1} period={t > 100.2 && t < 103 ? 0.5 : 1.6} size={12} lineOnly={t < 100.2} />

          {/* shoppers reading from replicas */}
          <Flow t={t} a={84.2} b={111.6} x1={PX + 150} y1={760} x2={R1.x - 70} y2={R1.y - 20} color={C.grey} n={t > 90 ? 6 : 3} period={t > 90 ? 0.8 : 1.2} />
          <Flow t={t} a={89.0} b={111.6} x1={PX + 150} y1={640} cx={620} cy={760} x2={R2.x - 60} y2={R2.y - 60} color={C.grey} n={5} period={1.0} />

          {/* confirmation page reads from primary */}
          <Flow t={t} a={104.6} b={111.4} x1={P.x - 80} y1={P.y} x2={PX + 150} y2={640} color={C.hi} n={3} period={0.9} />
          <At x={330} y={470} o={win(t, 104.8, 111.4)}><Chip text="Reads from PRIMARY" color={C.hi} size={24} /></At>

          {/* order travels to primary */}
          <Mover t={t} a={94.4} dur={2.0} x1={PX} y1={1040} cx={420} cy={520} x2={P.x} y2={P.y}>
            <Chip icon={ShoppingCart} text="ORDER #4821" color={C.hi} solid size={24} mono />
          </Mover>

          <At x={PX} y={PY} o={phoneO}>
            <Phone w={300} h={560}>
              {t < 103.9 ? <ProductScreen t={t} /> : <ConfirmScreen t={t} />}
            </Phone>
          </At>
          <At x={PX} y={1040}><Ring t={t} a={93.3} size={160} /></At>
          {t > 93.2 && t < 94.2 && <At x={PX + 60} y={1070} s={pop(t, 93.2)} z={6}><IconBadge icon={User} size={56} round /></At>}

          {report > 0 && (
            <>
              <Flow t={t} a={114.6} b={118.3} x1={R1.x - 70} y1={R1.y} x2={PX + 170} y2={820} color={C.grey} n={6} period={0.7} size={18} />
              <At x={PX} y={830} s={0.9 + 0.1 * report} o={report}><ReportCard t={t} /></At>
            </>
          )}

          <At x={P.x} y={P.y} s={pop(t, 81.6)}><DB kind="primary" size={140} label="PRIMARY" /></At>
          <At x={P.x} y={P.y}><Ring t={t} a={96.4} size={230} /></At>
          <At x={P.x + 80} y={P.y - 70} s={pop(t, 98.0)} o={win(t, 98.0, 103.0)}><CheckCircle2 size={56} color={C.white} fill={C.hi} /></At>
          <At x={P.x} y={800} o={win(t, 98.9, 103.0)} s={pop(t, 98.9)}><Chip icon={ScrollText} text="log: INSERT #4821" mono size={22} color={C.hi} /></At>

          {[R1, R2].map((r, i) => {
            const s = pop(t, 82.0 + i * 0.2);
            const dim = i === 1 && lag ? 0.45 : 1;
            return (
              <React.Fragment key={i}>
                <At x={r.x} y={r.y} s={s} o={s * dim}><DB size={120} label="REPLICA" /></At>
                <At x={r.x} y={r.y}><Ring t={t} a={101.2 + i * 0.15} size={180} color={C.hi} /></At>
              </React.Fragment>
            );
          })}

          {[
            {icon: Eye, text: 'Browse', x: 615, y: 1150, a: 86.0},
            {icon: Search, text: 'Search', x: 845, y: 1150, a: 86.6},
            {icon: Star, text: 'Reviews', x: 730, y: 1230, a: 87.2},
          ].map((c, i) => {
            const s = pop(t, c.a);
            return <At key={i} x={c.x} y={c.y} s={s} o={Math.min(s, 1 - ease(t, 102.6, 0.4))}><Chip icon={c.icon} text={c.text} size={22} /></At>;
          })}


          <At x={R2.x} y={1170} s={pop(t, 109.9)} o={win(t, 109.9, 111.6)}><Chip icon={HeartPulse} text="1 beat behind" size={22} color={C.muted} /></At>
          <At x={P.x} y={800} s={pop(t, 115.3)} o={win(t, 115.3, 118.3)}><Chip icon={CheckCircle2} text="Checkouts still fast" size={22} color={C.hi} solid /></At>
        </div>
      )}

      {F > 0 && (
        <div style={{opacity: F}}>
          <At x={CX} y={500}><Title t={t} a={118.5} text="Same data. Different jobs." accent={['Different', 'jobs.']} size={80} /></At>
          {[
            {kind: 'primary' as const, x: CX - 290, label: 'PRIMARY', job: 'Orders', icon: ShoppingCart},
            {kind: 'replica' as const, x: CX, label: 'REPLICA', job: 'Browsing', icon: Eye},
            {kind: 'replica' as const, x: CX + 290, label: 'REPLICA', job: 'Reports', icon: BarChart3},
          ].map((c, i) => {
            const s = pop(t, 119.3 + i * 0.25);
            const best = 1 + 0.08 * Math.max(0, Math.sin((t - 120.3 - i * 0.3) * 4)) * (t > 120.3 ? 1 : 0);
            return (
              <React.Fragment key={i}>
                <At x={c.x} y={830} s={s * best} o={s}><DB kind={c.kind} size={130} label={c.label} /></At>
                <At x={c.x} y={1080} s={s} o={s}><Chip icon={c.icon} text={c.job} size={26} color={c.kind === 'primary' ? C.hi : C.white} /></At>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </>
  );
};
