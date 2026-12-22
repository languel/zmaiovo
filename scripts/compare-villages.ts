import { readFileSync, writeFileSync } from 'node:fs';
import { compareVisits, type Experiment } from '../src/app/social/experiment';

const arg = (name: string) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? undefined : process.argv[i+1];
};
const input = arg('input');
const output = arg('out');
const scenario: Experiment = input ? JSON.parse(readFileSync(input, 'utf8')) : {
  seed: 27, fork: 7, until: 15, branches: [
    { name: 'Observe', actions: [] },
    { name: 'Beans', actions: [{ at: 7, move: { type: 'intervene', proposal: 'trial' } }] },
    { name: 'Tally', actions: [{ at: 7, move: { type: 'intervene', proposal: 'ration' } }] },
  ],
};
const seeds = arg('seeds')?.split(',').map(Number) ?? [scenario.seed];
const results = seeds.flatMap(seed => compareVisits({...scenario,seed}));
if (output) writeFileSync(output, JSON.stringify(results,null,2)+'\n', {flag:'wx'});
console.table(results.map(({seed,name,history}) => {
  const last = history.at(-1)!;
  return { seed, branch:name, turn:last.turn, phase:last.phase,
    enacted:Object.entries(last.plans).filter(([,p]) => p.enacted).map(([id]) => id).join(', ') || 'none',
    trustInStoyan:last.people.find(p => p.id === 'tsveta')?.trust.stoyan };
}));
