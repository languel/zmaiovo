import type { Person, Proposal, Mode } from './cast';

// A rehearsal score for the first jar. Each line acts on its listener.
// The simulation can leave this scene early when the Traveler opens a negotiation.
export const firstJar: readonly [Person, Person, Proposal, Mode, number, string][] = [
  ['stoyan', 'tsveta', 'trial', 'reason', 1, 'Tsveta, come up to the mill. I’ve marked a canal all the way to your gate. Why pay tribute when the river runs for free?'],
  ['tsveta', 'stoyan', 'trial', 'bargain', -1, 'And if your ditch spoils the roots, will you feed my family through the winter?'],
  ['samodiva-raina', 'tsveta', 'dew', 'hope', 1, 'Keep his spade out of it. Hang your linen over the grass tonight. Dew at dawn, rain in the jars under the eaves. Enough for us all.'],
  ['baba-rada', 'samodiva-raina', 'dew', 'omen', -1, 'Rain? I heard the swallows leave before the light. That’s a bad sign, Raina. We’d best count what we have.'],
  ['lamia', 'kuker-marin', 'trial', 'omen', -1, 'Your bells won’t turn the Halla from the fields, Marin. I kept her hail off your rye. Only I can bless that river.'],
  ['kuker-marin', 'stoyan', 'revolt', 'fable', 1, 'Stoyan, stand with me. When I ring the bells, we refuse her tribute. Where we’ll get water tomorrow, I can’t say.'],
];

export const phases = ['The miller’s proposal', 'At the well', 'The last drop', 'Negotiation', 'A trial', 'The tally', 'Two waters', 'A new round', 'Morning dew', 'The bells', 'The chipped jar'] as const;
export type Phase = typeof phases[number];
