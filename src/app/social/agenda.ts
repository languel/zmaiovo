import type { Person } from './cast';

export type Initiative = 'dew' | 'revolt' | 'recount';
type Definition = {lead: Person; allies: Person[]} & Record<'pledge'|'join'|'yes'|'no'|'ask'|'start'|'end',string>;
export const initiatives: Record<Initiative,Definition> = {
  dew: {
    lead: 'samodiva-raina', allies: ['tsveta', 'baba-rada', 'stoyan'],
    ask: 'Raina, show us what a sheet can catch before sunrise.',
    pledge: 'I’ll stretch the linen over the meadow tonight.', join: 'I’ll bring the cloth and a clean jar.',
    yes: 'Let the grass pay us a little water before we give anything away.',
    no: 'And when the wind dries the cloth before dawn?',
    start: 'Raina and her helper peg linen across the meadow and put jars under the eaves.',
    end: 'The linen is dry again. Who will get up before dawn tomorrow?',
  },
  revolt: {
    lead: 'kuker-marin', allies: ['stoyan', 'tsveta', 'baba-rada'],
    ask: 'Marin, ring the bells. Let those who refuse tribute stand with you.',
    pledge: 'I’ll ring first. No more tribute.', join: 'I’ll stand beside Marin when the bells sound.',
    yes: 'She can hear a single voice and laugh. Let her hear the whole square.',
    no: 'When the bells fall quiet, who fills the jars?',
    start: 'Marin rings his bells. Another voice takes up the cry against tribute. The well gives the same thin trickle.',
    end: 'The square empties. Lamia is still waiting for an answer.',
  },
  recount: {
    lead: 'baba-rada', allies: ['tsveta', 'stoyan', 'kuker-marin'],
    ask: 'Rada, find out whose jar came back.',
    pledge: 'I’ll call the houses by name this time.', join: 'I’ll walk the line and ask who sent each jar.',
    yes: 'A house can borrow a jar. Let’s count the houses.',
    no: 'Must every family explain its thirst in public?',
    start: 'Rada calls the names. The chipped jar went back for a neighbour who cannot walk. Two households, one handle.',
    end: 'The neighbours take the list home. The next count will need fresh witnesses.',
  },
};

export const extraPlans = Object.keys(initiatives) as Initiative[];
export const isInitiative = (plan: string): plan is Initiative => Object.hasOwn(initiatives, plan);
export const canJoin = (id: Person, plan: Initiative) =>
  id === initiatives[plan].lead || initiatives[plan].allies.some(ally => ally === id);
