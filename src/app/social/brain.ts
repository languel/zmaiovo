import { isTextTooSimilar } from '../../engine/dialogueText';
import { firstJar } from './scene';
import { CAST, PROPOSALS, type Person } from './cast';
import type { SocialVillage } from './simulation';

export const villageRules = [
  'You are performing a live folk drama in Zmaiovo. The Traveler can change minds. Keep the argument moving by responding to the last speaker.',
  'Drought leaves one jar by dawn. Lamia demands an unnamed sacrifice. Her protection from the Halla and her power to bless water are claims. River drinking safety is unknown.',
  'Lamia must allow sharing, and Rada or Tsveta must count the jars. A river test needs Stoyan and Tsveta to agree on watering one row of beans. Raina can collect dew or rain with a helper. Marin can rally neighbours against tribute but has no source of water. No canal has been dug.',
  'Only the supplied record establishes events. Never invent a ritual, action, agreement or outcome. Never decide for someone else. Avoid repetition.',
].join(' ');

// Give the actor an intention, never the line it is meant to invent.
const directions: Record<Person, [string, RegExp]> = {
  stoyan: ['Pitch your canal from the mill to Tsveta’s garden. Why keep paying tribute?', /canal|channel|ditch|millrace/i],
  tsveta: ['Ask in your own words: Stoyan, who will feed my family if your ditch ruins my crop?', /^(?!.*your family).*(family|beans|roots|feed|crop|harvest).*\?$/],
  'samodiva-raina': ['Offer a gentler alternative to the ditch. Tell Tsveta how to catch dew and rain.', /dew|rain/i],
  'baba-rada': ['Answer Raina. The swallows have fled, a bad omen. Urge counting the jars.', /swallow|bird|omen/i],
  lamia: ['Warn Marin that his bells cannot keep the Halla away. Claim only you can bless the river.', /Halla|bless/],
  'kuker-marin': ['Urge Stoyan to refuse tribute and join you in the square. Admit you have no water plan.', /tribute|rebel|rise|bell/i],
};

const beats: [RegExp, string, RegExp][] = [
  [/^Traveler, hold/, 'Ask the Traveler whose proposal to try first. Keep the question open.', /^.*traveler.*\?$/i],
  [/^I’ll count jars if/, 'Offer to count the jars if each household gets a fair turn.', /count|tally/i],
  [/^I’ll count by ear/, 'Promise to count jars by the sound of each rim touching stone.', /count|tally/i],
  [/^I will let you count/, 'Permit the tally but insist the tribute is still owed.', /^(?=.*(?:tally|count))(?=.*(?:tribute|sacrifice|debt|owe))/i],
  [/^Two hands put/, 'Report that a tally stick now marks turns at the well. The trickle is unchanged.', /tally|notch/i],
  [/^One row of beans/, 'Promise Tsveta one row of beans only, no digging and no drinking.', /beans|one row|single row/i],
  [/^I’ll let Stoyan water/, 'Give consent to water just the first row of beans.', /beans|row/i],
  [/^I’ll leave my spade/, 'Say you will carry the jar without digging. Speak as I.', /jar|carry/i],
  [/^Stoyan carries/, 'Report that Stoyan carries river water to one row of beans with Tsveta’s permission.', /stoyan.*(?:beans|row)/i],
  [/^The soil holds the water\./, 'Report that the soil held water and Tsveta tied a red thread. Drinking safety remains unknown.', /thread/i],
];

export type Think = (system: string, task: string) => Promise<string>;

export function rolePrompt(village: SocialVillage, id: Person) {
  const view = village.viewFor(id);
  return [villageRules, 'You play ' + view.name + '. ' + view.history, view.voice,
    'Your objective: ' + view.objective, village.agenda.map(plan => PROPOSALS[plan] + ' — ' + view.stance[plan]).join('. '),
    'People you trust (0 to 1) ' + Object.entries(view.trust).map(([k,v]) => CAST[k as Person].name + ' ' + v).join(', '),
    ...view.remembered, ...view.witnessed].join('\n');
}

