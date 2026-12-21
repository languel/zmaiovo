import { useEffect, useReducer, useRef, useState, type PointerEvent } from 'react';
import { type Person, type Proposal } from '../app/social/cast';
import type { SocialVillage } from '../app/social/simulation';

export type Frame = SocialVillage['trace'][number];
type Id = Person | Proposal;
type Point = { x: number; y: number };
type Body = Point & { id: Id; home: Point; vx: number; vy: number; pinned: boolean; role: boolean };
const initial = { x: 0, y: 0, k: 1 };
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// Keep the SVG centre fixed so pinch, wheel and button zoom share an origin.
type Room = { x: number; y: number };
function sync(nodes: Map<Id, Body>, frame: Frame, room: Room) {
  const ids = [...frame.people.map(p => p.id), ...frame.agenda];
  for (const id of nodes.keys()) if (!ids.includes(id)) nodes.delete(id);
  ids.forEach((id,i) => {
    const j = i - frame.people.length;
    const role = j < 0;
    const home = role ? { x: i < 3 ? 92-room.x : 548+room.x, y: 235 + (i%3-1)*(155+room.y) }
      : { x: 320, y: 250 + (j-(frame.agenda.length-1)/2)*(92+room.y/2) };
    const existing = nodes.get(id);
    if (existing) existing.home = home;
    else nodes.set(id, {id, home, ...home, vx: 0, vy: 0, role, pinned:false});
  });
}

// Damped springs for social ties, with rectangular clearance for portraits and captions.
function tick(nodes: Map<Id, Body>, frame: Frame, room: Room) {
  const all = [...nodes.values()];
  for (const a of all) {
    a.vx += (a.home.x-a.x)*.012;
    a.vy += (a.home.y-a.y)*.012;
  }
  for (const [i,a] of all.entries()) for (const b of all.slice(i+1)) {
    const dx = b.x-a.x, dy = b.y-a.y, d = Math.max(1,Math.hypot(dx,dy));
    let force = -16000 / Math.max(3600,d*d);
    if (a.role && !b.role) {
      const affinity = frame.people[i].stance[b.id as Proposal];
      force += (d - (255-135*affinity)) * .009 * Math.abs(affinity);
    } else if (a.role && b.role) {
      const trust = frame.people[i].trust[b.id as Person] ?? .76;
      const back = frame.people.find(p => p.id === b.id)?.trust[a.id as Person] ?? .76;
      force += (d-240)*.006*(trust+back-1.52);
    }
    a.vx += force*dx/d; b.vx -= force*dx/d;
    a.vy += force*dy/d; b.vy -= force*dy/d;
  }
  let motion = 0;
  for (const n of all) {
    if (n.pinned) { n.vx = n.vy = 0; continue; }
    n.x += n.vx *= .8;
    n.y += n.vy *= .8;
    motion += Math.abs(n.vx)+Math.abs(n.vy);
  }
  for (let pass=0;pass<4;pass++) {
    for (const [i,a] of all.entries()) for (const b of all.slice(i+1)) {
      const dx = b.x-a.x, dy = b.y-a.y + (Number(b.role)-Number(a.role))*18;
      const w = 190 - (Number(a.role)+Number(b.role))*10 - Math.abs(dx);
      const h = 66 + (Number(a.role)+Number(b.role))*25 - Math.abs(dy);
      if (w<=0 || h<=0) continue;
      const axis = w<h ? 'x':'y';
      const push = Math.min(w,h)*Math.sign((w<h?dx:dy)||1);
      if (!a.pinned) a[axis] -= push*(b.pinned?1:.5);
      if (!b.pinned) b[axis] += push*(a.pinned?1:.5);
    }
    for (const n of all) if (!n.pinned) {
      n.x = clamp(n.x,94-room.x,546+room.x);
      n.y = clamp(n.y,42-room.y,(n.role?422:465)+room.y);
    }
  }
  return motion;
}

