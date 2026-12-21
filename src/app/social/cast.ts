export const PEOPLE = ['lamia', 'kuker-marin', 'baba-rada', 'samodiva-raina', 'tsveta', 'stoyan'] as const;
export type Person = typeof PEOPLE[number];
export type Proposal = 'ration' | 'trial';
export type Mode = 'rumor' | 'omen' | 'reason' | 'hope' | 'fable' | 'bargain';
export const PROPOSALS = { ration: 'Share the trickle', trial: 'Try the river on one bed' } as const;
// Weights are authored hypotheses, not ranks or moral alignments.
export const CAST: Record<Person, {
  name: string; motive: string; history: string; voice: string;
  opening: Record<Proposal, number>; modes: Partial<Record<Mode, number>>;
  hears: Partial<Record<Mode, number>>; trust: Partial<Record<Person, number>>;
}> = {
  lamia: {
    name: 'Lamia', motive: 'Keep the well and its terms under her care.',
    history: 'She has left a trickle and demanded a sacrifice. She claims to have held back storms and to be able to bless the river.',
    voice: 'Measured, intimate; speaks as if she remembers more winters than the village does.',
    opening: { ration: .34, trial: -.82 }, modes: { omen: 1.3, bargain: 1.2, rumor: .55, fable: .8 },
    hears: { bargain: 1.3, fable: 1.1, hope: .5 }, trust: { 'baba-rada': .95, 'kuker-marin': .44, stoyan: .58 },
  },
  'kuker-marin': {
    name: 'Kuker Marin', motive: 'Restore the ways from before Lamia; keep spirits out and resist the miller’s changes.',
    history: 'He wears the bells to drive away what he believes the village has invited to its own well.',
    voice: 'Blunt and grounded in the old rites. Does not casually concede the Lamia’s authority.',
    opening: { ration: -.32, trial: -.58 }, modes: { fable: 1.5, omen: 1.1, reason: .8 },
    hears: { fable: 1.35, omen: 1.2, hope: .65 }, trust: { lamia: .32, tsveta: 1, 'baba-rada': .9 },
  },
  'baba-rada': {
    name: 'Baba Rada', motive: 'Be heard before the village mistakes haste for courage.',
    history: 'Blind, she reads sounds and changes in familiar routines as signs; her observations and her interpretations can part company.',
    voice: 'Spare and concrete. Names the thing she noticed before saying what it might mean.',
    opening: { ration: .56, trial: -.25 }, modes: { omen: 1.4, fable: .95, rumor: .85 },
    hears: { omen: 1.3, rumor: 1.12, reason: .8 }, trust: { tsveta: 1, 'samodiva-raina': .87 },
  },
  'samodiva-raina': {
    name: 'Samodiva Raina', motive: 'Have the river heard, not treated as a ditch or an enemy.',
    history: 'She claims she can speak to the water spirit. No one else can verify what she heard.',
    voice: 'Oracular about the river, plain about what she actually saw.',
    opening: { ration: .05, trial: .18 }, modes: { hope: 1.25, rumor: 1.05, fable: 1.1 },
    hears: { hope: 1.3, fable: 1.2, bargain: .9 }, trust: { 'baba-rada': .91, lamia: .62 },
  },
  tsveta: {
    name: 'Tsveta', motive: 'Keep enough water for both the dye bath and the garden.',
    history: 'A weaver and embroiderer (везачка). What goes into one jar is no longer available for the other.',
    voice: 'Exact, tactile; counts in jars, skeins and rows.',
    opening: { ration: .43, trial: .03 }, modes: { reason: 1.15, bargain: 1.5, hope: .8 },
    hears: { reason: 1.25, bargain: 1.38, hope: 1.05, rumor: .68 }, trust: { stoyan: .81, 'baba-rada': .98 },
  },
  stoyan: {
    name: 'Stoyan', motive: 'Find a route from the river so the village need not depend on the well.',
    history: 'Craftsman and miller in this pass; knows how to make the wheel turn, not whether the water is fit to drink.',
    voice: 'Practical, sometimes overeager; sketches with the things at hand.',
    opening: { ration: -.38, trial: .77 }, modes: { reason: 1.4, hope: 1.15, bargain: 1.2 },
    hears: { reason: 1.3, bargain: 1.22, omen: .6 }, trust: { tsveta: 1, lamia: .55, 'kuker-marin': .7 },
  },
};

export type Claim = 'river-danger' | 'river-speaks' | 'three-pulls' | 'narrow-bed';
export const CLAIMS: Record<Claim, { source: Person; title: string; account: string }> = {
  'river-danger': { source: 'lamia', title: 'Lamia’s warning', account: 'Lamia says the river is dangerous unless she blesses it.' },
  'river-speaks': { source: 'samodiva-raina', title: 'Raina’s account', account: 'Raina says she heard the water spirit, and that it did not offer the river without terms.' },
  'three-pulls': { source: 'kuker-marin', title: 'The fable of the cart', account: 'The eagle, crab and pike all pull and the cart stays where it is.' },
  'narrow-bed': { source: 'tsveta', title: 'Tsveta’s condition', account: 'Tsveta would consider testing one garden bed, not risking the whole garden.' },
};

// Facts shared by everyone. The claims above remain attributed, even when repeated.
export const village = {
  well: { supply: 'trickle', keeper: 'lamia', sacrifice: 'unsettled' },
  river: { drinkingSafety: 'unknown', speaker: 'samodiva-raina' },
  mill: { operator: 'stoyan' },
  garden: { keeper: 'tsveta', limit: 'one marked bed' },
  tallyKeepers: ['baba-rada', 'tsveta'],
} as const;

export const isPerson = (id: string): id is Person => PEOPLE.some(person => person === id);

export const needs: Record<Person, string> = {
  lamia: 'Count the trickle, if you wish. Who will answer for the last jar?',
  'baba-rada': 'Let me hear each jar strike the stone. I can keep the count myself.',
  'kuker-marin': 'Before she came, we took the bells to the river. I want that path open again.',
  'samodiva-raina': 'Leave the reeds where they are. I can hear the water through them.',
  tsveta: 'One bed, not the whole garden. If he means that, I’ll listen.',
  stoyan: 'A bed whose keeper says yes. I can bring the water, but I can’t lend someone else’s soil.',
};
