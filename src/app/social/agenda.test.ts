import { it, expect } from 'vitest';
import { SocialVillage } from './simulation';

function opening() {
  const v = new SocialVillage(27);
  for(let i=0; i<7; i++) v.step();
  return v;
}

it('introduces proposals when voiced and preserves earlier snapshots', () => {
  const v = opening();
  expect(v.trace[0].agenda).toEqual(['ration','trial']);
  expect(v.trace[3].agenda).toContain('dew');
  expect(v.trace[5].agenda).not.toContain('revolt');
  expect(v.agenda).toContain('revolt');
  expect(v.talk({type:'intervene',proposal:'recount'})).toBe(false);
});

it('can rally the square without solving the water shortage', () => {
  const v = opening();
  const before = v.trace[7].people[0].stance.ration;
  v.talk({type:'intervene',proposal:'revolt'});
  v.step();
  expect(v.publicPlans.revolt.enacted).toBe(false);
  v.step();
  expect(v.publicPlans.revolt.names).toEqual(['Kuker Marin','Stoyan']);
  expect(v.tally || v.markedBed).toBe(false);
  expect(v.trace[10].people[0].stance.ration).toBeLessThan(before);
});

it('collects dew, then lets the village reconsider the river', () => {
  const v = opening();
  v.talk({type:'intervene',proposal:'dew'});
  while(v.turn<14) v.step();
  expect(v.publicPlans.dew.enacted).toBe(true);
  expect(v.answer('What did the dew yield?')).toContain('cup');
  expect(v.trace[14].people[4].stance.trial).toBeGreaterThan(v.trace[13].people[4].stance.trial);
});

it('opens the household question only after the chipped jar returns', () => {
  const v = opening();
  v.talk({type:'intervene',proposal:'ration'});
  while(v.turn<21) v.step();
  expect(v.agenda).not.toContain('recount');
  v.step();
  expect(v.agenda).toContain('recount');
});

it('distinguishes a sound from a witness and remembers the resolution', () => {
  const v = opening();
  v.talk({type:'intervene',proposal:'ration'});
  while (v.turn < 22) v.step();
  expect(v.lines.at(-1)?.text).toContain('Whose turn');
  expect(v.lines.some(line => line.text.includes('neighbour who cannot walk'))).toBe(false);
  expect(v.answer('Whose chipped jar?')).toContain('witness');
  expect(v.talk({type:'ask',target:'baba-rada'})).toBe(true);
  expect(v.lines.at(-1)?.text).toContain('whose door');
  expect(v.takeCandidate('baba-rada',v.turn,'commit-recount')).toBe(true);
  expect(v.publicPlans.recount.enacted).toBe(false);
  expect(v.takeCandidate('tsveta',v.turn,'commit-recount')).toBe(true);
  expect(v.answer('Whose chipped jar?')).toContain('neighbour who cannot walk');
  expect(v.danceInvitation).toBeUndefined();
  while (v.turn < 28) v.step();
  expect(v.talk({type:'ask',target:'baba-rada'})).toBe(true);
  expect(v.lines.at(-1)?.text).toContain('count the houses');
});

it.each(['check', 'return'] as const)('lets the traveler answer the returning jar once with %s', response => {
  const v = opening();
  expect(v.talk({type:'challenge',response})).toBe(false);
  v.talk({type:'intervene',proposal:'ration'});
  while(v.turn < 15) v.step();
  v.talk({type:'ask',target:'tsveta'});
  v.talk({type:'relay',target:'stoyan',claim:'narrow-bed'});
  while(v.turn < 22) v.step();
  expect(v.canChallenge).toBe(false);
  while(v.turn < 24) v.step();
  expect(v.awaitingChallenge).toBe(true);
  const preview=v.preview();
  expect(preview.talk({type:'challenge',response})).toBe(true);
  expect(v.canChallenge).toBe(true);
  v.commit(preview);
  expect(v.talk({type:'challenge',response})).toBe(false);
  expect(v.turn).toBe(25);
  expect(v.publicPlans.recount.names).toEqual([]);
  expect(v.answer('Whose jar was it?')).toContain('left the names blank');
  expect(v.lines.at(-1)?.speaker).toBe(response==='return'?'Baba Rada':'Tsveta');
  if(response==='check'){
    v.step();
    expect(v.publicPlans.recount.names).toEqual(['Baba Rada']);
    expect(v.agreement).toBe(false);
    v.step();
    expect(v.agreement).toBe(true);
  }
});

