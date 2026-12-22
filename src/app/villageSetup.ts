import { z } from 'zod';
import { CAST, CLAIMS, initialKnowledge, needs, PEOPLE, PROPOSALS, rules, sharedFacts, storyText, titles, village, visitorNames } from './social/cast';
import { initiatives } from './social/agenda';
import { firstJar } from './social/scene';
import { firsthand, stanceLimits, voices } from './social/simulation';
import { setVillageRules, standardRules } from './social/brain';
import { VISITOR_PROLOGUE } from './visitorChronicle';

export const storageKey = 'zmaiovo.debug.setup.v2';
const plan = z.enum(Object.keys(PROPOSALS) as (keyof typeof PROPOSALS)[]);
const claim = z.enum(Object.keys(CLAIMS) as (keyof typeof CLAIMS)[]);
const mode = z.enum(['reason','rumor','omen','hope','fable','bargain']);
const person = z.enum(PEOPLE);
export const claims = claim.options;
export const plans = plan.options;
export const modes = mode.options;
const text = z.string().max(8000).refine(s => !!s.trim(), 'Text cannot be blank');
const name = z.string().trim().min(1).max(48).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'-]*$/u);
const weight = z.number().min(0).max(1);
const opinion = z.number().min(-1).max(1);
const influence = z.number().min(0).max(2);
const unique = (items: string[]) => new Set(items).size === items.length;
const group = z.array(person).min(1).refine(unique,'Duplicate member');
const initiative = z.strictObject({
  lead: person, allies: group, ask: text, pledge: text, join: text, yes: text, no: text, start: text, end: text,
}).refine(i => !i.allies.includes(i.lead), 'A lead needs a different ally');
const schema = z.strictObject({
  title: text, subtitle: text, visitorNames:z.strictObject({scribe:name, traveler:name}),
  seed: z.number().int().min(1).max(0xffffffff),
  prologue: text, brainRules: text,
  village: z.strictObject({
    well: z.strictObject({ supply: text, keeper: person, sacrifice: text }),
    river: z.strictObject({ drinkingSafety: text, speaker: person }),
    mill: z.strictObject({ operator: person }), garden: z.strictObject({ keeper: person, limit: text }),
    tallyKeepers: group,
  }).refine(v => v.mill.operator !== v.garden.keeper && !v.tallyKeepers.includes(v.well.keeper),
    'The mill and garden need different people. The well keeper cannot count their own jars.'),
  rules: z.strictObject({
    threshold: opinion, withdrawal: opinion, persuasion: influence, variation: influence,
    travelerTrust: weight, rainChance: weight, offerStrength: influence, disclosure: opinion,
    agenda: z.array(plan).refine(unique), travelerKnows: z.array(claim).refine(unique),
    events: z.array(text).max(32),
  }),
  stanceLimits: z.strictObject({ oppose: opinion, favor: opinion }).refine(x => x.oppose < x.favor),
  proposals: z.record(plan, text), titles: z.record(plan, text),
  initiatives: z.strictObject({ dew: initiative, revolt: initiative, recount: initiative }),
  claims: z.record(claim,z.strictObject({ source: person, title: text, account: text, firsthand: text })),
  opening: z.array(z.strictObject({
    from: person, to: person, proposal: plan, mode, direction: z.union([z.literal(-1),z.literal(1)]), text,
  }).refine(row => row.from !== row.to, 'Choose a different listener')).max(100),
  people: z.record(person,z.strictObject({
    name, motive: text, history: text, voice: text, need: text,
    known: z.array(claim).refine(unique), opening: z.record(plan,opinion),
    modes: z.partialRecord(mode,influence), hears: z.partialRecord(mode,influence),
    trust: z.partialRecord(person,weight), arguments: z.partialRecord(mode,z.tuple([text,text])),
  })),
}).refine(s => unique(PEOPLE.map(id => s.people[id].name.toLowerCase())), 'Names must be distinct');
export type Setup = z.infer<typeof schema>;

export const original = schema.parse({
  title: 'Zmaiovo', subtitle: 'A village in drought', visitorNames,
  seed: 27, prologue: VISITOR_PROLOGUE, brainRules: standardRules, village, rules, stanceLimits,
  proposals: PROPOSALS, titles, initiatives,
  claims: Object.fromEntries(claims.map(key => [key,{ ...CLAIMS[key], firsthand: firsthand[key] }])),
  opening: firstJar.map(([from,to,proposal,mode,direction,text]) => ({from,to,proposal,mode,direction,text})),
  people: Object.fromEntries(PEOPLE.map(id => [id,{
    ...CAST[id], need: needs[id], known: initialKnowledge[id], arguments: voices[id],
  }])),
});

export function validateSetup(input: unknown): Setup {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error((issue.path.join('.') || 'Setup') + ' — ' + issue.message);
  }
  const data = result.data;
  for (const key of claims) {
    const known = data.people[data.claims[key].source].known;
    if (!known.includes(key)) known.push(key);
  }
  return data;
}

// Each page or headless process has one active definition. Never attach draft
// references to the running simulation. Temporary evaluations must be synchronous.
export function installSetup(input: Setup) {
  const data = validateSetup(input);
  Object.assign(village, data.village);
  Object.assign(visitorNames, data.visitorNames);
  Object.assign(rules, data.rules);
  Object.assign(stanceLimits, data.stanceLimits);
  Object.assign(PROPOSALS, data.proposals);
  Object.assign(titles, data.titles);
  Object.assign(initiatives, data.initiatives);
  for (const id of PEOPLE) {
    const { known, need, arguments: lines, ...actor } = data.people[id];
    initialKnowledge[id] = known;
    needs[id] = need;
    voices[id] = lines;
    CAST[id] = actor;
  }
  for (const key of claims) {
    const { firsthand: line, ...entry } = data.claims[key];
    CLAIMS[key] = { ...entry, title: storyText(entry.title) };
    firsthand[key] = line;
  }
  firstJar.length = 0;
  for (const row of data.opening) firstJar.push([row.from,row.to,row.proposal,row.mode,row.direction,row.text]);
  const changed = JSON.stringify(data.village) !== JSON.stringify(original.village) ||
    JSON.stringify(data.initiatives) !== JSON.stringify(original.initiatives);
  const instructions = changed && data.brainRules === standardRules
    ? 'Perform a live folk drama in Zmaiovo. Use only the supplied record. Never invent events or give consent for another person.'
    : storyText(data.brainRules);
  const leads = Object.values(initiatives).map(i =>
    CAST[i.lead].name + ' can ask one of ' + i.allies.map(id => CAST[id].name).join(', ') + ' to help. ' + storyText(i.pledge));
  setVillageRules(changed ? [instructions, sharedFacts(), ...leads].join(' ') : instructions);
}
