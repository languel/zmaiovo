import { SocialWeb } from './SocialWeb';
import { useState } from 'react';
import { titles, CAST, CLAIMS, PEOPLE, type Person } from '../app/social/cast';
import type { SocialVillage } from '../app/social/simulation';

const point = (index: number) => {
  const angle = Math.PI * index / 3;
  return [220 + 153 * Math.cos(angle), 128 + 100 * Math.sin(angle)];
};
const score = (v: number) => (v > 0 ? '+' : '') + Math.round(100 * v);

const colors = ['#99291d','#19695a','#805192','#216296','#a45612','#4d641c'];

function Trends({ village, idx, selected, select, at }: {
  village: SocialVillage; idx: number; selected: Person; select: (id: Person) => void; at: (turn: number) => void;
}) {
  const frames = village.trace;
  const frame = frames[idx];
  const span = Math.max(1, frames.length - 1);
  const x = (i: number) => i * 200 / span;
  const y = (v: number) => 31 - 28 * v;
  return <div className="z-trends" style={{gridTemplateColumns: `7rem repeat(${frame.agenda.length},minmax(8.5rem,1fr))`}}>
    <div><b>Villager</b>{frame.agenda.map(plan => <b key={plan}>{titles[plan]}</b>)}</div>
    {frame.people.map(({ id, stance }, j) => <div key={id} data-chosen={selected === id}>
      <button style={{ color: colors[j] }} onClick={() => select(id)}>{CAST[id].name}</button>
      {frame.agenda.map(plan => (
        <div key={plan} className="z-plot">
          <svg viewBox="0 0 200 62" preserveAspectRatio="none" role="img" aria-label={CAST[id].name+' '+plan+' '+score(stance[plan])}
            onClick={e => {
              const r = e.currentTarget.getBoundingClientRect();
              at(frames[Math.round((e.clientX-r.left)/r.width*(frames.length-1))].turn);
              select(id);
            }}>
            {frames.map((f,i) => f.plans[plan].enacted && <rect key={i} x={x(i)} width={200/span+.2} height="62" fill="#27685420"/>)}
            <path d="M0 31H200" stroke="#ad9073"/>
            <path d={`M0 ${y(.53)}H200`} stroke="#925539" strokeDasharray="3 4"/>
            <polyline points={frames.map((f,i)=>f.agenda.includes(plan) ? x(i)+','+y(f.people[j].stance[plan]) : '').join(' ')}
              stroke={colors[j]} strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke"/>
            <path d={`M${x(idx)} 0v62`} stroke="#492e22"/>
            <circle cx={x(idx)} cy={y(stance[plan])} r="4" fill={colors[j]}/>
          </svg>
          <strong>{score(stance[plan])}</strong>
        </div>
      ))}
    </div>)}
    <div><span>Turns</span>{frame.agenda.map(i => <span key={i}>{frames[0].turn} — {village.turn}</span>)}</div>
    <p>−100 to +100 · dashed line at +53 · green shading during agreements</p>
  </div>;
}

export function SocialHistory({ village, heads, close, rate, setRate, brain, busy, paused, togglePause }: {
  paused: boolean; togglePause: () => void;
  rate: number; setRate: (speed: number) => void; brain: string; busy: boolean;
  village: SocialVillage; heads: Map<string, string>; close: () => void;
}) {
  const [tab, setTab] = useState(() => new URLSearchParams(location.search).get('debug') === 'network' ? 'Network' : 'Trust');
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
  return <section className="z-history" aria-label="Psychohistory">
    <header><h2>Psychohistory</h2><button onClick={close}>Close</button></header>
    <div className="z-playback">
      {['Trust','Beliefs','Network'].map(name => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
      <div role="group" aria-label="Simulation speed">
        <button type="button" aria-pressed={paused} onClick={togglePause}>{paused ? 'Resume' : 'Pause'}</button>
        {[0,1,2,5,10].map(n => <button key={n} aria-pressed={rate === n} onClick={() => setRate(n)}
          title={n ? n + ' turns per second, silent' : 'Story pace'}>{n ? n + '/s' : 'Story pace'}</button>)}
      </div>
    </div>
    <p>{brain}{rate > 0 && ' · silent'}{busy ? ' · performing…' : ''} · {current.phase}</p>
    <nav>{history.map((frame, i) => frame.phase !== history[i - 1]?.phase &&
      <button key={frame.turn} aria-pressed={frame.phase === current.phase && frame.turn <= current.turn && !history.slice(i+1, idx+1).some(f => f.phase !== frame.phase)}
        onClick={() => at(frame.turn)}>{frame.phase}</button>)}</nav>
    <label>Turn {current.turn}
      <input aria-label="Inspect turn" type="range" min={history[0].turn} max={village.turn} value={current.turn} onChange={e => at(+e.target.value)} />
      <button onClick={() => seek(undefined)}>{turn === undefined ? 'Live' : 'Latest'}</button>
    </label>
    {tab === 'Network' && <SocialWeb frame={current} heads={heads} selected={selected} select={select}/>}
    {tab === 'Beliefs' ? <Trends village={village} idx={idx} selected={selected} select={select} at={at}/> : null}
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
        <span>{prior !== value && score(prior) + ' → '}{score(value)}</span>
        <span>{status.enacted ? 'Active' : status.names.length ? 'Pledged' : 'Discussing'} · {status.names.join(', ') || '—'}</span>
      </div>;
    })}
    <p>Belief runs from −100 to +100. A pledge becomes possible at +53.</p>
    {person.claims.map(c => <p key={c}>{CLAIMS[c].account}</p>)}
    {person.witnessed && <p>Witnessed the soil hold water.</p>}
  </section>;
}
