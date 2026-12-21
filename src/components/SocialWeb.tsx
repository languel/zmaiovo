import { TrustEdge } from './TrustEdge';
import { stanceName } from '../app/social/simulation';
import { Maximize } from 'lucide-react';
import { useState } from 'react';
import { CAST, PEOPLE, titles, type Person, type Proposal } from '../app/social/cast';
import { useSocialWeb, type Frame } from './useSocialWeb';

const sentiments = {
  favor: { color: '#12634f', fill: '#b9d6bc', label: 'For', dash: undefined },
  consider: { color: '#84552e', fill: '#e3c49d', label: 'Unsure', dash: '2 4' },
  oppose: { color: '#922e24', fill: '#eab5a7', label: 'Against', dash: '8 5' },
};
const sentiment = (value: number) => sentiments[stanceName(value)];

// Leave the facing edge of the proposal, then bend towards the portrait.
function proposalThread(cx: number, cy: number, x: number, y: number) {
  const dx = x - cx, dy = y - cy;
  if (Math.abs(dx) < 105) {
    const edge = cy + Math.sign(dy) * 18;
    return `M${cx} ${edge} Q${cx} ${(edge+y)/2} ${x} ${y}`;
  }
  const edge = cx + Math.sign(dx) * 85;
  const start = cy + 12 * Math.tanh(dy / 100);
  const reach = (x-edge) * .36;
  return `M${edge} ${start} C${edge+reach} ${start} ${x-reach} ${y} ${x} ${y}`;
}

export function SocialWeb({ frame, heads, selected, select }: {
  frame: Frame; heads: Map<string,string>; selected: Person; select: (id: Person) => void;
}) {
  const [focus, setFocus] = useState<Proposal>();
  const topic = focus && frame.agenda.includes(focus) ? focus : undefined;
  const actor = frame.people[PEOPLE.indexOf(selected)];
  const {svg, view, zoom, frameAll, reset, nodes, drag, handlers, release} = useSocialWeb(frame);
  const {x,y} = nodes.get(selected)!;
  const button = (id: Person | Proposal, label: string, action: () => void) => ({
    role: 'button', tabIndex: 0, 'aria-label': label, 'data-node': id,
    onClick: () => { if (!drag.current.moved) action(); },
    onDoubleClick: () => release(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); action(); }
    },
  });
  return <div className="z-web">
    <div className="z-web-tools">
      <button aria-label="Zoom out" onClick={() => zoom(.8)}>−</button>
      <button aria-label="Reset network" title="Reset view and release all nodes" onClick={reset}>Reset</button>
      <button aria-label="Zoom in" onClick={() => zoom(1.25)}>+</button>
      <button aria-label="Frame all" title="Frame all" onClick={frameAll}><Maximize aria-hidden="true" /></button>
    </div>
    <svg ref={svg} {...handlers} viewBox="0 0 640 500" aria-label="Villagers, trust and shared objectives">
      <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
      {frame.people.map(({id}) => {
        if (id === selected) return null;
        const {x:a,y:b} = nodes.get(id)!;
        return <TrustEdge key={id} from={selected} to={id} x={x} y={y} a={a} b={b}
          value={actor.trust[id]} showScore={false} dim={!!topic} />;
      })}
      {frame.people.map(({id, stance}) => frame.agenda.map(plan => {
        const objective = nodes.get(plan);
        if (!objective) return null;
        const highlighted = topic ? plan === topic : id === selected;
        const {x:a,y:b} = nodes.get(id)!;
        const value = stance[plan];
        const { color, label, dash } = sentiment(value);
        return <path key={id+plan} fill="none" d={proposalThread(objective.x, objective.y, a, b)}
          opacity={highlighted ? 1 : .07} stroke={color} strokeWidth={2+3*Math.abs(value)} strokeDasharray={dash}>
          <title>{CAST[id].name} · {titles[plan]} · {label}</title></path>;
      }))}
      {frame.agenda.map(plan => {
        const node = nodes.get(plan);
        if (!node) return null;
        const mood = sentiment(actor.stance[plan]);
        const active = topic === plan;
        const status = frame.plans[plan];
        return <g key={plan} {...button(plan,titles[plan],()=>setFocus(active ? undefined : plan))}
          aria-pressed={active} transform={`translate(${node.x} ${node.y})`}>
          <title>{titles[plan]} · {status.enacted ? 'Active' : status.names.length ? 'Pledged' : 'Discussing'} · {CAST[selected].name} · {mood.label}</title>
          <rect x="-85" y="-18" width="170" height="36"
            stroke={mood.color}
            strokeDasharray="3 2" strokeWidth={active ? 2.5 : 1} vectorEffect="non-scaling-stroke"
            fill={mood.fill}/>
          <text textAnchor="middle" y="6">{titles[plan]}</text>
        </g>;
      })}
      {frame.people.map(({id,stance}) => {
        const {x:a,y:b} = nodes.get(id)!;
        const active = !topic && id === selected;
        const mood = topic && sentiment(stance[topic]);
        return <g key={id} {...button(id,CAST[id].name,()=>{select(id);setFocus(undefined);})}
          aria-pressed={active} transform={`translate(${a} ${b})`}>
          {mood && <title>{CAST[id].name} · {titles[topic!]} · {mood.label}</title>}
          <circle r="29" stroke={mood ? mood.color : active ? 'var(--z-ink)' : '#97704d'} strokeWidth={mood || active ? 4 : 1.5}/>
          <image href={heads.get(id)} x="-25" y="-25" width="50" height="50"/>
          <text textAnchor="middle" y="49">{CAST[id].name}</text>
        </g>;
      })}
      </g>
    </svg>
    <p className="z-web-key">
      {!topic && <>
        <span className="z-key-trust">Trust</span>
        <span className="z-key-distrust">Distrust</span>
      </>}
      {Object.values(sentiments).map(({color,label}) =>
        <span key={label} style={{color}}>{label}</span>)}
    </p>
  </div>;
}
