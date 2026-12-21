import { expect,it } from 'vitest';
import { DEFAULT_MODEL_SETTINGS } from '../../data/defaultData';
import { zmeyovoPack } from '../../world/packs/zmeyovo';
import { createBrowserSimulation } from '../browserSimulation';
import { SocialVillage } from './simulation';
import { requestMeeting, VillageWalks } from './walks';

function setup() {
  const pack = zmeyovoPack.build();
  const story = new SocialVillage(27);
  const sim = createBrowserSimulation(pack.map,pack.cast!,[],DEFAULT_MODEL_SETTINGS,pack.context,{timers:'sim'});
  sim.holdStory = true;
  sim.socialScene = story;
  const walks = sim.socialWalks = new VillageWalks(sim,story);
  return {sim,story,walks};
}

it('sends the speaker to the named listener and waits to share the topic', () => {
  const {sim,story,walks} = setup();
  const text = 'Stoyan, you should talk to Samodiva about the swallows';
  const request = requestMeeting(text,'lamia')!;
  expect(request).toEqual({speaker:'stoyan',listener:'samodiva-raina',topic:'the swallows'});
  expect(requestMeeting("Don't talk to Samodiva about the swallows",'stoyan')).toBeUndefined();
  story.talk({type:'send',request,text});
  const next = story.preview();
  next.step();
  walks.plan(next.lines.slice(story.lines.length));
  expect(walks.ready).toBe(false);
  expect(story.turn).toBe(1);
  const listener = sim.runtimes.get(request.listener)!;
  const position = {x:listener.x,y:listener.y};
  for(let i=0;i<650 && !walks.ready;i++) sim.stepFrame(.1);
  expect(listener).toMatchObject(position);
  expect(walks.ready,walks.describe()).toBe(true);
  story.commit(next);
  expect(story.lines.at(-1)?.text).toContain('swallows');
  expect(story.agenda).toContain('dew');
});

it.each([1,100])('reaches each listener over a sequence of turns at %d×', speed => {
  const {sim,story,walks} = setup();
  sim.speedMultiplier = speed;
  walks.showTrails = true;
  if (speed===100) story.talk({type:'send',request:requestMeeting('Stoyan, talk to Samodiva about the swallows','lamia')!,text:'Go'});

  for(let i=0;i<160;i++) {
    const next = story.preview();
    next.step();
    const lines = next.lines.slice(story.lines.length);
    walks.plan(lines);
    for(let j=0;j<Math.ceil(750/speed) && !walks.ready;j++) sim.stepFrame(.1);
    expect(walks.ready,JSON.stringify(lines)+walks.describe()).toBe(true);
    story.commit(next);
    walks.release();
    for(let j=0;j<Math.ceil(45/speed);j++) sim.stepFrame(.1);
  }
  expect(walks.trails.size).toBe(6);
  expect([...walks.trails.values()].every(points=>points.length<=240)).toBe(true);
},20000);

it('visits the well and returns to six distinct doorsteps without dancing', () => {
  const {sim} = setup();
  const home = new Set<string>();
  const water = new Set<string>();
  for (let i=0;i<1800;i++) {
    sim.stepFrame(.1);
    for (const r of sim.runtimes.values()) {
      const door = sim.configs.get(r.id)!.homeTile;
      if (Math.hypot(door.x-r.x,door.y-r.y)<1.5) home.add(door.x+','+door.y);
      if (Math.hypot(23-r.x,15-r.y)<4.5) water.add(r.id);
      if (r.activityLabel.includes('Celebrate')) throw Error('Early celebration');
    }
  }
  expect(water.size).toBe(6);
  expect(home.size,sim.socialWalks!.describe()).toBe(6);
});

it('reserves the square dance for a working tally and a witnessed trial', () => {
  const {sim,story,walks} = setup();
  for(let i=0;i<7;i++) story.step();
  story.talk({type:'intervene',proposal:'ration'});
  for(let i=0;i<7;i++) story.step();
  expect(story.tally).toBe(true);
  expect(story.agreement).toBe(false);
  story.talk({type:'ask',target:'tsveta'});
  story.talk({type:'relay',target:'stoyan',claim:'narrow-bed'});
  for(let i=0;i<14 && !story.markedBed;i++) story.step();
  expect(story.turn).toBe(24);
  expect(story.agreement).toBe(false);
  expect(story.danceInvitation).toBeUndefined();
  sim.stepFrame(.1);
  expect(walks.celebrating).toBe(false);
  while (story.turn < 30) story.step();
  expect(story.publicPlans.recount.enacted).toBe(true);
  expect(story.danceInvitation).toBe(30);
  expect(story.agreement).toBe(true);
  for(let i=0;i<230;i++) sim.stepFrame(.1);
  expect(walks.celebrating).toBe(true);
  expect([...sim.runtimes.values()].filter(r=>r.activityLabel.includes('Celebrate')).length).toBeGreaterThan(1);
  for(let i=0;i<100;i++) sim.stepFrame(.1);
  expect(walks.celebrating).toBe(false);
});

it.each([1,100])('reaches the marked fence before reporting delivery at %d×', speed => {
  const {sim,story,walks} = setup();
  sim.speedMultiplier = speed;
  while(story.turn<7) story.step();
  story.talk({type:'intervene',proposal:'trial'});
  while(story.turn<10) story.step();
  const next = story.preview();
  next.step();
  expect(next.watering).toBe(true);
  walks.plan(next.lines.slice(story.lines.length),next);
  expect(walks.ready).toBe(false);
  expect(story.watering).toBe(false);
  for(let i=0;i<650 && !walks.ready;i++) sim.stepFrame(.1);
  expect(walks.ready,walks.describe()).toBe(true);
  story.commit(next);
  walks.release();
  for(let i=0;i<70;i++) sim.stepFrame(.1);
  for(const id of ['stoyan','tsveta']){
    const person=sim.runtimes.get(id)!;
    expect(Math.hypot(person.x-37,person.y-12)).toBeLessThanOrEqual(1.5);
  }
});
