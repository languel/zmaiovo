import type { ChatMessage } from '../engine/types';
import { titles, type Proposal } from './social/cast';
import { topics, type Plans } from './scribeRecord';
export { pledgeRecord, type Plans } from './scribeRecord';

export function scribeIntent(text: string) {
  if (/\b(folktale|fable|legend|fairy tale|tell (me |us )?(a |an |the )?(tale|story|myth))\b/i.test(text)) return 'tale';
  if (/\b(choices?|options?|what can (?:I|we) do|what should (?:I|we) do|what are my moves)\b/i.test(text)) return 'choice';
  if (/\b(what (?:colou?r|did I|was my)|where did I|remember|what I (?:said|did))\b/i.test(text)) return 'memory';
  if (/^I (?:cover|set|drop|tip|hold|lay|carry|draw|wrap|hang|hide|lower|press|tap|lift|pour)\b/i.test(text)) return 'play';
  if (/\b(if I|if we|suppose|imagine|what if|what might|I (?:offer|bring|turn|tie|place|put|leave|break|kneel|whisper))\b/i.test(text)) return 'play';
  return 'record';
}

// Only a full, previously offered pair authorizes a shorthand choice.
const pairs = [
  ['Send Marin to ask Stoyan about refusing tribute', 'risk Lamia’s anger', 'Send Rada to ask Lamia about sharing the well', 'leave the debt unsettled'],
  ['Send Stoyan to ask Tsveta about testing one row of beans', 'risk the crop', 'Send Raina to ask Tsveta about catching dew', 'risk a dry dawn'],
  ['Send Marin to ask Rada about water after the bells', 'let the square fall quiet', 'Send Stoyan to ask Lamia about the debt', 'risk opening the quarrel again'],
  ['Send Rada to ask Tsveta about the household tally', 'delay the next jar', 'Send Marin to ask Stoyan about refusing tribute', 'risk the peace at the well'],
  ['Send Tsveta to ask Stoyan about the roots', 'lose another day of planting', 'Send Raina to ask Rada about a second source', 'leave the garden waiting'],
];
const offer = ([a,costA,b,costB]: string[]) => a + ', and ' + costA + '. Or ' + b[0].toLowerCase() + b.slice(1) + ', and ' + costB + '.';
export function chosenMeeting(question: string, last?: string) {
  const match = question.trim().match(/^(?:I (?:choose|pick) )?(?:the |option )?(first|second|1|2)(?: one)?[.!]?$/i);
  const pair = pairs.find(p => last?.endsWith(offer(p)));
  if (match && pair) return pair[/^(first|1)$/i.test(match[1]) ? 0 : 2];
}

const actions = /^(?:I (?:put|tie|turn|lay|place|offer|carry|hold|leave|bring|wear|give|take|knot|hide|break|draw|drop|pick|wrap|hang|set|tied|left|gave|brought|cover|tip|whisper|pour|tap|press|lift|lower)|my .+? (?:is|was))\b/i;
export function recallGesture(question: string, history: ChatMessage[]) {
  // Shared verbs alone ("where did I put ...") are not evidence of a shared object.
  const words = question.toLowerCase().match(/[a-z]{3,}/g)?.filter(w =>
    !/^(the|and|did|was|you|how|what|where|which|when|with|that|remember|colour|color|have|about|from|this|said|say|earlier|first|last|still|before|does)$/.test(w)
    && !actions.test('I ' + w)) ?? [];
  let best = '', score = 0;
  for (const m of history.slice(-40).reverse()) {
    if (m.source !== 'human-text' || m.text === question || scribeIntent(m.text) === 'tale') continue;
    for (const line of m.text.split(/(?<=[.!?])\s+/).reverse()) {
      if (!actions.test(line) || line.includes('?') || line.length > 250) continue;
      const tokens = new Set(line.toLowerCase().split(/[^a-z]+/));
      const matches = words.filter(w => tokens.has(w)).length;
      if (matches > score) { best = line; score = matches; }
    }
  }
  if (best) return 'I kept your words, Traveler. “' + best + '”';
}

