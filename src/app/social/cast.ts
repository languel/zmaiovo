export const PEOPLE = ['lamia', 'kuker-marin', 'baba-rada', 'samodiva-raina', 'tsveta', 'stoyan'] as const;
export type Person = typeof PEOPLE[number];
export type Proposal = 'ration' | 'trial' | import('./agenda').Initiative;
export type Mode = 'rumor' | 'omen' | 'reason' | 'hope' | 'fable' | 'bargain';
export const PROPOSALS = { ration: 'Share the trickle', trial: 'Water the beans from the river', dew: 'Collect dew and rain', revolt: 'Refuse tribute', recount: 'Count households' } as const;
export const titles: Record<Proposal,string> = { ration: 'Share the well', trial: 'Water the beans', dew: 'Catch dew & rain', revolt: 'Refuse tribute', recount: 'Count households' };
// Weights are authored hypotheses, not ranks or moral alignments.
export const CAST: Record<Person, {
  name: string; motive: string; history: string; voice: string;
  opening: Record<Proposal, number>; modes: Partial<Record<Mode, number>>;
  hears: Partial<Record<Mode, number>>; trust: Partial<Record<Person, number>>;
}> = {
  lamia: {
    name: 'Lamia', motive: 'Demand tribute for keeping the Halla away. Insist that only you can bless the river.',
    history: 'She has left a trickle and demanded a sacrifice. She claims to have held back storms and to be able to bless the river.',
    voice: 'Measured, intimate; speaks as if she remembers more winters than the village does.',
    opening: { ration: .34, trial: -.82, dew: -0.12, revolt: -0.95, recount: -0.28 }, modes: { omen: 1.3, bargain: 1.2, rumor: .55, fable: .8 },
    hears: { bargain: 1.3, fable: 1.1, hope: .5 }, trust: { 'baba-rada': .95, 'kuker-marin': .44, stoyan: .58 },
  },
  'kuker-marin': {
    name: 'Kuker Marin', motive: 'Restore the ways from before Lamia; keep spirits out and resist the miller’s changes.',
    history: 'He wears the bells to drive away what he believes the village has invited to its own well.',
    voice: 'Blunt and grounded in the old rites. Does not casually concede the Lamia’s authority.',
    opening: { ration: -.32, trial: -.58, dew: 0.07, revolt: 0.96, recount: 0.4 }, modes: { fable: 1.5, omen: 1.1, reason: .8 },
    hears: { fable: 1.35, omen: 1.2, hope: .65 }, trust: { lamia: .32, tsveta: 1, 'baba-rada': .9 },
  },
  'baba-rada': {
    name: 'Baba Rada', motive: 'Warn the next person you meet about a fresh bad omen. Keep count at the well.',
    history: 'Blind, she reads sounds and changes in familiar routines as signs; her observations and her interpretations can part company.',
    voice: 'Spare and concrete. Names the thing she noticed before saying what it might mean.',
    opening: { ration: .56, trial: -.25, dew: 0.25, revolt: -0.34, recount: 0.84 }, modes: { omen: 1.4, fable: .95, rumor: .85 },
    hears: { omen: 1.3, rumor: 1.12, reason: .8 }, trust: { tsveta: 1, 'samodiva-raina': .87 },
  },
  'samodiva-raina': {
    name: 'Samodiva Raina', motive: 'Persuade the households to catch morning dew and rain in jars instead of diverting the river.',
    history: 'She claims she can speak to the water spirit. No one else can verify what she heard.',
    voice: 'Oracular about the river, plain about what she actually saw.',
    opening: { ration: .05, trial: -.18, dew: 0.9, revolt: -0.1, recount: 0.11 }, modes: { hope: 1.25, rumor: 1.05, fable: 1.1 },
    hears: { hope: 1.3, fable: 1.2, bargain: .9 }, trust: { 'baba-rada': .91, lamia: .62 },
  },
  tsveta: {
    name: 'Tsveta', motive: 'Keep enough water for both the dye bath and the garden.',
    history: 'A weaver and embroiderer (везачка). What goes into one jar is no longer available for the other.',
    voice: 'Exact, tactile; counts in jars, skeins and rows.',
    opening: { ration: .43, trial: .03, dew: 0.42, revolt: 0.08, recount: 0.44 }, modes: { reason: 1.15, bargain: 1.5, hope: .8 },
    hears: { reason: 1.25, bargain: 1.38, hope: 1.05, rumor: .68 }, trust: { stoyan: .81, 'baba-rada': .98 },
  },
  stoyan: {
    name: 'Stoyan', motive: 'Win a gardener’s support for a canal from the mill so the village can stop paying tribute.',
    history: 'Miller who can lay out a ditch, knows how to make the wheel turn, not whether the water is fit to drink.',
    voice: 'Practical, sometimes overeager; sketches with the things at hand.',
    opening: { ration: -.38, trial: .77, dew: -0.28, revolt: 0.44, recount: 0.26 }, modes: { reason: 1.4, hope: 1.15, bargain: 1.2 },
    hears: { reason: 1.3, bargain: 1.22, omen: .6 }, trust: { tsveta: 1, lamia: .55, 'kuker-marin': .7 },
  },
};

