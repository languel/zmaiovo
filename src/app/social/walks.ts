import { computeFacing, findPath, isTileWalkable, type GridPoint } from '../../engine/pathfinding';
import type { VillageSimulation } from '../../engine/simulation';
import { beanFence, cell, homes, square, well } from '../../world/packs/villagePlan';
import { village, CAST, isPerson, PEOPLE, type Person } from './cast';
import type { Line, SocialVillage } from './simulation';

const houses: Record<Person,string> = {
  stoyan: 'mill', tsveta: 'weaver', 'baba-rada': 'herbs', 'kuker-marin': 'smithy',
  'samodiva-raina': 'cottage', lamia: 'inn',
};
const tile = (p: GridPoint) => ({ x: Math.floor(p.x / cell), y: Math.floor(p.y / cell) });
const distance = (a: GridPoint,b: GridPoint) => Math.hypot(a.x-b.x,a.y-b.y);
const places = { well: tile(well), square: tile(square), garden: tile(beanFence), spring: {x:9,y:10}, bridge: {x:14,y:23} };
const work: Record<Person,keyof typeof places> = {
  stoyan:'bridge', tsveta:'garden', 'samodiva-raina':'spring', 'kuker-marin':'square', 'baba-rada':'garden', lamia:'well',
};
export type Request = { speaker: Person; listener: Person; topic: string };
function named(text: string) {
  const value = text.replace(/^@/, '').toLowerCase();
  return PEOPLE.flatMap(id => [CAST[id].name,...CAST[id].name.split(' ')].map(name => ({ name, id })))
    .sort((a,b) => b.name.length-a.name.length)
    .find(({name}) => value.startsWith(name.toLowerCase()) && !/^[\p{L}\p{N}]/u.test(value.slice(name.length)));
}
export function requestMeeting(text: string, selected: string): Request | undefined {
  const parts = text.trim().match(/^(.*?)\b(?:(?:talk|speak|chat)\s+(?:to|with)|find|ask|meet|convince|persuade)\s+(.+)$/i);
  if (!parts || /\b(?:never|not|don’t|don't|shouldn't)\b/i.test(parts[1])) return;
  if (/\b(?:did|does|how|when|why|where|who|can i|should i)\b/i.test(parts[1])) return;
  const speaker = named(parts[1].replace(/^(?:please|tell|send)\s+/i,''))?.id ?? selected;
  const other = named(parts[2]);
  if (!isPerson(speaker) || !other || speaker === other.id) return;
  const topic = parts[2].replace(/^@?/,'').slice(other.name.length).replace(/^[, ]*(?:about|regarding|whether|to)\s+/i,'').replace(/[.!?]+$/,'').trim();
  return { speaker, listener:other.id, topic:topic || 'the water' };
}

export class VillageWalks {
  trails = new Map<string,GridPoint[]>();
  showTrails = false;
  private route = new Map<Person,number>();
  private rest = new Map<Person,number>();
  private follow = new Map<Person,Person>();
  private pairs: [Person,Person][] = [];
  readonly passing = new Set<string>();
  private progress = new Map<Person,GridPoint & {time:number}>();
  private next = 0;
  private celebration = 0;
  private lastInvitation?: number;
  constructor(private sim: VillageSimulation, private story: SocialVillage) {
    // Preserve the opening tableau, then use actual doorsteps for home directions.
    for (const id of PEOPLE) {
      const config = sim.configs.get(id)!;
      const homeTile = tile(homes.find(h => h.kind === houses[id])!);
      sim.configs.set(id, {...config, homeTile});
    }
  }

  private meetingAtFence = false;
  private meetingSince = 0;
  private regroup?: GridPoint;
  plan(lines: readonly Line[], next?: SocialVillage) {
    this.release();
    this.meetingSince = this.sim.simTimeMs;
    for (const {from,to} of lines) {
      if (from && from !== 'traveler' && to && from !== to) {
        this.pairs.push([from,to]);
        for (const id of [from,to]) this.sim.runtimes.get(id)!.path = [];
      }
    }
    // The last pledge starts the walk. Keep the delivery out of the Loom
    // until the two participants have reached the fence shown on the cloth.
    this.meetingAtFence = !!next?.watering && !this.story.watering;
    if (this.meetingAtFence) {
      for (const id of [village.mill.operator,village.garden.keeper]) this.sim.runtimes.get(id)!.path = [];
    }
    // A turn may include several linked replies. Build one chain per group,
    // rooted at the first listener, so nobody waits at a separate meeting.
    const joined = new Set<Person>();
    const participants = new Set(this.pairs.flat());
    while (joined.size < participants.size) {
      const edge = this.pairs.find(([a,b]) => joined.has(a) !== joined.has(b));
      if (!edge) {
        joined.add(this.pairs.find(([,b]) => !joined.has(b))![1]);
        continue;
      }
      const [a,b] = edge;
      const [child,parent] = joined.has(a) ? [b,a] : [a,b];
      this.follow.set(child,parent);
      joined.add(child);
    }
    this.next = 0;
    this.update();
  }