// Give a small model one concrete stake. A stock description of the well tends
// to turn *every* story into a story about a jar, even when nowhere near it.
function stake(question: string, plans?: Plans) {
  if (/\bshadow\b/i.test(question)) return 'Your shadow is the only thing that follows you home.';
  if (/\bloom\b/i.test(question)) return 'Without her loom Tsveta cannot weave.';
  if (/\b(?:bread|loaf|rye)\b/i.test(question)) return 'Think of your own table at supper.';
  if (/\b(?:break|smash|crack)\b/i.test(question) && /\b(?:cup|bowl|jar)\b/i.test(question) && /\blamia\b/i.test(question)) return 'Lamia wants tribute. What if she takes the broken vessel as an insult?';
  if (/\b(name|voice|dreams?)\b/i.test(question)) return 'Imagine the first ordinary thing that becomes impossible without it.';
  if (/\b(tally|notches|recount)\b/i.test(question)) return 'Without her notches Rada cannot tell who has had a share.';
  if (/\b(weaver|dye|cloth)\b/i.test(question)) return 'Tsveta needs the water for her dye bath too.';
  if (/\b(beans?|roots?|canal|millrace|garden|ditch)\b/i.test(question)) return plans?.trial.enacted
    ? 'Only one row was watered. Tsveta has the rest of the garden to lose.'
    : 'The roots may rot in river mud. One row is the most Tsveta dares risk.';
  if (/\bbells?\b/i.test(question) && /\b(silen\w*|quiet|stop\w*)\b/i.test(question))
    return 'How will Marin call his neighbours to the square?';
  if (/\b(bells?|tribute|refus\w*|lamia)\b/i.test(question)) return plans?.revolt.enacted
    ? 'The bells rang in refusal. There is no extra water.'
    : 'Marin wants to refuse tribute. Ringing bells cannot fill an empty cup.';
  if (/\b(jars?|well|water|line)\b/i.test(question)) return 'One jar a day. Think about the last household going thirsty.';
  return 'Think about the walk home or the meal tonight.';
}

// Whole facts only. Never truncate a sentence halfway through a qualification.
export const WORLD_BUDGET = 420;
export const MEMORY_BUDGET = 360;
export function worldBrief(question: string, record: string, plans?: Plans, guidance?: string) {
  const facts = ['One jar by dawn. Lamia demands tribute. River safety unknown.'];
  const add = (line:string) => {
    if (line && facts.join(' ').length + line.length < WORLD_BUDGET) facts.push(line);
  };
  const keys = Object.keys(topics) as Proposal[];
  const relevant = keys.filter(id => topics[id].test(question));
  if (plans) for (const id of relevant) {
    const plan = plans[id];
    add(titles[id] + (plan.enacted ? ' in effect' : plan.expired ? ' lapsed' : ' pending') + '. Pledged: ' + (plan.names.join(', ') || 'nobody') + '.');
  }
  if (guidance) add(guidance);
  for (const sentence of record.split(/(?<=[.!?])\s+/)) {
    if (!relevant.length || relevant.some(id => topics[id].test(sentence))) add(sentence);
  }
  return facts.join(' ');
}

