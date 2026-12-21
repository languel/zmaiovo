import { useState } from 'react';
import { CAST, CLAIMS, PEOPLE, type Person } from '../app/social/cast';
import type { SocialVillage } from '../app/social/simulation';

const point = (index: number) => {
  const angle = Math.PI * index / 3;
  return [220 + 153 * Math.cos(angle), 128 + 100 * Math.sin(angle)];
};
const score = (v: number) => (v > 0 ? '+' : '') + Math.round(100 * v);

export function SocialHistory({ village, heads, close }: {
  village: SocialVillage; heads: Map<string, string>; close: () => void;
}) {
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
    <nav>{history.map((frame, i) => frame.phase !== history[i - 1]?.phase &&
      <button key={frame.turn} aria-pressed={frame.phase === current.phase && frame.turn <= current.turn && !history.slice(i+1, idx+1).some(f => f.phase !== frame.phase)}
        onClick={() => at(frame.turn)}>{frame.phase}</button>)}</nav>
    <label>Turn {current.turn}
      <input aria-label="Inspect turn" type="range" min={history[0].turn} max={village.turn} value={current.turn} onChange={e => at(+e.target.value)} />
      <button onClick={() => seek(undefined)}>{turn === undefined ? 'Live' : 'Latest'}</button>
    </label>
    <div>{events.length ? events.map(l => <p key={l.id}><b>{l.speaker}{l.listener && ' → ' + l.listener}</b> {l.text}</p>) : 'Listening'}</div>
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
    <p>Trust from {CAST[selected].name} · dotted lines use the default of 76</p>
    <h3>{CAST[selected].name}</h3><p>{person.objective}</p>
    {(['ration','trial'] as const).map(plan => {
      const value = person.stance[plan];
      const prior = previous?.people[PEOPLE.indexOf(selected)].stance[plan] ?? value;
      const status = current.plans[plan];
      return <div key={plan} className="z-belief">
        <b>{plan === 'ration' ? 'Share the well' : 'Try one bed'}</b>
        <span>{prior !== value && score(prior) + ' → '}{score(value)}</span>
        <span>{status.enacted ? 'Active' : 'Pledged'} · {status.names.join(', ') || '—'}</span>
      </div>;
    })}
    <p>Belief runs from −100 to +100. A pledge becomes possible at +53.</p>
    {person.claims.map(c => <p key={c}>{CLAIMS[c].account}</p>)}
    {person.witnessed && <p>Witnessed the soil hold water.</p>}
  </section>;
}
