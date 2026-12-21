import { Maximize } from 'lucide-react';
import { useState } from 'react';
import { CAST, PEOPLE, titles, type Person, type Proposal } from '../app/social/cast';
import { useSocialWeb, type Frame } from './useSocialWeb';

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
      <button aria-label="Reset network" title="Reset view and release all nodes" onClick={reset}>Reset · {Math.round(view.k*100)}%</button>
      <button aria-label="Zoom in" onClick={() => zoom(1.25)}>+</button>
      <button aria-label="Frame all" title="Frame all" onClick={frameAll}><Maximize aria-hidden="true" /></button>
    </div>
    <svg ref={svg} {...handlers} viewBox="0 0 640 500" aria-label="Villagers, trust and shared objectives">
      <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
      {frame.people.map(({id}) => {
        if (id === selected) return null;
        const {x:a,y:b} = nodes.get(id)!;
        const trust = actor.trust[id] ?? .76;
        const curve = `Q${(x+a)/2+(y-b)*.22} ${(y+b)/2+(a-x)*.22} ${a} ${b}`;
        return <path key={id} d={`M${x} ${y} ${curve}`} fill="none" stroke="#67467f" strokeDasharray="2 6" strokeLinecap="round"
          opacity={topic ? .19 : .86} strokeWidth={1+trust*3}><title>{CAST[selected].name} trusts {CAST[id].name} · {Math.round(trust*100)}</title></path>;
      })}
      {frame.people.map(({id, stance}) => frame.agenda.map(plan => {
        const objective = nodes.get(plan);
        if (!objective) return null;
        const {x:a,y:b} = nodes.get(id)!;
        const value = stance[plan];
        const on = topic ? topic === plan : id === selected;
        return <line key={id+plan} x1={a} y1={b} x2={objective.x} y2={objective.y}
          opacity={on?1:.19} stroke={value<0?'#aa3225':'#206854'} strokeWidth={1+4*Math.abs(value)} strokeDasharray={value<0?'8 5':undefined}>
          <title>{CAST[id].name} · {titles[plan]} · {Math.round(value*100)}</title></line>;
      }))}
      {frame.agenda.map(plan => nodes.has(plan) && <g key={plan} {...button(plan,titles[plan],()=>setFocus(topic===plan?undefined:plan))}
        aria-pressed={topic===plan} transform={`translate(${nodes.get(plan)!.x} ${nodes.get(plan)!.y})`}>
        <rect x="-85" y="-24" width="170" height="48" stroke={topic===plan?'#922e24':'#97704d'} strokeWidth={topic===plan?3:1.5}/>
        <text textAnchor="middle" y="-3">{titles[plan]}</text>
        <text textAnchor="middle" y="15">{frame.plans[plan].enacted?'Active':frame.plans[plan].names.length+' pledged'} · {Math.round(actor.stance[plan]*100)}</text>
      </g>)}
      {frame.people.map(({id,stance}) => {
        const {x:a,y:b} = nodes.get(id)!;
        return <g key={id} {...button(id,CAST[id].name,()=>{select(id);setFocus(undefined);})} transform={`translate(${a} ${b})`}>
          <circle r="29" stroke={id===selected?'#922e24':'#97704d'} strokeWidth={id===selected?4:1.5}/>
          <image href={heads.get(id)} x="-25" y="-25" width="50" height="50"/>
          <text textAnchor="middle" y="49">{CAST[id].name}</text>
          <text textAnchor="middle" y="67">{topic ? Math.round(stance[topic]*100) : id===selected ? 'Selected' : Math.round((actor.trust[id]??.76)*100)}</text>
        </g>;
      })}
      </g>
    </svg>
    <p><b>{topic ? titles[topic] : CAST[selected].name}</b> · <span>••• Trust</span> · <span>━━ Support</span> · <span>┄┄ Oppose</span></p>
    <p>{topic ? 'Portrait scores show each villager’s position.' : 'Trust runs from the selected villager to the others.'} Objective scores belong to {CAST[selected].name}.</p>
  </div>;
}
