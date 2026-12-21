import { TrustEdge, trustLabel } from './TrustEdge';
import { X } from 'lucide-react';
import { SocialWeb } from './SocialWeb';
import { useState } from 'react';
import { titles, CAST, CLAIMS, PEOPLE, type Proposal, type Person } from '../app/social/cast';
import { stanceName, type SocialVillage } from '../app/social/simulation';

const point = (index: number) => {
  const angle = Math.PI * index / 3;
  return [220 + 153 * Math.cos(angle), 128 + 100 * Math.sin(angle)];
};
const stanceLabels = { favor: 'For', consider: 'Unsure', oppose: 'Against' };
const stanceLabel = (v: number) => stanceLabels[stanceName(v)];

function proposalHistory(frames: SocialVillage['trace'], idx: number, plan: Proposal) {
  const frame = frames[idx];
  const span = frames.length - 1;
  const x = (i: number) => span ? i * 100 / span : 50;
  // Leave gaps while a proposal is off the agenda.
  const periods: number[][] = [];
  frames.forEach((f, i) => {
    if (!f.agenda.includes(plan)) return;
    if (!frames[i-1]?.agenda.includes(plan)) periods.push([]);
    periods[periods.length-1].push(i);
  });
  const support = frames.map(f => {
    const counts = { favor: 0, consider: 0, oppose: 0 };
    for (const person of f.people) counts[stanceName(person.stance[plan])]++;
    return counts;
  });
  const now = support[idx];
  const summary = `${now.favor} for, ${now.consider} unsure, ${now.oppose} against`;
  // Centre each step on the turn picked by Math.round in inspect().
  const shareY = (count: number) => 100 * (1 - count / frame.people.length);
  const bands = (period: number[], count: (s: typeof now) => number) => {
    const start = span ? x(Math.max(0, period[0] - .5)) : 0;
    const end = span ? x(Math.min(span, period[period.length-1] + .5)) : 100;
    const steps = period.map((i, j) => (j ? `H${x(i - .5)}` : '') + `V${shareY(count(support[i]))}`).join('');
    return `M${start} 100${steps}H${end}V100Z`;
  };
  function villagePlot() {
    return <>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img"
        aria-label={`Village support over time · ${titles[plan]} · ${summary}`}>
        {periods.map(period => <g key={period[0]}>
          <path d={bands(period, () => frame.people.length)} fill="#bd6c5e" />
          <path d={bands(period, s => s.favor + s.consider)} fill="#e7cb8f" />
          <path d={bands(period, s => s.favor)} fill="#397965" />
        </g>)}
      </svg>
      {span > 0 && <i style={{left:x(idx)+'%', background:`linear-gradient(to top, #12634f ${100-shareY(now.favor)}%, #bc913c 0 ${shareY(now.oppose)}%, #922e24 0)`}} />}
    </>;
  }
  return { villagePlot, now, summary, plan };
}

function Sentiment({ frames, idx, at, heads }: {
  frames: SocialVillage['trace']; idx: number;
  at: (turn: number) => void; heads: Map<string, string>;
}) {
  const frame = frames[idx];
  function inspect(e: React.MouseEvent<HTMLDivElement>, proposal: Proposal) {
    const r = e.currentTarget.getBoundingClientRect();
    const index = Math.round((e.clientX-r.left)/r.width*(frames.length - 1));
    if (frames[index]?.agenda.includes(proposal)) at(frames[index].turn);
  }
  const rows = frame.agenda.map(id => proposalHistory(frames, idx, id))
    .sort((a,b) => b.now.favor - a.now.favor || a.now.oppose - b.now.oppose);
  return <div className="z-polls">
    {rows.map(({plan, summary, now, villagePlot}) => <div key={plan}>
      <h3>{titles[plan]}</h3>
      <div className="z-support" title={summary}>
        <div className="z-plot" onClick={e => inspect(e, plan)}>{villagePlot()}</div>
        <strong>
          {(['oppose', 'consider', 'favor'] as const).map(mood => <span key={mood}>
            {now[mood]} {stanceLabels[mood].toLowerCase()}
            <span className="z-voters">{frame.people.filter(p => stanceName(p.stance[plan]) === mood).map(({id}) =>
              <img key={id} src={heads.get(id)} alt={CAST[id].name} title={CAST[id].name} />)}</span>
          </span>)}
        </strong>
      </div>
    </div>)}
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
    <header><h2>Psychohistory</h2>
      <select aria-label="Story pace" value={rate} onChange={e => setRate(Number(e.target.value))}>
        <option value={0}>Story pace</option>
        {[1,2,5,10,100].map(n => <option key={n} value={n}>{n}×</option>)}
      </select>
      <button className="z-history-close" aria-label="Close Psychohistory" onClick={close}><X aria-hidden="true" /></button></header>
    <div className="z-playback">
      {['Trust','Sentiment','Network'].map(name => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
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
    {tab === 'Sentiment' && <Sentiment frames={history} idx={idx} heads={heads} at={at}/>}
    <div>{events.length ? events.map(l => <p key={l.id}><b>{l.speaker}{l.listener && ' → ' + l.listener}</b> {l.text} {l.brain && <small>· {l.brain}</small>}</p>) : 'Listening'}</div>
    {tab === 'Trust' && <>
    <svg viewBox="0 0 440 267" aria-label="Trust from the selected villager to each other person">
      {PEOPLE.map((id, i) => {
        if (id === selected) return null;
        const [a,b] = point(i);
        return <TrustEdge key={id} from={selected} to={id} x={x} y={y} a={a} b={b}
          value={person.trust[id]} />;
      })}
      {PEOPLE.map((id, i) => {
        const [a,b] = point(i);
        return <g key={id} role="button" tabIndex={0} aria-label={CAST[id].name} onClick={() => select(id)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } }} transform={`translate(${a} ${b})`}>
          <circle r="23" stroke={id === selected ? '#922e24' : '#9d7d61'} strokeWidth={id === selected ? 3 : 1}/>
          <image href={heads.get(id)} x="-19" y="-19" width="38" height="38"/>
          <text y="38" textAnchor="middle">{CAST[id].name}{id !== selected && ' ' + trustLabel(person.trust[id])}</text>
        </g>;
      })}
    </svg>
    <p>Trust from {CAST[selected].name} · thicker = stronger · 76* default</p></>}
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