export function useSocialWeb(frame: Frame) {
  const svg = useRef<SVGSVGElement>(null);
  const [room, setRoom] = useState<Room>({ x: 0, y: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      // Use some of the extra space either side of the 640 × 500 viewBox.
      setRoom({
        x: clamp((500 * width / height - 640) * .38, 0, 210),
        y: clamp((640 * height / width - 500) * .38, 0, 185),
      });
    });
    observer.observe(svg.current!);
    return () => observer.disconnect();
  }, []);
  const [nodes] = useState(() => { const n = new Map<Id, Body>(); sync(n,frame,room); return n; });
  const [, draw] = useReducer(n => n+1,0);
  const [revision,wake] = useReducer(n => n+1,0);
  const view = useRef({...initial});
  const points = useRef(new Map<number, Point>());
  const drag = useRef<{id?:Id; start:Point; moved:boolean}>({start:{x:0,y:0},moved:false});
  useEffect(() => {
    sync(nodes,frame,room);
    let raf = 0, remaining = 110;
    const run = () => {
      const energy = tick(nodes,frame,room);
      draw();
      if (--remaining && energy > .15) raf = requestAnimationFrame(run);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for(let i=0;i<80;i++) tick(nodes,frame,room);
      draw();
    } else run();
    return () => cancelAnimationFrame(raf);
  }, [nodes, frame, revision, room]);

  function point(e: {clientX:number; clientY:number}) {
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
  }
  function frameAll() {
    const el = svg.current;
    const bounds = el?.querySelector('g')?.getBBox();
    const matrix = el?.getScreenCTM();
    if (!el || !matrix || !bounds?.width || !bounds.height) return;
    // The SVG can be letterboxed. Fit in screen pixels with room for label strokes.
    const k = Math.min(4, (el.clientWidth - 32) / (bounds.width * matrix.a),
      (el.clientHeight - 32) / (bounds.height * matrix.d));
    if (k <= 0) return;
    view.current = {
      x: 320 - (bounds.x + bounds.width / 2) * k,
      y: 250 - (bounds.y + bounds.height / 2) * k,
      k,
    };
    draw();
  }
  function zoom(factor:number, from:Point={x:320,y:250}, to=from) {
    const v = view.current;
    const k = clamp(v.k*factor,Math.min(v.k,.45),4);
    view.current = {x:to.x-(from.x-v.x)*k/v.k,y:to.y-(from.y-v.y)*k/v.k,k};
    draw();
  }
  useEffect(() => {
    const el = svg.current!;
    function wheel(e:WheelEvent) {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY*(e.deltaMode ? .05 : .002)),point(e));
    }
    el.addEventListener('wheel', wheel, {passive:false});
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const down = (e:PointerEvent<SVGSVGElement>) => {
    const p = point(e);
    const target = (e.target as Element).closest('[data-node]');
    (target ?? e.currentTarget).setPointerCapture(e.pointerId);
    points.current.set(e.pointerId,p);
    drag.current = {start:p,id:target?.getAttribute('data-node') as Id,moved:points.current.size>1};
  };
  const move = (e:PointerEvent<SVGSVGElement>) => {
    const before = points.current.get(e.pointerId);
    if (!before) return;
    const p = point(e), state = drag.current;
    if (!state.moved && Math.hypot(p.x-state.start.x,p.y-state.start.y)<4) return;
    state.moved = true;
    points.current.set(e.pointerId,p);
    const other = [...points.current].find(([id])=>id!==e.pointerId)?.[1];
    if (other) {
      const distance = (a:Point) => Math.max(1,Math.hypot(a.x-other.x,a.y-other.y));
      const center = (a:Point) => ({x:(a.x+other.x)/2,y:(a.y+other.y)/2});
      zoom(distance(p)/distance(before),center(before),center(p));
    } else if (state.id) {
      const n = nodes.get(state.id);
      if (!n) return;
      n.pinned = true;
      n.x += (p.x-before.x)/view.current.k;
      n.y += (p.y-before.y)/view.current.k;
      wake();
    } else zoom(1,before,p);
  };
  const up = (e:PointerEvent) => {
    points.current.delete(e.pointerId);
    drag.current.id = undefined;
  };
  function reset() {
    view.current = {...initial};
    for (const n of nodes.values()) n.pinned=false;
    wake();
  }
  return {svg,view:view.current,zoom,frameAll,reset,nodes,drag,
    handlers:{onPointerDown:down,onPointerMove:move,onPointerUp:up,onPointerCancel:up},
    release:(id:Id)=>{const n=nodes.get(id); if(n) n.pinned=false; wake();}};
}