it('closes an unanswered dispute without inventing a witness', () => {
  const v = opening();
  v.talk({type:'intervene',proposal:'ration'});
  while(v.turn < 22) v.step();
  expect(v.takeCandidate('baba-rada',v.turn,'commit-recount')).toBe(true);
  while(v.turn < 46) expect(v.takeCandidate('stoyan',v.turn,'listen')).toBe(true);
  expect(v.lines.some(l=>l.text.includes('notch unfinished'))).toBe(true);
  expect(v.lines.some(l=>l.text.includes('Two households'))).toBe(false);
  expect(v.canChallenge).toBe(false);
  expect(v.publicPlans.recount).toEqual({enacted:false,names:[]});
  expect(v.agenda).not.toContain('recount');
});

it('carries the red thread into a fresh negotiation without watering twice', () => {
  const v = opening();
  v.talk({type:'intervene',proposal:'ration'});
  while(v.turn < 15) v.step();
  v.talk({type:'ask',target:'tsveta'});
  v.talk({type:'relay',target:'stoyan',claim:'narrow-bed'});
  while(v.turn < 56) v.step();
  expect(v.lines.some(l => l.text.includes('knot is still there'))).toBe(true);
  expect(v.answer('What is the red thread?')).toContain('one watering');
  expect(v.publicPlans.trial.names).toEqual([]);
  expect(v.takeCandidate('stoyan',56,'offer-one-bed')).toBe(false);
  expect(v.talk({type:'appeal',target:'stoyan',proposal:'trial',mode:'bargain'})).toBe(true);
  expect(v.takeCandidate('stoyan',57,'offer-one-bed')).toBe(true);
  expect(v.lines.at(-1)?.text).toContain('Same row');
  expect(v.takeCandidate('tsveta',58,'commit-trial')).toBe(true);
  expect(v.lines.at(-1)?.text).toContain('remembered to ask');
  expect(v.publicPlans.trial.enacted).toBe(false);
  expect(v.lines.filter(l=>l.text.includes('Stoyan carries river water'))).toHaveLength(1);
});

it('remembers two households after the old list expires, without granting a new tally', () => {
  const v = opening();
  v.talk({type:'intervene',proposal:'ration'});
  while (v.turn < 22) v.step();
  v.talk({type:'challenge',response:'check'});
  v.step();
  v.step();
  expect(v.publicPlans.recount.enacted).toBe(true);
  while (v.turn < 50) expect(v.takeCandidate('stoyan',v.turn,'listen')).toBe(true);
  expect(v.publicPlans.recount.enacted).toBe(false);
  expect(v.publicPlans.ration).toEqual({enacted:false,names:[]});
  expect(v.answer('Whose chipped jar?')).toContain('needs permission');
  expect(v.viewFor('lamia').remembered.join(' ')).toContain('two households');
  v.talk({type:'appeal',target:'lamia',proposal:'ration',mode:'bargain'});
  v.talk({type:'appeal',target:'baba-rada',proposal:'ration',mode:'reason'});
  expect(v.takeCandidate('baba-rada',v.turn,'commit-ration')).toBe(true);
  expect(v.tally).toBe(false);
  expect(v.takeCandidate('tsveta',v.turn,'bargain-ration-lamia')).toBe(true);
  expect(v.takeCandidate('lamia',v.turn,'commit-ration')).toBe(true);
  expect(v.tally).toBe(true);
  for (let i=0;i<12;i++) v.takeCandidate('stoyan',v.turn,'listen');
  expect(v.canChallenge).toBe(false);
  expect(v.lines.at(-1)?.text).toContain('I know that chip');
  expect(v.lines.filter(l=>l.text.includes('Whose turn is it?'))).toHaveLength(1);
});