type Message = {role: 'system'|'user'|'assistant'; content: string};
export function scribePrompt(question: string, history: ChatMessage[], record: string, guidance?: string, plans?: Plans): Message[] {
  const intent = scribeIntent(question);
  const gesture = intent === 'play' && !/\b(if|might|would|suppose|imagine|cost|risk|lose|price)\b/i.test(question);

  // Only keep private exchanges. Public narration and unpaired assistant lines are not memories.
  const past = history.filter(m => m.source === 'human-text' || m.scribeReply);
  if (past.at(-1)?.source === 'human-text' && past.at(-1)?.text === question) past.pop();
  if (intent === 'tale') return [
    {role:'system',content:'You are a Bulgarian fireside storyteller. Tell a tiny invented legend. Begin with the object or animal in the question. Two short sentences. The ending changes something we still see today. Tell only the legend.'},
    {role:'user',content:question},
  ];
  if (intent === 'choice' || gesture) {
    const scene = question.split(/(?:give me|what (?:can|should) (?:I|we) do|what are my|choices?|options?)/i)[0].trim();
    return [
      {role:'system',content:'You narrate a folk game. The visitor acts. Describe one concrete sight or sound in second person. Use an object they mention. One short sentence, no new action.'},
      {role:'user',content:scene.replace(/^I /,'You ').replace(/\bmy\b/gi,'your') || 'The village waits beside a well that yields one jar each dawn.'},
    ];
  }
  const system = intent === 'play'
    ? 'Answer the traveler as a shrewd village elder. Use the hint to show a specific risk in a single sentence. Begin with You might. Hint: ' + stake(question,plans)
    : [
    'You are the Scribe of Zmaiovo, a wry, warm village storyteller. Speak to the Traveler as you. Give only your reply, under 45 words. Use concrete details, no stage directions.',
    'Only the record establishes deeds or promises. Never act for the Traveler.',
    'Record: ' + worldBrief(question,record,plans,guidance), 'Answer from the record. Keep names and uncertainty exact. Admit what is unknown.',
    ].join('\n');
  const messages: Message[] = [{role:'system',content:system}];
  // "What might it cost?" is not a reference to the last scene. Feeding the
  // model several old exchanges here made it start speaking as the Traveler.
  const prompt = intent === 'play'
    ? question.replace(/what (?:might|would|will|could) (?:it|that|this) cost (?:me|us)/gi, 'what do I risk')
    : question;
  if (intent === 'play') {
    const references = /\b(?:it|that|them|there|again|instead)\b/i.test(prompt);
    const tokens = new Set(prompt.toLowerCase().split(/[^a-z]+/));
    for (let i=past.length-1; i>0 && i>=past.length-8; i--) {
      const user = past[i-1], reply = past[i];
      if (!reply.scribeReply || user.source !== 'human-text' || !actions.test(user.text) || scribeIntent(user.text) === 'tale') continue;
      const detail = user.text.split(/(?<=[.!?])\s+/)[0];
      const answer = reply.text.split(/(?<=[.!?])\s+/)[0];
      if (!references && !detail.toLowerCase().match(/[a-z]{3,}/g)?.some(w =>
          !/^(the|and|you|what|that|this|with|can)$/.test(w) && tokens.has(w))) continue;
      if (!detail || !answer || detail.length + answer.length > MEMORY_BUDGET) continue;
      messages.push({role:'user',content:detail},{role:'assistant',content:answer});
      break;
    }
  }
  messages.push({role:'user',content:prompt});
  return messages;
}

export function stageReply(question: string, text: string, plans?: Plans) {
  const intent = scribeIntent(question);
  const lines = text.replace(/(?:last image|twist|scene|moral):\s*/gi, '').trim().match(/[^.!?]+[.!?]+[”"]?/g) ?? [];
  const clean = lines.slice(0,intent === 'choice' || intent === 'play' ? 1 : intent === 'tale' ? 2 : 3).join('').trim();
  const invalid = !clean || (intent !== 'tale' && /\b(?:I (?:drape|set|place|cover|whisper|hear|put|hold|tie|take|wrap|lay)|dollars?|euros?|small sum|pence)\b/i.test(clean)) || clean.split(/\s+/).length > 60 ||
    /\b(\w+(?:\s+\w+){3})\b.*\b\1\b|\b(?:system prompt|as an ai|\d+ words|I (?:turn|tie|put|offer) my|the river is safe|has pledged|have pledged|has agreed|have agreed)\b/i.test(clean);
  if (intent === 'choice') {
    const opening = invalid ? 'The well gives one jar at dawn. Who should hear you first?' : clean;
    let index = 1;
    if (plans?.revolt.enacted) index = 2;
    else if (/tribute|bells|refus/i.test(question)) index = 0;
    else if (/linen|dew|rain|beans|mill|garden/i.test(question)) index = plans?.trial.enacted || plans?.dew.enacted ? 4 : 1;
    else if (plans?.ration.enacted) index = 3;
    else if (/lamia/i.test(question) || plans?.revolt.names.length) index = 0;
    else if (plans?.trial.enacted || plans?.dew.enacted) index = 4;
    const choices = offer(pairs[index]);
    return {text:opening + ' ' + choices, fallback:invalid};
  }
  if (invalid) return;
  return {text:intent === 'tale' ? 'So the old ones tell it. ' + clean : clean, fallback:false};
}
