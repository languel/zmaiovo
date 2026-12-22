import type { ChatMessage } from '../engine/types';
import { titles, type Proposal } from './social/cast';

export function scribeIntent(text: string) {
  if (/\b(folktale|fable|legend|fairy tale|tell (me |us )?(a |an |the )?(tale|story|myth))\b/i.test(text)) return 'tale';
  if (/\b(choices?|options?|what can (?:I|we) do|what should (?:I|we) do|what are my moves)\b/i.test(text)) return 'choice';
  if (/\b(what (?:colou?r|did I|was my)|where did I|remember|what I (?:said|did))\b/i.test(text)) return 'memory';
  if (/\b(if I|if we|suppose|imagine|what if|what might|I (?:offer|bring|turn|tie|place|put|leave|break|kneel|whisper))\b/i.test(text)) return 'play';
  return 'record';
}

export type Plans = Record<Proposal, { names: string[]; enacted: boolean }>;
export function pledgeRecord(question: string, plans: Plans) {
  if (!/\b(who|which|what|any|list|has|have|show)\b/i.test(question)) return;
  if (!/\b(pledge[ds]?|commitments?|committed|promises?|promised|given (?:their|his|her) word)\b/i.test(question)) return;
  const rows = (Object.keys(plans) as Proposal[]).flatMap(id => {
    const {names,enacted} = plans[id];
    return names.length || enacted ? [titles[id] + ' — ' + (names.join(' and ') || 'no names') + (enacted ? ' (in effect)' : ' (pledged)')] : [];
  });
  return rows.length ? 'Here is what I have in ink. ' + rows.join('. ') + '.' : 'No one has given their word yet, Traveler. The rest is talk.';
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

export function recallGesture(question: string, history: ChatMessage[]) {
  const words = question.toLowerCase().match(/[a-z]{3,}/g)?.filter(w => !/^(the|and|did|was|you|how|what|where|which|when|with|that|remember|colour|color|have|about|from|this)$/.test(w)) ?? [];
  for (const m of history.slice(-40).reverse()) {
    if (m.source !== 'human-text' || m.text === question) continue;
    const line = m.text.split(/(?<=[.!?])\s+/).find(t => /^I (?:put|tie|turn|lay|place|offer|carry|hold|leave|bring|wear|give|take|knot|hide|break|draw|drop|pick|wrap|hang|set|tied|left|gave|brought)\b/i.test(t) && !t.includes('?') && t.length < 250);
    if (line && words.some(w => line.toLowerCase().split(/[^a-z]+/).includes(w))) return 'I kept your words, Traveler. “' + line + '”';
  }
}

// Whole facts only. Never truncate a sentence halfway through a qualification.
export const WORLD_BUDGET = 420;
export const MEMORY_BUDGET = 360;
const topics: Record<Proposal,RegExp> = {
  revolt:/tribute|sacrifice|bells|marin|refus|lamia/i,
  ration:/ration|well|share|jar|rada|lamia/i,
  trial:/mill|garden|beans|canal|stoyan|tsveta|river/i,
  dew:/rain|dew|linen|tsveta/i,
  recount:/count|chipped|household|rada/i,
};
export function worldBrief(question: string, record: string, plans?: Plans, guidance?: string) {
  const facts = ['One jar by dawn. Lamia demands tribute. River safety unknown.'];
  const add = (line:string) => {
    if (line && facts.join(' ').length + line.length < WORLD_BUDGET) facts.push(line);
  };
  const keys = Object.keys(topics) as Proposal[];
  const relevant = keys.filter(id => topics[id].test(question));
  if (plans) for (const id of relevant) {
    const plan = plans[id];
    add(titles[id] + (plan.enacted ? ' in effect' : ' pending') + '. Pledged: ' + (plan.names.join(', ') || 'nobody') + '.');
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
  const task = {
    memory: 'Answer from the Traveler’s own earlier words. Say “you” for the Traveler. If missing, admit you cannot recall.',
    play: 'Answer the gesture or hypothetical with a specific possible cost. Leave the decision to the Traveler. Use “might” or “could”.',
    record: 'Answer from the record. Keep names and uncertainty exact. Admit what is unknown.',
  };
  // Only keep private exchanges. Public narration and unpaired assistant lines are not memories.
  const past = history.filter(m => m.source === 'human-text' || m.scribeReply);
  if (past.at(-1)?.source === 'human-text' && past.at(-1)?.text === question) past.pop();
  if (intent === 'tale') return [
    {role:'system',content:'You are a Bulgarian fireside storyteller. Tell a tiny invented legend from long before Zmaiovo’s present drought. Give the tale a twist. Two short sentences, only the tale, no labels.'},
    {role:'user',content:question},
  ];
  if (intent === 'choice') return [
    {role:'system',content:'You are the Scribe of Zmaiovo. Speak to the Traveler as you. Describe a single detail from the gesture in one vivid sentence. No actions, decisions or dialogue. The village will supply choices afterwards.'},
    {role:'user',content:question.split(/(?:give me|what (?:can|should) (?:I|we) do)/i)[0].trim() || 'The village waits beside a well that yields one jar each dawn.'},
  ];
  const messages: Message[] = [{role:'system',content:[
    'You are the Scribe of Zmaiovo, a wry, warm village storyteller. Speak to the Traveler as you. Give only your reply, under 45 words. Use concrete details, no stage directions.',
    'Only the record establishes deeds or promises. Never act for the Traveler.',
    'Record: ' + worldBrief(question,record,plans,guidance), task[intent],
  ].join('\n')}];
  // A fictional tale should never become evidence in the next scene.
  let remaining = MEMORY_BUDGET;
  if (intent !== 'record') {
    for (let i=past.length-1; i>0 && i>=past.length-8; i--) {
      const user = past[i-1], reply = past[i];
      if (!reply.scribeReply || user.source !== 'human-text' || scribeIntent(user.text) === 'tale') continue;
      const detail = user.text.split(/(?<=[.!?])\s+/)[0];
      const answer = reply.text.split(/(?<=[.!?])\s+/)[0];
      if (!detail || !answer || detail.length + answer.length > remaining) continue;
      messages.splice(1,0,{role:'user',content:detail},{role:'assistant',content:answer});
      remaining -= detail.length + answer.length;
    }
  }
  messages.push({role:'user',content:question});
  return messages;
}

export function stageReply(question: string, text: string, plans?: Plans) {
  const intent = scribeIntent(question);
  const lines = text.replace(/(?:last image|twist|scene|moral):\s*/gi, '').trim().match(/[^.!?]+[.!?]+[”"]?/g) ?? [];
  const clean = lines.slice(0,intent === 'choice' ? 1 : 3).join('').trim();
  const invalid = !clean || clean.split(/\s+/).length > 60 ||
    /\b(\w+(?:\s+\w+){3})\b.*\b\1\b|\b(?:system prompt|as an ai|\d+ words|I (?:turn|tie|put|offer) my|the river is safe|has pledged|have pledged|has agreed|have agreed)\b/i.test(clean);
  if (intent === 'choice') {
    const opening = invalid ? 'The well gives one jar at dawn. Who should hear you first?' : clean;
    let index = 1;
    if (plans?.revolt.enacted) index = 2;
    else if (plans?.ration.enacted) index = 3;
    else if (/tribute|lamia|bells|refus/i.test(question) || plans?.revolt.names.length) index = 0;
    else if (plans?.trial.enacted || plans?.dew.enacted) index = 4;
    const choices = offer(pairs[index]);
    return {text:opening + ' ' + choices, fallback:invalid};
  }
  if (invalid) return;
  return {text:intent === 'tale' ? 'So the old ones tell it. ' + clean : clean, fallback:false};
}
