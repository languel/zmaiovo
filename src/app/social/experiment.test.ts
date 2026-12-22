import { expect, it } from 'vitest';
import { compareVisits, type Experiment } from './experiment';

const example: Experiment = {seed:27,fork:7,until:15,branches:[
  {name:'beans',actions:[{at:7,move:{type:'intervene',proposal:'trial'}}]},
  {name:'tally',actions:[{at:7,move:{type:'intervene',proposal:'ration'}}]},
]};
it('shares the opening, then branches without contaminating either run', () => {
  const [beans,tally] = compareVisits(example);
  expect(beans.history[0]).toEqual(tally.history[0]);
  expect(beans.history.at(-1)?.plans.trial.enacted).toBe(true);
  expect(tally.history.at(-1)?.plans.trial.enacted).toBe(false);
  expect(tally.history.at(-1)?.plans.ration.enacted).toBe(true);
  expect(compareVisits({...example,branches:[...example.branches].reverse()})).toEqual([tally,beans]);
});
it('rejects invalid intervention timing instead of silently simulating the control', () => {
  expect(() => compareVisits({...example,fork:8})).toThrow(/action time/);
});
