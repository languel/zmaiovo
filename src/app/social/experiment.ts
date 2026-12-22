import { SocialVillage, type TravelerMove } from './simulation';

export type Experiment = {
  seed: number;
  fork: number;
  until: number;
  branches: { name: string; actions: { at: number; move: TravelerMove }[] }[];
};

/** Fork once per seed. A scheduled action replaces the next autonomous turn. */
export function compareVisits({seed,fork,until,branches}: Experiment) {
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff ||
      !Number.isInteger(fork) || !Number.isInteger(until) || fork < 0 || until <= fork ||
      until > 1000 || !branches.length || branches.length > 32) throw new Error('Invalid experiment bounds');
  const base = new SocialVillage(seed);
  const advance = (v: SocialVillage) => {
    const before = v.turn;
    v.step();
    if (v.turn !== before + 1) throw new Error('Unexpected autonomous turn at ' + before);
  };
  while (base.turn < fork) advance(base);
  return branches.map(({name, actions}) => {
    const village = base.preview();
    const schedule = new Map(actions.map(({at,move}) => [at,move]));
    if (schedule.size !== actions.length || actions.some(({at}) => !Number.isInteger(at) || at < fork || at >= until))
      throw new Error('Invalid or duplicate action time in ' + name);
    const history = [village.trace.at(-1)!];
    while (village.turn < until) {
      const before = village.turn;
      const move = schedule.get(before);
      if (!move) advance(village);
      else if (!village.talk(move) || village.turn !== before + 1) throw new Error(name + ' rejected action at ' + before);
      history.push(village.trace.at(-1)!);
    }
    return { seed, name, fork, until, actions, history, lines: village.lines, outcome: village.describe() };
  });
}
