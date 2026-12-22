import { z } from 'zod';
import { PEOPLE } from './social/cast';
import { phases } from './social/scene';
import { SocialVillage } from './social/simulation';
import { claims, plans, validateSetup, type Setup } from './villageSetup';

const person = z.enum(PEOPLE);
const claim = z.enum(claims);
const plan = z.enum(plans);
const turn = z.number().int().nonnegative();
const string = z.string();
const flag = z.boolean();
const stance = z.record(plan,z.number().min(-1).max(1));
const trust = z.partialRecord(person,z.number().min(0).max(1));
const source = z.enum(['lfm3-1.7b','lfm3-omni','minicpm5','bonsai2','webgpu-onnx','ollama','lmstudio','openai',
  'anthropic','gemini','github','browser-agent','openrouter','custom-api','human-text','human-voice','story-sim']);
const speech = z.object({
  senderId: string, senderName: string, text: string, timestamp: z.number(),
  kind: z.enum(['speech','narration']), addresseeId: string.optional(), source: source.optional(),
});
// Explicit allowlist. Never serialize the browser simulation, providers, map,
// reasoning traces or private settings. The visible Loom can include user text.
const loom = z.array(speech.extend({key:string}));
const conversations = z.array(z.object({
  id: string, participantIds: z.array(string), startedAt: z.number(), updatedAt: z.number(),
  active: flag, visitorGroup: z.literal(true).optional(),
  messages: z.array(speech.extend({
    id:string, kind:z.enum(['speech','narration','thought']).optional(), source, scribeReply:flag.optional(),
  })).transform(rows => rows.filter(row => row.kind !== 'thought')),
}));
const history = z.object({
  turn, phase: z.enum(phases), agenda: z.array(plan), end: turn,
  plans: z.record(plan,z.object({enacted:flag,names:z.array(string)})),
  people: z.array(z.object({id:person, objective:string, trust, stance, claims:z.array(claim), witnessed:flag}))
    .length(PEOPLE.length).refine(rows => rows.every((row,i) => row.id === PEOPLE[i])),
});
const social = z.strictObject({
  seed: turn, rng: turn.max(0xffffffff), count: turn, id: turn,
  minds: z.record(person,z.object({
    stance, committed: z.record(plan,flag), trust, heard: z.array(claim),
    previous: z.enum(['listen','appeal','relay','offer','commit']),
  })),
  lastEdge: z.array(z.tuple([string,turn])), lastText: z.array(z.tuple([string,turn])),
  lastSpeaker: person.optional(), travelerKnows: z.array(claim), guarantee: flag,
  renew: z.partialRecord(plan,turn), observations: z.array(person), recognizedHandle: flag,
  challenged: flag, challengeTurn: turn.optional(), invitedAt: turn.optional(), trialDue: turn.nullable(),
  log: z.array(z.object({
    id:turn, speaker:string, listener:string.optional(), text:string, kind:z.enum(['speech','event']),
    from:z.union([person,z.literal('traveler')]).optional(), to:person.optional(),
    privateToTraveler:flag.optional(), source:source.optional(), brain:string.optional(),
  })),
  accomplished: z.record(plan,flag), topics:z.array(plan), priority:z.enum(['dew','revolt','recount']).optional(),
  harvest: string.optional(), opening: turn, asked:flag, expired:z.array(plan), reopen:z.array(plan),
  focus:z.object({listener:person,speaker:person,plan}).optional(),
  request:z.object({speaker:person,listener:person,topic:string}).refine(r => r.speaker !== r.listener).optional(),
  trace:z.array(history).min(1).max(240), lastTopic:plan.optional(),
}).refine(s => s.trace.at(-1)?.turn === s.count && s.id === s.log.length &&
  s.log.every((line,i) => line.id === i+1) && s.trace.every(frame => frame.end <= s.id), 'Inconsistent turn history');

const stateSchema = z.strictObject({ social, loom:loom.optional(), conversations:conversations.optional() });
export type WorldState = z.infer<typeof stateSchema>;

export function captureState(story: SocialVillage, transcript?: object) {
  const wire = JSON.parse(JSON.stringify(story, (_,value) =>
    value instanceof Map || value instanceof Set ? [...value] : value));
  return stateSchema.parse({social:wire,...transcript});
}

export function restoreStory(state: WorldState) {
  const data = structuredClone(state.social);
  const story = new SocialVillage(data.seed);
  // Only validated state fields are assigned. Rehydrate collections used by
  // the engine, preserving their iteration order and the exact RNG cursor.
  return Object.assign(story, {
    ...data,
    minds: Object.fromEntries(PEOPLE.map(id => [id,{...data.minds[id],heard:new Set(data.minds[id].heard)}])),
    lastEdge:new Map(data.lastEdge), lastText:new Map(data.lastText),
    travelerKnows:new Set(data.travelerKnows), observations:new Set(data.observations),
    topics:new Set(data.topics), expired:new Set(data.expired), reopen:new Set(data.reopen),
  }) as SocialVillage;
}

export function worldFile(setup: Setup, state?: WorldState) {
  return {format:'zmaiovo', version:1, kind:state ? 'state' : 'world', setup:validateSetup(setup), ...(state ? {state} : {})};
}

export function parseWorld(input: unknown) {
  const file = z.strictObject({
    format:z.literal('zmaiovo'), version:z.literal(1), kind:z.enum(['world','state']),
    setup:z.unknown(), state:stateSchema.optional(),
  }).safeParse(input);
  if (!file.success) {
    const issue = file.error.issues[0];
    throw new Error('Invalid world file at ' + (issue.path.join('.') || 'root') + ' — ' + issue.message);
  }
  const {kind,state} = file.data;
  const setup = validateSetup(file.data.setup);
  if ((kind === 'state') !== !!state || (state && (state.social.seed !== setup.seed || state.social.opening > setup.opening.length + 1))) {
    throw new Error('State does not match the world definition.');
  }
  return {setup,state};
}
