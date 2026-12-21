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