// The improviser can change the phrasing, never the speech act. In particular,
// don't fill in answers to questions that are meant to drive the next turn.
export function keepsBeat(original: string, take: string) {
  if (original.endsWith('?') && !/[.!]/.test(original) && !take.endsWith('?')) return false;
  if (/^(?:ask|tell|promise|urge|report|warn|offer|admit)\b/i.test(take) && !/^(?:ask|tell|promise|urge|report|warn|offer|admit)\b/i.test(original)) return false;
  if (/\bI (?:will |shall )?\w+\b.*\byourself\b/i.test(take)) return false;
  if (/\b(?:don’t have my word|not yet|no promise)\b/i.test(original) &&
      /\b(?:I agree|I promise|I pledge|I will|I['’]ll|have my word)\b/i.test(take)) return false;
  if (/^Two houses/i.test(original) && !/\btwo (?:houses|households|homes|families)\b/i.test(take)) return false;
  if (/^Rain rattles/i.test(original) && /\bRaina\b/i.test(take)) return false;
  if (/\b(?:safe to drink|safe for drinking|water is safe|river is safe)\b/i.test(take) &&
      !/\b(?:unknown|whether|nobody knows|no one knows|untested)\b/i.test(take)) return false;
  return true;
}

export async function perform(village: SocialVillage, start: number, think: Think, label: string, source?: () => import('../../engine/types').ChatMessage['source'], retry = false) {
  for (const line of village.lines.slice(start)) {
    if (line.from === 'traveler') continue;
    const actor = line.from;
    const opening = actor && firstJar.some(row => row[5] === line.text) ? directions[actor] : undefined;
    const beat = beats.find(([pattern]) => pattern.test(line.text));
    const direction = opening?.[0] ?? beat?.[1];
    const required = opening?.[1] ?? beat?.[2];
    const prior = village.lines.slice(0, line.id - 1).filter(l => actor
      ? (opening && l.from !== 'traveler' && !l.privateToTraveler) || l.from === actor || l.to === actor || (!l.to && !l.privateToTraveler)
      : !l.privateToTraveler && l.from !== 'traveler').slice(-2);
    const inRole = (text: string) =>
      !(actor === 'baba-rada' && /\bI (see|saw|watch)\b/i.test(text)) &&
      !(actor !== 'lamia' && /\bI (?:can |will |shall )?bless\b/i.test(text));
    const role = actor ? rolePrompt(village, actor) : villageRules + '\nYou are the Scribe. Report only the specified event in third person.';
    const task = [...prior.map(l => l.speaker + ': ' + l.text),
      actor ? 'Speak as ' + line.speaker + ' to ' + (line.listener ?? (line.privateToTraveler ? 'the Traveler' : 'the village')) + ' in first person.' : '',
      direction ?? (line.text.endsWith('?') ? 'Ask this question in your own words, leaving the answer open: ' : 'Keep the exact meaning of this beat in fresh words: ') + line.text,
      actor ? 'Say ONE sentence under 26 words. Dialogue only. No labels or stage directions.' : 'One sentence under 26 words. No dialogue or labels.'].join('\n');
    try {
      const clean = (s: string) => s.trim().replace(/^["“]|["”]$/g, '').replace(/^Traveler:\s*/i, 'Traveler, ').replace(/^[^:\n]{1,22}:\s*/, '');
      const extract = (s: string) => {
        if (!required) return clean(s);
        const sentences = clean(s).match(/[^.!?]+[.!?]+/g) ?? [];
        const candidates = [...sentences, sentences.slice(0, 2).join('')];
        return candidates.map(t => t.trim()).find(t => inRole(t) && required.test(t) && t.split(/\s+/).length <= 32) ?? '';
      };
      let words = extract(await think(role, task));
      if (!words && direction && retry) {
        words = extract(await think(villageRules + ' You play ' + line.speaker + '.', direction + ' Give your exact words in one short sentence. No explanation.'));
      }
      if (!words || !keepsBeat(line.text,words) || /\bbeds?\b/i.test(words) || !inRole(words) || words === line.text || words.split(/\s+/).length > 38 || !/[.!?]$/.test(words) ||
          /\b(\w+(?:\s+\w+){3})\b.*\b\1\b/i.test(words) || /\b(?:basil|yarrow|altar)\b/i.test(words) ||
          isTextTooSimilar(words, village.lines.slice(Math.max(0, line.id - 32), line.id - 1).map(l => l.text), .62)) {
        line.brain = 'Story Sim · rejected line';
        continue;
      }
      line.text = words;
      line.source = source?.();
      line.brain = label;
    } catch { line.brain = 'Story Sim · model unavailable'; }
  }
}
