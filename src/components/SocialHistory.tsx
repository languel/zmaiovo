import { X } from 'lucide-react';
import { SocialWeb } from './SocialWeb';
import { useState } from 'react';
import { titles, CAST, CLAIMS, PEOPLE, type Proposal, type Person } from '../app/social/cast';
import { stanceLimits, stanceName, type SocialVillage } from '../app/social/simulation';

const point = (index: number) => {
  const angle = Math.PI * index / 3;
  return [220 + 153 * Math.cos(angle), 128 + 100 * Math.sin(angle)];
};
const stanceLabels = { favor: 'For', consider: 'Unsure', oppose: 'Against' };
const stanceLabel = (v: number) => stanceLabels[stanceName(v)];

function Trends({ village, idx, selected, select, at, heads }: {
  village: SocialVillage; idx: number; selected: Person; select: (id: Person) => void;
  at: (turn: number) => void; heads: Map<string, string>;
}) {
  const frames = village.trace;
  const frame = frames[idx];
  const [choice, setChoice] = useState<Proposal>('ration');
  const plan = frame.agenda.includes(choice) ? choice : frame.agenda[0];
  const status = frame.plans[plan];
  const span = frames.length - 1;
  const x = (i: number) => span ? i * 100 / span : 100;
  const y = (v: number) => 50 - 42 * v;
  return <div className="z-trends">
    <div className="z-topic">
      <select aria-label="Proposal" value={plan} onChange={e => setChoice(e.target.value as Proposal)}>
        {frame.agenda.map(id => <option key={id} value={id}>{titles[id]}</option>)}
      </select>
      <small>{status.enacted ? 'Active' : status.names.length ? 'Pledged' : 'Discussing'}</small>
    </div>
    {frame.people.map(({ id, stance }, j) => {
      const value = stance[plan];
      const name = CAST[id].name;
      // Leave gaps while a proposal is absent. A single observation is a dot.
      const segments: string[][] = [];
      frames.forEach((f, i) => {
        if (!f.agenda.includes(plan)) return;
        if (!frames[i-1]?.agenda.includes(plan)) segments.push([]);
        segments[segments.length-1].push(x(i) + ',' + y(f.people[j].stance[plan]));
      });
      return <div key={id} className="z-stance" data-mood={stanceName(value)} data-chosen={selected === id}>
        <button type="button" title={name} aria-label={name} aria-pressed={selected === id} onClick={() => select(id)}>
          <img src={heads.get(id)} alt="" />
        </button>
        <div className="z-plot" onClick={e => {
          const r = e.currentTarget.getBoundingClientRect();
          const index = Math.round((e.clientX-r.left)/r.width*span);
          if (frames[index]?.agenda.includes(plan)) { at(frames[index].turn); select(id); }
        }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={name+' · '+titles[plan]+' · '+stanceLabel(value)}>
            <defs>
              <linearGradient id={'belief-'+id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="100">
                <stop offset={y(stanceLimits.favor)/100} stopColor="#12634f"/>
                <stop offset={y(stanceLimits.favor)/100} stopColor="#795411"/>
                <stop offset={y(stanceLimits.oppose)/100} stopColor="#795411"/>
                <stop offset={y(stanceLimits.oppose)/100} stopColor="#922e24"/>
              </linearGradient>
            </defs>
            <path d="M0 50H100" stroke="var(--z-seam)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke"/>
            {segments.map((points,i) => <polyline key={i} points={points.length === 1 ? points[0]+' '+points[0] : points.join(' ')}
              fill="none" stroke={`url(#belief-${id})`} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>)}
          </svg>
          <span style={{left:x(idx)+'%', top:y(value)+'%'}} />
        </div>
        <strong>{stanceLabel(value)}</strong>
      </div>;
    })}
    <div className="z-time-key"><span>{span ? 'Earlier' : 'Opening'}</span><b>{CAST[selected].name}</b><span>Latest</span></div>
  </div>;
}

export function SocialHistory({ village, heads, close, rate, setRate, brain, busy }: {
  rate: number; setRate: (speed: number) => void; brain: string; busy: boolean;
  village: SocialVillage; heads: Map<string, string>; close: () => void;
}) {
  const [tab, setTab] = useState(() => new URLSearchParams(location.search).get('debug') === 'history' ? 'Trust' : 'Network');
  const [selected, select] = useState<Person>('stoyan');
  const [turn, seek] = useState<number>();
  const history = village.trace;
  const current = history.find(f => f.turn === turn) ?? history[history.length - 1];
  const idx = history.indexOf(current);
  const previous = history[idx - 1];
  const person = current.people[PEOPLE.indexOf(selected)];
  const [x, y] = point(PEOPLE.indexOf(selected));
  const events = village.lines.slice(previous?.end ?? Math.max(0, current.end - 2), current.end);
  const at = (t: number) => seek(t === village.turn ? undefined : t);
  return <section id="z-history" className="z-history" aria-label="Psychohistory">
    <header><h2>Psychohistory</h2><button className="z-history-close" aria-label="Close Psychohistory" onClick={close}><X aria-hidden="true" /></button></header>
    <div className="z-playback">
      {['Trust','Beliefs','Network'].map(name => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
      <select aria-label="Story pace" value={rate} onChange={e => setRate(Number(e.target.value))}>
        <option value={0}>Story pace</option>
        {[1,2,5,10,100].map(n => <option key={n} value={n}>{n}×</option>)}
      </select>
    </div>
    <p>{brain}{rate > 0 && ' · silent'}{busy ? ' · performing…' : ''} · {current.phase}</p>
    {history.some(frame => frame.phase !== history[0].phase) && <nav aria-label="Story phases">{history.map((frame, i) => frame.phase !== history[i - 1]?.phase &&
      <button key={frame.turn} aria-pressed={frame.phase === current.phase && frame.turn <= current.turn && !history.slice(i+1, idx+1).some(f => f.phase !== frame.phase)}
        onClick={() => at(frame.turn)}>{frame.phase}</button>)}</nav>}
    <label>Turn {current.turn}
      <input aria-label="Inspect turn" type="range" min={history[0].turn} max={village.turn} value={current.turn} onChange={e => at(+e.target.value)} />
      <button onClick={() => seek(undefined)}>{turn === undefined ? 'Live' : 'Latest'}</button>
    </label>
    {tab === 'Network' && <SocialWeb frame={current} heads={heads} selected={selected} select={select}/>}
    {tab === 'Beliefs' ? <Trends heads={heads} village={village} idx={idx} selected={selected} select={select} at={at}/> : null}
    <div>{events.length ? events.map(l => <p key={l.id}><b>{l.speaker}{l.listener && ' → ' + l.listener}</b> {l.text} {l.brain && <small>· {l.brain}</small>}</p>) : 'Listening'}</div>
    {tab === 'Trust' && <>
    <svg viewBox="0 0 440 267" aria-label="Trust from the selected villager to each other person">
      {PEOPLE.map((id, i) => {
        if (id === selected) return null;
        const [a,b] = point(i);
        const trust = person.trust[id] ?? .76;
        return <line key={id} x1={x} y1={y} x2={a} y2={b} stroke={trust < .7 ? '#922e24' : '#326854'}
          strokeWidth={1+4*trust} strokeDasharray={person.trust[id] === undefined ? '2 5' : '7 2'} />;
      })}
      {PEOPLE.map((id, i) => {
        const [a,b] = point(i);
        return <g key={id} role="button" tabIndex={0} aria-label={CAST[id].name} onClick={() => select(id)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } }} transform={`translate(${a} ${b})`}>
          <circle r="23" stroke={id === selected ? '#922e24' : '#9d7d61'} strokeWidth={id === selected ? 3 : 1}/>
          <image href={heads.get(id)} x="-19" y="-19" width="38" height="38"/>
          <text y="38" textAnchor="middle">{CAST[id].name}{id !== selected && ' ' + Math.round(100*(person.trust[id] ?? .76))}</text>
        </g>;
      })}
    </svg>
    <p>Trust from {CAST[selected].name} · dotted lines use the default of 76</p></>}
    <h3>{CAST[selected].name}</h3><p>{person.objective}</p>
    {current.agenda.map(plan => {
      const value = person.stance[plan];
      const prior = previous?.people[PEOPLE.indexOf(selected)].stance[plan] ?? value;
      const status = current.plans[plan];
      return <div key={plan} className="z-belief">
        <b>{titles[plan]}</b>
        <span>{prior !== undefined && stanceName(prior) !== stanceName(value) && stanceLabel(prior) + ' → '}{stanceLabel(value)}</span>
        <span>{status.enacted ? 'Active' : status.names.length ? 'Pledged' : 'Discussing'} · {status.names.join(', ') || '—'}</span>
      </div>;
    })}

    {person.claims.map(c => <p key={c}>{CLAIMS[c].account}</p>)}
    {person.witnessed && <p>Witnessed the soil hold water.</p>}
  </section>;
}
