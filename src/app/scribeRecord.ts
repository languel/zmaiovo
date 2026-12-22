import { titles, type Proposal } from './social/cast';

export type Plans = Record<Proposal, { names: string[]; enacted: boolean; expired?: boolean }>;

export const topics: Record<Proposal, RegExp> = {
  revolt: /\b(?:tribute|sacrifice|bells?|marin|refus\w*|lamia|revolt)\b/i,
  ration: /\b(?:ration\w*|well|shar\w*|jars?|rada|lamia|tally)\b/i,
  trial: /\b(?:mill\w*|garden|beans?|canal|stoyan|tsveta|river|roots?)\b/i,
  dew: /\b(?:rain|raina|dew|linen|tsveta|swallows?)\b/i,
  recount: /\b(?:count\w*|recount|chipped|household\w*|rada)\b/i,
};
const ids = Object.keys(topics) as Proposal[];

function specificTopic(text: string): Proposal | undefined {
  if (/\b(?:tribute|refus\w*|revolt|bells?)\b/i.test(text)) return 'revolt';
  if (/\b(?:chipped|recount|households?)\b/i.test(text)) return 'recount';
  if (/\b(?:rain|dew|linen)\b/i.test(text)) return 'dew';
  if (/\b(?:beans?|garden|millrace|canal|ditch|irrigation)\b/i.test(text)) return 'trial';
  if (/\b(?:ration\w*|well|sharing|tally)\b/i.test(text)) return 'ration';
}

/** The model never decides who consented. An expired agreement can have new pledges. */
export function pledgeRecord(question: string, plans: Plans) {
  if (!/\b(who|which|what|any|list|has|have|did|show|is|are|whose|tell)\b/i.test(question)) return;
  if (!/\b(pledge[ds]?|commitments?|committed|promises?|promised|given (?:their|his|her) word|gave (?:their|his|her) word|signed on)\b/i.test(question)) return;
  const topic = specificTopic(question);
  const rows = (topic ? [topic] : ids).flatMap(id => {
    const {names, enacted} = plans[id];
    if (!names.length && !enacted) return [];
    return [titles[id] + ' — ' + (names.join(' and ') || 'no names') + (enacted ? ' (in effect)' : ' (pledged)')];
  });
  if (rows.length) return 'Here is what I have in ink. ' + rows.join('. ') + '.';
  if (topic) return 'No one has given their word this round for “' + titles[topic] + '”.';
  return 'No one has given their word yet, Traveler. The rest is talk.';
}

export function settledFact(question: string, plans?: Plans) {
  if (/\b(?:river|stream|millrace|river water)\b/i.test(question) &&
      /\b(?:drink\w*|drank|sip|swallow it|potable|safe|poison\w*)\b/i.test(question)) {
    return plans?.trial.enacted
      ? 'A row of beans has had river water. A root is no judge of what you can drink. No one has tested it for that.'
      : 'The mill wheel drinks from the river, Traveler. It can’t tell us whether we can. The water is untested.';
  }
  if (/\b(?:hail|halla|storm\w*|bless\w*)\b/i.test(question) && /\b(?:true|prove\w*|really|lamia|claims?|can she)\b/i.test(question))
    return 'Lamia says she held back the Halla and can bless the river. I have her word for it, and no proof.';
  if (!plans || /\b(if|might|could|would|suppose|how|when)\b/i.test(question)) return;
  const topic = specificTopic(question);
  if (!topic) return;
  if (topic === 'revolt' && /\b(risk\w*|at stake|danger\w*)\b/i.test(question))
    return plans.revolt.enacted
      ? 'Marin has company in the square now. The bells rang, but there’s still just one jar to go round.'
      : 'Marin wants to refuse tribute. He can make the bells ring, Traveler, but who will fill the jars?';
  if (!/\b(decided|passed|enacted|agreed|in effect|status|in force|still standing|what happened to|did (?:we|they|the village) (?:actually |already )?(?:refuse|share|test|water|catch|count)|(?:have|has) (?:we|they|the village) (?:already |actually )?(?:refused|shared|tested|watered|caught|counted))\b/i.test(question)) return;
  if (/\bwhy\b/i.test(question)) return;
  const plan = plans[topic];
  if (topic === 'revolt') {
    if (plan.enacted) return plan.names.join(' and ') + ' stood together and refused tribute. The bells rang. The well still gives one jar.';
    if (plan.expired) return 'The bells rang, but the square has emptied. No refusal stands this round.' + (plan.names.length ? ' A new pledge from ' + plan.names.join(' and ') + '.' : '');
    if (plan.names.length) return plan.names.join(' and ') + ' gave their word. The village has yet to refuse tribute together.';
    return 'Marin wants to refuse tribute. Nobody has pledged to stand in the square yet.';
  }
  if (plan.enacted) return '“' + titles[topic] + '” is in effect. ' + plan.names.join(' and ') + ' gave their word.';
  if (plan.expired) return 'The last round of “' + titles[topic] + '” has ended. No new agreement yet.';
  return '“' + titles[topic] + '” is still a proposal. ' + (plan.names.length ? plan.names.join(' and ') + ' gave their word.' : 'No one has pledged yet.');
}