export type Claim = 'river-danger' | 'river-speaks' | 'old-rite' | 'narrow-bed';
export const CLAIMS: Record<Claim, { source: Person; title: string; account: string }> = {
  'river-danger': { source: 'lamia', title: 'Lamia’s warning', account: 'Lamia says the river is dangerous unless she blesses it.' },
  'river-speaks': { source: 'samodiva-raina', title: 'Raina’s account', account: 'Raina says she heard the water spirit, and that it did not offer the river without terms.' },
  'old-rite': { source: 'kuker-marin', title: 'Marin’s memory', account: 'Marin says they rang the bells at the river long before Lamia came.' },
  'narrow-bed': { source: 'tsveta', title: 'Tsveta’s condition', account: 'Tsveta would consider watering one row of beans with river water, not risking the whole garden.' },
};

export const initialKnowledge = Object.fromEntries(PEOPLE.map(id => [
  id, (Object.keys(CLAIMS) as Claim[]).filter(key => CLAIMS[key].source === id),
])) as Record<Person, Claim[]>;

// Facts shared by everyone. The claims above remain attributed, even when repeated.
export const village: {
  well: { supply: string; keeper: Person; sacrifice: string };
  river: { drinkingSafety: string; speaker: Person };
  mill: { operator: Person };
  garden: { keeper: Person; limit: string };
  tallyKeepers: Person[];
} = {
  well: { supply: 'trickle', keeper: 'lamia', sacrifice: 'unsettled' },
  river: { drinkingSafety: 'unknown', speaker: 'samodiva-raina' },
  mill: { operator: 'stoyan' },
  garden: { keeper: 'tsveta', limit: 'one row of beans' },
  tallyKeepers: ['baba-rada', 'tsveta'],
};

export const isPerson = (id: string): id is Person => PEOPLE.some(person => person === id);

export const needs: Record<Person, string> = {
  lamia: 'Count the trickle, if you wish. Who will answer for the last jar?',
  'baba-rada': 'Let me hear each jar strike the stone. I can keep the count myself.',
  'kuker-marin': 'I need someone to stand beside me and refuse tribute. Where the water comes from after that, I don’t know.',
  'samodiva-raina': 'Put a jar under every eave. I’ll show you how to wring the dew from a sheet.',
  tsveta: 'One row of beans, not the whole garden. If he means that, I’ll listen.',
  stoyan: 'Tsveta’s permission to water her beans. I can bring the water, but I can’t lend someone else’s soil.',
};

// IDs stay fixed across experiments. Resolve references in authored prose in a
// single pass so a replacement never gets interpreted as another reference.
export const authoredNames = Object.fromEntries(PEOPLE.map(id => [id, CAST[id].name])) as Record<Person,string>;
const references = new Map(PEOPLE.flatMap(id => {
  const name = authoredNames[id];
  return [name, name.split(' ').at(-1)!].map(word => [word,id] as const);
}));
export const visitorNames = { scribe: 'The Scribe', traveler: 'Traveler' };
const pattern = new RegExp('\\b(' + [...references.keys()].join('|') + ')\\b', 'g');
export function storyText(text: string, roles?: Partial<Record<Person,Person>>) {
  const prose = text.replace(/\b(?:[Tt]he Scribe|Traveler)\b/g, word => {
    if (word === 'Traveler') return visitorNames.traveler;
    return visitorNames.scribe === 'The Scribe' ? word : visitorNames.scribe;
  });
  return prose.replace(pattern, word => {
    const key = references.get(word)!;
    const id = roles?.[key] ?? key;
    return id === key && CAST[id].name === authoredNames[id] ? word : CAST[id].name;
  });
}

export const rules = {
  threshold: .53, withdrawal: .08, persuasion: .16, variation: .10,
  travelerTrust: .75, rainChance: .45, offerStrength: .92, disclosure: .28,
  agenda: ['ration','trial'] as Proposal[], travelerKnows: [] as Claim[],
  events: [
    'The well gives a trickle. Lamia asks for a sacrifice, but will not say what counts.',
    'Some want to share the trickle. Stoyan wants to try the river. Neither has the backing to act.',
  ],
};

export function sharedFacts() {
  return [
    'Well supply: ' + village.well.supply + '. Keeper: ' + CAST[village.well.keeper].name + '. Sacrifice: ' + village.well.sacrifice + '.',
    'River drinking safety: ' + village.river.drinkingSafety + '. River speaker: ' + CAST[village.river.speaker].name + '.',
    'Sharing needs the keeper and one of ' + village.tallyKeepers.map(id => CAST[id].name).join(', ') + '.',
    'Watering needs ' + CAST[village.mill.operator].name + ' at the mill and ' + CAST[village.garden.keeper].name + ' at the garden. Limit: ' + village.garden.limit + '.',
  ].join(' ');
}