  get celebrating() {
    return this.story.agreement && this.sim.simTimeMs < this.celebration;
  }

  get ready() {
    if (this.meetingAtFence && [village.mill.operator,village.garden.keeper].some(id =>
      distance(this.sim.runtimes.get(id)!, places.garden) > 1.5)) return false;
    return this.pairs.every(([a,b]) => distance(this.sim.runtimes.get(a)!,this.sim.runtimes.get(b)!) <= 2.25);
  }

  release() {
    this.meetingAtFence = false;
    this.regroup = undefined;
    for (const id of this.pairs.flat()) {
      this.rest.set(id,this.sim.simTimeMs + 4500);
      this.sim.runtimes.get(id)!.path = [];
    }
    this.pairs = [];
    this.follow.clear();
  }

  whereabouts(question: string) {
    const match = question.trim().match(/^where(?: is|’s|'s| did)\s+(.+)/i);
    const person = match && named(match[1]);
    if (!person) return;
    const r = this.sim.runtimes.get(person.id)!;
    const landmarks = [...Object.entries(places), ...homes.map(h => [h.kind,tile(h)] as const)];
    const [place] = landmarks.sort((a,b) => distance(a[1],r)-distance(b[1],r))[0];
    return CAST[person.id].name + ' is near the ' + place + '. ' + (r.currentIntention ? r.currentIntention + '.' : '');
  }

  describe() {
    return 'People walk to their listener before speaking. Choosing a listener sends the speaker to find them. Between meetings they visit the well, work, square and home. ' +
      PEOPLE.map(id => {
        const r = this.sim.runtimes.get(id)!;
        const nearby = Object.entries(places).find(([,p]) => distance(r,p)<3)?.[0];
        const near = PEOPLE.filter(other => other !== id && distance(r,this.sim.runtimes.get(other)!) <= 2.25);
        return CAST[id].name + ' (' + houses[id] + ') at ' + (nearby ?? '(' + Math.round(r.x) + ',' + Math.round(r.y) + ')') +
          ' ' + (r.currentIntention ?? '') + (near.length ? ', within earshot of ' + near.map(other => CAST[other].name).join(', ') : '');
      }).join('. ');
  }

  private walk(id: Person, point: GridPoint, label: string, reach: number) {
    const r = this.sim.runtimes.get(id)!;
    r.currentIntention = label;
    if (distance(r,point) <= reach) {
      r.path = [];
      return true;
    }
    if (r.path.length) return false;
    const occupied = new Set([...this.sim.runtimes.values(),this.sim.player].filter(o => o.id !== id).map(o => Math.round(o.x)+','+Math.round(o.y)));
    const options: GridPoint[] = [];
    for (let x=Math.floor(point.x-reach);x<=point.x+reach;x++) {
      for (let y=Math.floor(point.y-reach);y<=point.y+reach;y++) {
        if (distance({x,y},point)<=reach && isTileWalkable(this.sim.map,x,y) && !occupied.has(x+','+y)) options.push({x,y});
      }
    }
    options.sort((a,b) => distance(r,a)-distance(r,b));
    for (const goal of options) {
      r.path = findPath(this.sim.map,r,goal,occupied);
      if (r.path.length) break;
    }
    return false;
  }

  update() {
    const now = this.sim.simTimeMs;
    if (!this.showTrails) this.trails.clear();
    else for (const r of this.sim.runtimes.values()) {
      const points = this.trails.get(r.id) ?? [];
      if (!points.length || distance(points.at(-1)!,r) >= .22) {
        points.push({x:r.x,y:r.y});
        if (points.length > 240) points.shift();
        this.trails.set(r.id,points);
      }
    }
    if (now < this.next) return;
    this.next = now + 250;
    // Several linked replies can form a triangle, or leave one speaker
    // trapped behind a listener on a single-file path. If a meeting stalls,
    // move both sides to nearby open ground instead of speaking at a distance.
    if (this.pairs.length && !this.story.hasRequest && !this.ready && now - this.meetingSince > 20000 && !this.regroup) {
      const anchor = this.sim.runtimes.get(this.pairs[0][1])!;
      const options: GridPoint[] = [];
      for (let x = 1; x < this.sim.map.width-1; x++) {
        for (let y = 1; y < this.sim.map.height-1; y++) {
          if ([0,1,-1].every(dx => [0,1,-1].every(dy => isTileWalkable(this.sim.map,x+dx,y+dy)))) options.push({x,y});
        }
      }
      this.regroup = options.sort((a,b)=>distance(a,anchor)-distance(b,anchor))[0];
      for (const id of this.pairs.flat()) this.sim.runtimes.get(id)!.path = [];
    }
    if (this.story.danceInvitation !== this.lastInvitation) {
      this.lastInvitation = this.story.danceInvitation;
      this.celebration = this.lastInvitation === undefined ? 0 : now + 30000;
    }
    if (!this.story.agreement) this.celebration = 0;
    for (const [index,id] of PEOPLE.entries()) {
      const r = this.sim.runtimes.get(id)!;
      if (r.errand || r.activeConversationId || (r.walkAndTalk && r.path.length && !this.pairs.some(p => p.includes(id)))) continue;
      // Let a walker squeeze past a knot of people, then restore normal spacing.
      const last = this.progress.get(id);
      if (!last || (!r.path.length && !this.follow.has(id) && !this.meetingAtFence && !this.regroup) || distance(last,r)>1.25) {
        this.progress.set(id,{x:r.x,y:r.y,time:now});
        this.passing.delete(id);
      } else if (now-last.time>2500) this.passing.add(id);
      r.activityLabel = '';
      const pair = this.pairs.find(p => p.includes(id));
      if ((id === village.mill.operator || id === village.garden.keeper) && (this.meetingAtFence || (this.story.watering && !pair))) {
        if (r.path.length && distance(r.path.at(-1)!,places.garden)>1.5) r.path = [];
        if (this.walk(id,places.garden,'Meeting at the bean row',1.5)) {
          const partner = this.sim.runtimes.get(id === village.garden.keeper ? village.mill.operator : village.garden.keeper)!;
          r.facing = computeFacing(r,partner,r.facing);
        }
        continue;
      }
      if (pair && this.regroup) {
        this.walk(id,this.regroup,'Making room to talk',1.1);
        continue;
      }
      if (pair) {
        const seeking = this.follow.has(id);
        const other = this.follow.get(id) ?? (pair[0] === id ? pair[1] : pair[0]);
        const target = this.sim.runtimes.get(other)!;
        const near = distance(r,target)<=2.25;
        if (seeking && !near) {
          if (r.path.length && distance(r.path.at(-1)!,target)>3) r.path = [];
          this.walk(id,target,'Finding ' + CAST[other].name,2.1);
        }
        else {
          r.path = [];
          r.facing = computeFacing(r,target,r.facing);
          r.currentIntention = (near ? 'Talking with ' : 'Waiting for ') + CAST[other].name;
        }
        continue;
      }
      if (r.currentBubble || (this.rest.get(id) ?? 0)>now) {
        r.currentIntention = 'Resting';
        continue;
      }
      const angle = index*Math.PI/3;
      const around = (p: GridPoint, radius: number) => ({x:Math.round(p.x+radius*Math.cos(angle)),y:Math.round(p.y+radius*Math.sin(angle))});
      if (this.celebrating) {
        const spot = around(places.square,3);
        if (distance(r.path.at(-1) ?? spot,spot)>1.5) r.path = [];
        if (this.walk(id,spot,'Celebrating in the square',1.2)) r.activityLabel = 'Celebrate the agreement';
        continue;
      }
      const leg = this.route.get(id) ?? 0;
      const job = this.story.destination(id) ?? work[id];
      const home = this.sim.configs.get(id)!.homeTile;
      // The northern half of the well is solid stone. Queue along its open rim.
      const rim = Math.PI * index / (PEOPLE.length - 1);
      const jar = {x: places.well.x + Math.round(3*Math.cos(rim)), y: places.well.y + Math.round(2*Math.sin(rim))};
      const [goal,label] = ([
        [jar,'Visiting the well'], [places[job],'Going to the ' + job],
        [around(places.square,3),'Gathering in the square'], [home,'Returning to the ' + houses[id]],
      ] as const)[leg];
      if (r.path.length && distance(r.path.at(-1)!,goal)>1.5) r.path = [];
      if (this.walk(id,goal,label,1.45)) {
        this.route.set(id,(leg+1)%4);
        this.rest.set(id,now + 3400 + index*630);
      }
    }
  }
}
