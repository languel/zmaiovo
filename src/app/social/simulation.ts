import { canJoin, extraPlans, initiatives, isInitiative, type Initiative } from './agenda';
import { firstJar, type Phase } from './scene';
import { isPerson, rules, sharedFacts, storyText, initialKnowledge, village, needs, CAST, CLAIMS, PEOPLE, PROPOSALS, type Claim, type Mode, type Person, type Proposal } from './cast';

type Stance = 'oppose' | 'consider' | 'favor';
type Beat = 'listen' | 'appeal' | 'relay' | 'offer' | 'commit';
type Turn = { id: string; beat: Beat; weight: number; target?: Person; proposal?: Proposal; mode?: Mode; claim?: Claim; direction?: number; text?: string };
export type Line = { source?: import('../../engine/types').ChatMessage['source']; brain?: string; id: number; from?: Person | 'traveler'; to?: Person; speaker: string; listener?: string; privateToTraveler?: boolean; text: string; kind: 'speech' | 'event' };
export type TravelerMove =
  | { type: 'challenge'; response: 'return' | 'check' }
  | { type: 'send'; request: import('./walks').Request; text: string }
  | { type: 'intervene'; proposal: Proposal }
  | { type: 'ask'; target: Person; text?: string }
  | { type: 'relay'; target: Person; claim: Claim }
  | { type: 'appeal'; target: Person; proposal: Proposal; mode: Mode; text?: string };
type Mind = {
  stance: Record<Proposal, number>;
  committed: Record<Proposal, boolean>;
  trust: Partial<Record<Person, number>>;
  heard: Set<Claim>;
  previous: Beat;
};

const PLANS = ['ration', 'trial', ...extraPlans] as const;
const MODES = ['reason', 'rumor', 'omen', 'hope', 'fable', 'bargain'] as const;
const between = (n: number) => Math.max(-1, Math.min(1, n));
export const stanceLimits = { oppose: -.32, favor: .40 };
export const stanceName = (n: number): Stance => n < stanceLimits.oppose ? 'oppose' : n > stanceLimits.favor ? 'favor' : 'consider';
const beats: Record<Beat, Partial<Record<Beat, number>>> = {
  listen: { appeal: 1.4, relay: 1.15, offer: 1.15, commit: 1, listen: .7 },
  appeal: { listen: 1, appeal: .70, relay: 1.2, offer: 1.12, commit: 1.15 },
  relay: { listen: 1, appeal: 1.15, relay: .60, offer: 1.1, commit: 1 },
  offer: { listen: 1, appeal: 1, relay: 1, offer: .3, commit: 1.4 },
  commit: { listen: 1.18, appeal: 1, relay: 1, offer: .85, commit: .55 },
};

function openingMind(person: Person): Mind {
  return {
    trust: { ...CAST[person].trust },
    stance: { ...CAST[person].opening },
    committed: { ration: false, trial: false, dew: false, revolt: false, recount: false },
    heard: new Set(initialKnowledge[person]),
    previous: 'listen',
  };
}

export const firsthand: Record<Claim, string> = {
  'river-danger': 'Take water from the river without my blessing and see what follows it home.',
  'river-speaks': 'I heard the water spirit. It had terms of its own.',
  'old-rite': 'I rang the bells at the river before she ever came here.',
  'narrow-bed': 'You may ask me for one row of beans, Stoyan. Leave the rest of the garden out of it.',
};

export const voices: Record<Person, Partial<Record<Mode, [string, string]>>> = {
  lamia: {
    omen: ['The hail has missed your roofs for so long you’ve forgotten the sound.', 'There is a reason the river never learned to hold still.'],
    bargain: ['Count the jars, if you must. You still owe me an answer.', 'Bring me what I asked for before you bring the river to my door.'],
    fable: ['When the Halla beat on your shutters, whose scales took the hail?', 'A cauldron never asks what the fire wants. Ask it when your supper burns.'],
  },
  'kuker-marin': {
    fable: ['My father carved a cup for every house. No serpent ever had a cup.', 'My teacher said to ring the bells at the gate, not put a spirit in charge of the well.'],
    omen: ['The bells are meant to keep such things outside.', 'If the water begs to be brought in, ask why it can’t cross the threshold alone.'],
    reason: ['Share the water if you need to. But don’t call it hers to give.', 'A wheel is one thing. A new river through the village is another.'],
  },
  'baba-rada': {
    omen: ['I heard the bucket strike stone twice this morning. Nobody waited for it to fill.', 'There’s a hollow sound under the millstones. I wouldn’t cut the bank there.'],
    fable: ['There was a man who saved every drop and forgot who he was saving it for.', 'The last time the frogs fell silent, we lost the lower gardens.'],
    rumor: ['Someone at the well said the jars were counted after dark. I did not hear it myself.', 'I hear the wheel turning. That’s not the same as hearing the river give its consent.'],
  },
  'samodiva-raina': {
    hope: ['Set our jars under the eaves. Let the rain take a turn filling them.', 'A river can run beside us without belonging to us.'],
    fable: ['A shepherd hung her shawl out overnight. At dawn she wrung a cupful from it.', 'Even in August the grass wears beads of water before sunrise.'],
    rumor: ['The words I heard at the brook were not meant for the whole village.', 'The river said it would come. It did not say what it would bring.'],
  },
  tsveta: {
    reason: ['A jar for indigo is a jar I can’t take to the beans.', 'Wet soil is something I can see. I can’t measure what a promise will cost.'],
    bargain: ['I’ll count jars if everyone knows when her turn comes.', 'One row of beans, not the whole garden. I need that said back to me.'],
    hope: ['I want to finish the blue border and still have beans in August.', 'I can spare the corner where the beans didn’t come up. That is not the same as giving you the garden.'],
  },
  stoyan: {
    reason: ['We could dig a ditch in the time we spend waiting here.', 'The millrace is higher than the beans. All I need is a spade and your leave.'],
    hope: ['We can keep taking turns at the well, but I’d rather not leave our children counting drops.', 'Imagine coming home with mud on your shoes instead of dust.'],
    bargain: ['Give me one jar and I won’t hold up the line.', 'One row of beans, and no one drinks from it. I can work with that.'],
  },
};

// Scenario beats refer to jobs. Character biography, authored opening and
// attributed claims refer to individuals even if the jobs change hands.
function scenarioText(text: string) {
  return storyText(text, {
    stoyan: village.mill.operator, tsveta: village.garden.keeper, lamia: village.well.keeper,
    'baba-rada': initiatives.recount.lead, 'kuker-marin': initiatives.revolt.lead, 'samodiva-raina': initiatives.dew.lead,
  }).replaceAll('one row of beans', () => village.garden.limit);
}

export class SocialVillage {
  readonly seed: number;
  private rng: number;
  private minds = Object.fromEntries(PEOPLE.map((person) => [person, openingMind(person)])) as Record<Person, Mind>;
  private lastEdge = new Map<string, number>();
  private lastSpeaker?: Person;
  private travelerKnows = new Set<Claim>(rules.travelerKnows);
  private count = 0;
  private id = 0;
  private guarantee = false;
  private renew: Partial<Record<Proposal, number>> = {};
  private observations = new Set<Person>();
  get markedBed() { return this.observations.size > 0; }
  get tally() { return this.accomplished.ration; }
  // The witnessed finding survives the temporary list and never renews a pledge.
  private get sharedHandle() { return this.accomplished.recount || this.expired.has('recount'); }
  private get countUnit() { return this.sharedHandle ? 'houses' : 'jars'; }
  private recognizedHandle = false;
  private challenged = false;
  private challengeTurn?: number;
  private invitedAt?: number;
  get danceInvitation() { return this.invitedAt; }
  private trialDue: number | null = null;
  get watering() { return this.trialDue !== null; }
  private log: Line[] = [];
  private accomplished: Record<Proposal, boolean> = { ration: false, trial: false, dew: false, revolt: false, recount: false };

  private topics = new Set<Proposal>(rules.agenda);
  get agenda() { return [...this.topics]; }
  private priority?: Initiative;
  private harvest?: string;
  private opening = 0;
  private asked = false;
  private expired = new Set<Proposal>();
  private reopen = new Set<Proposal>();
  private lastText = new Map<string, number>();
  private focus?: { listener: Person; speaker: Person; plan: Proposal };
  get waitingForTraveler() { return this.asked && !this.guarantee && !this.tally && !this.minds[village.mill.operator].heard.has('narrow-bed'); }
  get phase(): Phase {
    if (this.disputed) return 'The chipped jar';
    if (this.accomplished.revolt) return 'The bells';
    if (this.accomplished.dew) return 'Morning dew';
    if (this.accomplished.trial) return this.tally ? 'Two waters' : 'A trial';
    if (this.tally) return 'The tally';
    if (this.waitingForTraveler) return 'The last drop';
    if (this.reopen.size && !this.guarantee) return 'A new round';
    if (this.opening > firstJar.length || this.minds[village.mill.operator].heard.has('narrow-bed')) return 'Negotiation';
    return this.opening < 3 ? 'The miller’s proposal' : 'At the well';
  }
  objective(person: Person): string {
    const goal = this.currentObjective(person);
    return goal === CAST[person].motive ? storyText(goal) : scenarioText(goal);
  }
  private currentObjective(person: Person) {
    if (this.request?.speaker === person) return 'Find ' + CAST[this.request.listener].name + ' and ask about ' + this.request.topic + '.';
    if (this.disputed && canJoin(person,'recount')) return 'Find who carried the chipped jar twice.';
    if (this.accomplished.dew && person === initiatives.dew.lead) return this.harvest ?? 'Measure the water caught overnight.';
    if (this.accomplished.revolt && person === initiatives.revolt.lead) return 'Keep the square together while someone finds water.';
    if (this.markedBed && !this.guarantee && (person === village.mill.operator || person === village.garden.keeper)) return 'Decide whether the last watering warrants another turn.';
    if (person === village.mill.operator && this.minds[village.mill.operator].heard.has('narrow-bed'))
      return this.accomplished.trial ? 'See whether the beans recover.' : this.guarantee ? 'Keep the promise to water one row of beans.' : 'Offer Tsveta one watering without digging.';
    if (person === village.garden.keeper && this.guarantee)
      return this.accomplished.trial ? 'Compare both rows of beans.' : 'Decide whether to let Stoyan water one row of beans.';
    if (person === initiatives.recount.lead && this.sharedHandle && this.tally) return 'Keep the tally by household. The same jar may serve two neighbours.';
    if (person === initiatives.recount.lead && this.tally && this.renew.ration! - this.count <= 24) return 'Find out who brought the chipped jar back.';
    if (person === initiatives.recount.lead && this.tally) return 'Listen for the same jar coming back twice.';
    if (this.minds[person].committed.ration && !this.tally) return (person === village.well.keeper ? 'Find someone to count the ' : 'Get Lamia’s consent to count the ') + this.countUnit + '.';
    return CAST[person].motive;
  }
  private get disputed() { return this.topics.has('recount') && !this.accomplished.recount; }
  // Let a pending watering finish before asking the traveler about the line.
  get canChallenge() { return this.tally && this.disputed && !this.challenged && this.trialDue === null; }
  get awaitingChallenge() { return this.canChallenge && this.challengeTurn === this.count; }
  // The thread can outlive a watering. Wait for this trial and any contested turn at the well.
  get agreement() {
    return this.tally && this.accomplished.trial && this.trialDue === null && !this.disputed;
  }

  destination(id: Person) {
    if (this.guarantee && (id === village.garden.keeper || id === village.mill.operator)) return 'garden';
    if (this.minds[id].committed.ration) return 'well';
    if (this.minds[id].committed.revolt) return 'square';
    if (this.minds[id].committed.dew) return 'spring';
  }

  // History entries are append-only. Keep the proposed changes private until arrival.
  preview(): SocialVillage {
    const { log, trace, ...state } = this;
    const next = new SocialVillage(this.seed);
    Object.assign(next, structuredClone(state), { log: log.slice(), trace: trace.slice() });
    return next;
  }

  commit(next: SocialVillage) {
    Object.assign(this, next, {lastTopic:this.lastTopic});
  }

  private request?: import('./walks').Request;
  get hasRequest() { return !!this.request; }

  private visit({speaker,listener,topic}: import('./walks').Request) {
    this.count++;
    this.request = undefined;
    const birds = /\b(swallows?|birds?)\b/i.test(topic);
    this.say(speaker,listener,CAST[listener].name + ', what do you make of ' + topic + '?');
    if (birds && listener === initiatives.dew.lead) {
      this.say(listener,speaker,'The swallows left before dawn. Spread linen over the grass tonight. Even without rain we can catch the dew.');
      this.topics.add('dew');
      this.persuade(listener,speaker,'dew','hope',1);
    } else {
      const claim = (Object.keys(CLAIMS) as Claim[]).find(c => this.minds[listener].heard.has(c) &&
        (c === 'narrow-bed' ? /beans?|garden|row|bed/i : c === 'old-rite' ? /bells?|rite/i : /river|water|canal/i).test(topic));
      if (claim) {
        this.say(listener,speaker,CLAIMS[claim].account);
        if (!this.minds[speaker].heard.has(claim)) this.hearClaim(listener,speaker,claim);
      } else this.say(listener,speaker,'What have you heard about ' + topic + '? ' + needs[listener]);
    }
    this.resolve();
  }

  private snapshot() {
    return {
      turn: this.count, agenda: this.agenda, phase: this.phase, plans: this.publicPlans, end: this.log.length,
      people: PEOPLE.map(id => ({
        id, objective: this.objective(id), trust: { ...this.minds[id].trust },
        stance: { ...this.minds[id].stance }, claims: [...this.minds[id].heard],
        witnessed: this.observations.has(id),
      })),
    };
  }
  readonly trace: ReturnType<SocialVillage['snapshot']>[] = [];
  private record() {
    this.trace.push(this.snapshot());
    if (this.trace.length > 240) this.trace.shift();
  }
  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.rng = this.seed || 1;
    for (const line of rules.events) this.event(line);
    this.record();
  }
  // The Scribe reports the record. Advice may suggest a move but cannot enact it.
  private lastTopic?: Proposal;
  answer(question: string) {
    const answer = this.respond(question);
    return answer && scenarioText(answer);
  }
  private respond(question: string) {
    const follow = /\b(then|next|after that|what happens|what now|and if)\b/i.test(question);
    if (/\b(dew|rain|raina|linen)\b/i.test(question)) this.lastTopic = 'dew';
    else if (/\b(bells|marin|revolt|resist|refuse)\b/i.test(question)) this.lastTopic = 'revolt';
    else if (/chipped|recount|whose jar|same jar|second jar/i.test(question)) this.lastTopic = 'recount';
    else if (!follow) this.lastTopic = undefined;
    if (this.lastTopic && isInitiative(this.lastTopic)) {
      if (this.lastTopic === 'dew') return this.harvest ?? (this.accomplished.dew ? 'The cloth is out. We’ll measure what it catches at dawn.' : 'Raina needs a neighbour with linen to help collect dew and rain.');
      if (this.lastTopic === 'revolt') return this.accomplished.revolt ? 'Marin has company in the square. Refusing tribute has yet to fill a single jar.' : 'Marin wants the village to refuse tribute. Ask him what happens when the jars run dry.';
      if (this.accomplished.recount) return initiatives.recount.start;
      if (this.sharedHandle) return this.tally
        ? 'The chipped jar served two houses. At this tally each carrier names the house before taking water.'
        : 'The chipped jar served two houses. The old list has gone home. A new count still needs permission.';
      return this.disputed ? 'I wrote down the jars. I left the names blank. Rada needs a witness to walk the line.' : 'Nobody is checking the count just now.';
    }
    const river = /\b(river|beans|garden|canal|ditch|bed|stoyan|tsveta|thread)\b/i.test(question);
    const well = /\b(well|jar|water|share|tally|count|ration)\b/i.test(question);
    if (/\b(sacrifice|tribute|offering|halla|bless)\b/i.test(question)) {
      this.lastTopic = undefined;
      return 'Lamia says she keeps the Halla away. She has yet to name her price, and nobody has proved her claim about the river.';
    }
    if (river || well) this.lastTopic = river ? 'trial' : 'ration';
    else if (!follow) { this.lastTopic = undefined; return; }
    if (this.lastTopic === 'trial') {
      if (this.markedBed && !this.accomplished.trial && !this.guarantee) return 'Tsveta agreed to one watering. Ask her whether the beans have earned Stoyan another turn.';
      if (this.accomplished.trial) return this.trialDue === null
        ? 'The soil held the water. The question now is whether Tsveta will let Stoyan water the beans a second time. Nobody has tested the water for drinking.'
        : 'Stoyan has watered one row of beans. Give the earth a little time, then look for Tsveta’s red thread.';
      if (this.guarantee) return 'Stoyan promised to leave the channel undug. Both he and Tsveta must give their word before a single jar moves.';
      if (this.hasHeard(village.mill.operator, 'narrow-bed')) return 'Stoyan knows the limit now. Listen for him to promise one row of beans and leave the spade behind.';
      return this.travelerKnows.has('narrow-bed') ? 'Take Tsveta’s condition to Stoyan. He still thinks she means to bar the gate entirely.'
        : 'Ask Tsveta how much ground she can risk. The miller needs her leave before he brings water.';
    }
    if (!this.lastTopic) return this.describe();
    const keepers = this.publicPlans.ration.names.filter(name => name !== CAST[village.well.keeper].name);
    if (this.sharedHandle && this.tally) return 'Each house gets a notch. Neighbours can carry for one another. The trickle has not grown.';
    if (this.sharedHandle && !keepers.length && !this.minds[village.well.keeper].committed.ration)
      return 'The last count is over. Ask Rada or Tsveta to take fresh names and Lamia to allow another round.';
    if (this.disputed)
      return 'Rada heard the chipped jar return. The line has stopped. A notch cannot tell her whether anyone took a second share.';
    if (this.tally) return follow
      ? 'Listen with Baba Rada. If the same jar comes back twice, how will she know whose turn it is?'
      : 'Follow the notches beside the well. The village has agreed to take turns for this round. The trickle itself hasn’t grown.';
    if (follow && this.sharedHandle) return 'Lamia and a keeper must agree again. Each notch will stand for a house.';
    if (follow) return 'If Lamia agrees and someone keeps count, a notch will stand for each jar. That buys one round. Her demand for tribute will still hang over us.';
    if (keepers.length) return keepers.join(' and ') + (keepers.length > 1 ? ' have' : ' has') + ' offered to count the ' + this.countUnit + '. Ask Lamia to let them share what rises before anyone takes a second turn.';
    if (this.minds[village.well.keeper].committed.ration) return 'Lamia will allow a tally. Ask Baba Rada or Tsveta to keep it before the first jar leaves.';
    return 'Keep the well water for the households. Ask Baba Rada to count each jar and Lamia to let the line move.';
  }
  briefing() {
    const recent = this.log.filter(l => !l.privateToTraveler && l.from !== 'traveler').slice(-3);
    return [sharedFacts(),
      this.describe(), ...recent.map(l => l.speaker + ' said “' + l.text + '”')].join(' ');
  }
  private recallCount(line: string) {
    return this.sharedHandle ? line.replace('I’ll count jars if', 'I’ll count houses if') : line;
  }
  roleBrief(id: string) {
    if (!isPerson(id)) return;
    const view = this.viewFor(id);
    const lines = voices[id];
    const opinions = (['ration','trial'] as const).map((plan, i) => {
      const stance = this.minds[id].stance[plan];
      return Math.sign(stance) === Math.sign(CAST[id].opening[plan])
        ? Object.values(lines).map(pair => this.recallCount(pair[i])) : [];
    }).flat();
    const replies = [
      ...(this.minds[id].committed.ration ? [id === village.well.keeper
        ? 'I allowed the count. The debt still stands.'
        : 'I’ve given my word to count the ' + this.countUnit + '.'] : []),
      ...(this.observations.has(id) ? ['I felt the earth hold the water under my fingers. I still wouldn’t drink it.'] : []),
      this.sharedHandle && id === initiatives.recount.lead ? 'Give me a house name with each jar.' : needs[id], ...opinions,
    ];
    return {
      context: [this.characterBrief(id), ...view.scene.slice(-2).map(l => l.speaker + ' said “' + l.text + '”'),
        'Speak from what you know. Do not invent events or agree on anyone else’s behalf.'].join(' '),
      replies: [...replies.map(line => storyText(line)).filter(t => !this.log.slice(-10).some(l => l.text === t)), 'Give me a moment to think that over.'],
    };
  }
  describe() {
    const pledged = this.publicPlans.ration.names;
    const tally = this.disputed ? 'The same chipped jar came back. Rada needs a witness.' : this.tally
      ? (this.sharedHandle ? 'The tally counts households. A jar can serve more than one.' : 'The jars are being counted.') : pledged.length
      ? pledged.join(' and ') + (pledged.length > 1 ? ' have' : ' has') + ' agreed to a tally. The other side has yet to agree.'
      : 'Nobody has secured a turn for every household.';
    const bed = this.reopen.has('trial') ? 'Ask Tsveta to consider watering the beans again.' : this.accomplished.trial ? 'Tsveta has agreed to one watering.' :
      this.guarantee ? 'Stoyan has offered to carry one jar. Tsveta decides whether he waters her beans.' :
      this.minds[village.mill.operator].heard.has('narrow-bed') ? 'Stoyan knows Tsveta’s terms. He still has to make an offer.' :
      this.travelerKnows.has('narrow-bed') ? 'You have Tsveta’s terms. Tell Stoyan she’ll risk a single row of beans.' :
      'Tsveta needs water for the dye bath and the garden. Ask her what she can risk.';
    return scenarioText([tally, bed, ...extraPlans.filter(plan => this.accomplished[plan]).map(plan => plan === 'dew' && this.harvest ? this.harvest : initiatives[plan].start), this.markedBed ? 'The earth held water. No one knows if it is safe to drink.' : ''].join(' ').trim());
  }
  get turn() { return this.count; }
  get lines(): readonly Line[] { return this.log; }
  hasHeard(person: Person, claim: Claim) { return this.minds[person].heard.has(claim); }
  get knownClaims(): Claim[] { return [...this.travelerKnows]; }
  get outcome() {
    if (this.accomplished.ration && this.accomplished.trial) return 'two-waters experiment';
    if (this.accomplished.trial) return 'river trial';
    if (this.accomplished.ration) return 'shared trickle';
    if (this.accomplished.dew || this.accomplished.revolt || this.accomplished.recount) return this.phase;
    return 'impasse';
  }
  // The Scribe needs to distinguish “never” from “not this round” even after the trace rolls over.
  get scribePlans() {
    const plans: import('../scribeRecord').Plans = this.publicPlans;
    for (const id of this.expired) if (!plans[id].enacted) plans[id].expired = true;
    return plans;
  }
  get publicPlans() {
    return Object.fromEntries(PLANS.map((plan) => [plan, {
      enacted: this.accomplished[plan],
      names: PEOPLE.filter((person) => this.minds[person].committed[plan]).map((person) => CAST[person].name),
    }])) as Record<Proposal, { enacted: boolean; names: string[] }>;
  }
  private next() {
    let n = this.rng;
    n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
    this.rng = n >>> 0;
    return this.rng / 4294967296;
  }
  private event(text: string) {
    this.log.push({ id: ++this.id, speaker: 'The Loom', text: scenarioText(text), kind: 'event' });
  }
  private say(from: Person | 'traveler', to: Person | undefined, text: string, privateToTraveler = false, byRole = false) {
    if (from !== 'traveler') this.lastText.set(text, this.count);
    this.log.push({ id: ++this.id, from, to, speaker: from === 'traveler' ? 'You' : CAST[from].name, listener: to && CAST[to].name, privateToTraveler, text: byRole ? scenarioText(text) : from === 'traveler' ? text : storyText(text), kind: 'speech' });
  }
  private key(from: string, to: string, topic: string) { return [from, to, topic].join(':'); }
  private fresh(key: string, gap = 12) { return this.count - (this.lastEdge.get(key) ?? -999) >= gap; }
  private mark(key: string) { this.lastEdge.set(key, this.count); }
  private shift(person: Person, plan: Proposal, amount: number) {
    const mind = this.minds[person];
    mind.stance[plan] = between(mind.stance[plan] + amount);
    if (mind.committed[plan] && mind.stance[plan] < rules.withdrawal && !this.accomplished[plan]) {
      mind.committed[plan] = false;
      this.say(person, undefined, 'I take back my word on that. I haven’t changed my mind about why we need water.');
    }
  }
  private hearClaim(source: Person | 'traveler', target: Person, claim: Claim) {
    const mind = this.minds[target];
    if (mind.heard.has(claim)) return;
    mind.heard.add(claim); // Same provenance does not count as corroboration.
    if (claim === 'river-danger') this.shift(target, 'trial', -.19);
    if (claim === 'river-speaks') this.shift(target, 'trial', target === initiatives.revolt.lead ? -.14 : .11);
    if (claim === 'narrow-bed' && target === village.mill.operator) this.shift(target, 'trial', source === 'traveler' ? .16 : .08);
  }
  private persuade(source: Person | 'traveler', target: Person, proposal: Proposal, mode: Mode, direction: number) {
    // A new round needs a fresh argument. Remembering a previous agreement isn't consent.
    if (direction > 0 && (proposal === 'trial' ? target === village.garden.keeper || target === village.mill.operator :
        target === village.well.keeper || village.tallyKeepers.includes(target))) this.reopen.delete(proposal);
    const voice = CAST[target];
    const trust = source === 'traveler' ? rules.travelerTrust : this.minds[target].trust[source] ?? .76;
    const sensitivity = voice.hears[mode] ?? .88;
    this.shift(target, proposal, direction * (rules.persuasion + this.next() * rules.variation) * trust * sensitivity);
  }
  // An agreement lasts for one round of use. Memory and trust survive its expiry.
  private resolve() {
    const alreadyAgreed = this.agreement;
    for (const plan of PLANS) {
      if (this.renew[plan] !== this.count) continue;
      this.expired.add(plan);
      this.reopen.add(plan);
      delete this.renew[plan];
      this.accomplished[plan] = false;
      if (plan === 'trial') this.guarantee = false;
      for (const person of PEOPLE) {
        const mind = this.minds[person];
        mind.committed[plan] = false;
        mind.stance[plan] = (mind.stance[plan] + CAST[person].opening[plan]) / 2;
      }
      if (isInitiative(plan)) {
        this.topics.delete(plan);
        this.event(initiatives[plan].end);
        continue;
      }
      if (plan === 'ration') {
        this.invitedAt = undefined;
        if (this.disputed) {
          // Without a witness the old question stays unanswered. No one's
          // unfulfilled promise can count as testimony for a different line.
          this.topics.delete('recount');
          if (this.priority === 'recount') this.priority = undefined;
          for (const id of PEOPLE) this.minds[id].committed.recount = false;
          this.event('Rada leaves a notch unfinished. Nobody came to say whose jar it was.');
        }
        this.event('The last jar leaves the well. A new line forms. Who will keep the next tally?');
      } else {
        this.event('The bean row dries. Tsveta leaves the red thread in place. She gave her word for one watering.');
        if (this.markedBed && (this.minds[village.garden.keeper].trust[village.mill.operator] ?? 0) >= .9) {
          this.say(village.garden.keeper, village.mill.operator, 'The knot is still there, Stoyan. Come and feel the earth with me.');
        }
      }
    }
    if (this.renew.ration === this.count + 24) {
      if (this.sharedHandle) {
        if (!this.recognizedHandle) {
          this.recognizedHandle = true;
          const keeper = village.tallyKeepers.find(id => this.minds[id].committed.ration) ?? village.tallyKeepers[0];
          this.say(keeper, undefined, keeper === initiatives.recount.lead
            ? 'I know that chip. Tell me the house, dear. You can keep your place.'
            : 'That jar again. Give me the house name and I’ll tie the next knot.');
        }
      } else {
        this.challenged = false;
        this.challengeTurn = undefined;
        this.event('Baba Rada hears the same chipped rim a second time. The line stops. Whose turn is it?');
        this.shift(initiatives.recount.lead, 'ration', -.24);
        this.topics.add('recount');
        this.reopen.delete('recount');
        this.shift(village.garden.keeper, 'recount', .22);
        this.topics.add('revolt');
        this.reopen.delete('revolt');
        this.shift(initiatives.revolt.lead, 'revolt', .15);
      }
    }
    if (this.renew.trial === this.count + 18) {
      this.say(village.garden.keeper, village.mill.operator, 'The beans on your side of the thread have lifted their heads. The other row is still bent.');
      this.shift(village.garden.keeper, 'trial', .1);
      if (!this.topics.has('dew')) {
        this.topics.add('dew');
        this.reopen.delete('dew');
        this.say(initiatives.dew.lead,village.garden.keeper,'Leave a sheet out for the dew. Let’s see how the other row does with that.');
      }
    }
    if (this.trialDue !== null && this.count >= this.trialDue) {
      this.trialDue = null;
      const repeat = this.markedBed;
      this.observations.add(village.garden.keeper);
      this.observations.add(village.mill.operator);
      const keeper = this.minds[village.garden.keeper];
      keeper.trust[village.mill.operator] = Math.min(1, (keeper.trust[village.mill.operator] ?? .76) + .10);
      this.event(repeat ? 'The soil holds the water again. Stoyan lays his spade down outside the gate.' : 'The soil holds the water. Tsveta ties a red thread to the fence. Nobody can say yet whether the river is safe to drink.');
    }
    const did = (id: Person, plan: Proposal) => this.minds[id].committed[plan];
    for (const plan of extraPlans) {
      const { lead, allies, start } = initiatives[plan];
      if (!this.topics.has(plan) || this.accomplished[plan] || !did(lead, plan) || !allies.some(id => did(id, plan))) continue;
      this.accomplished[plan] = true;
      this.renew[plan] = this.count + 24;
      this.event(start);
      if (plan === 'dew') this.harvest = undefined;
      if (plan === 'revolt') {
        this.shift(village.well.keeper, 'ration', -.35);
        this.shift(village.garden.keeper, 'dew', .25);
        this.shift(village.mill.operator, 'trial', .18);
        this.topics.add('dew');
        this.reopen.delete('dew');
      }
      if (plan === 'recount') {
        this.say(initiatives.recount.lead, undefined, 'Two houses. One handle. Call out the house when you set the jar down.');
        this.shift(initiatives.recount.lead, 'ration', .32);
        this.shift(village.garden.keeper, 'revolt', -.22);
      }
    }
    if (this.renew.dew === this.count + 20) {
      const rain = this.next() < rules.rainChance;
      this.harvest = rain ? 'Rain rattles on the tiles. The jars under the eaves fill enough for Tsveta’s dye bath.' : 'Raina wrings the sheet into a cup. Three fingers of dew. The beans still need water.';
      this.event(this.harvest);
      this.shift(village.garden.keeper, 'trial', rain ? -.26 : .32);
      this.shift(village.garden.keeper, 'dew', rain ? .2 : -.24);
      this.shift(village.mill.operator, 'dew', rain ? .38 : -.14);
    }
    if (this.renew.revolt === this.count + 21) {
      this.say(initiatives.recount.lead,initiatives.revolt.lead,'I can hear the whole square behind you, Marin. Which one of them is bringing water?');
      this.shift(initiatives.revolt.lead, 'dew', .28);
    }
    if (!this.accomplished.ration && did(village.well.keeper, 'ration') && village.tallyKeepers.some(id => did(id, 'ration'))) {
      this.accomplished.ration = true;
      this.invitedAt = undefined;
      this.renew.ration = this.count + 36;
      // A guaranteed place in line reduces the need to risk the garden.
      if (!this.accomplished.trial) this.shift(village.garden.keeper, 'trial', -.20);
      this.event(this.sharedHandle
        ? 'A fresh tally begins. Each notch stands for a house, even when two doors share a jar. Lamia still expects tribute.'
        : 'Two hands put a tally by the well. The trickle has not grown, but the jars now have an order. The demand for a sacrifice remains.');
    }
    if (!this.accomplished.trial && this.guarantee && did(village.mill.operator, 'trial') && did(village.garden.keeper, 'trial')) {
      this.accomplished.trial = true;
      this.renew.trial = this.count + 36;
      this.trialDue = this.count + 4;
      this.event('Stoyan carries river water to one row of beans with Tsveta’s consent. The water is not for drinking and no channel has been dug.');
    }
    if (this.canChallenge) this.challengeTurn ??= this.count;
    if (!alreadyAgreed && this.agreement && this.invitedAt === undefined) {
      this.invitedAt = this.count;
      this.event('The jars have an order and the bean row holds water. The neighbours call one another to the square for a dance.');
    }
    this.record();
  }
  private offers(person: Person): Turn[] {
    const mind = this.minds[person];
    const voice = CAST[person];
    const moves: Turn[] = [{ id: 'listen', beat: 'listen', weight: .75 }];
    if (!this.reopen.has('trial') && person === village.mill.operator && !this.guarantee && mind.heard.has('narrow-bed')) {
      moves.push({ id: 'offer-one-bed', beat: 'offer', target: village.garden.keeper, weight: 9,
        text: this.markedBed ? 'Same row, Tsveta? I’ll leave the spade here again.' : 'One row of beans, no channel, and no one drinks from it. Tsveta, I’ll stop at that.' });
    }
    for (const proposal of this.topics) {
      if (this.accomplished[proposal]) continue;
      const role = isInitiative(proposal) ? canJoin(person, proposal) : proposal === 'ration' ? [village.well.keeper, ...village.tallyKeepers].includes(person) : person === village.mill.operator || (person === village.garden.keeper && this.guarantee);
      if (!this.reopen.has(proposal) && role && mind.stance[proposal] >= rules.threshold && !mind.committed[proposal]) {
        moves.push({ id: 'commit-' + proposal, beat: 'commit', proposal, weight: this.guarantee && proposal === 'trial' ? 7 : 4.1 });
      }
      for (const target of PEOPLE) {
        if (target === person) continue;
        if (!this.fresh(this.key(person, target, proposal))) continue;
        const own = mind.stance[proposal];
        if (Math.abs(own) < .1) continue;
        const direction = Math.sign(own);
        const useful = this.minds[target].committed[proposal] ? (direction > 0 ? .3 : 1.4) : 1;
        for (const mode of MODES) {
          const base = voice.modes[mode];
          if (!base || !this.fresh(this.key(person, '*', proposal + mode), 15)) continue;
          const text = isInitiative(proposal) ? initiatives[proposal][direction > 0 ? 'yes' : 'no'] : voices[person][mode]?.[proposal === 'ration' ? 0 : 1];
          if (!text) continue;
          moves.push({ id: [mode, proposal, target].join('-'), beat: 'appeal', mode, proposal, target, direction,
            weight: .22 * base * (.35 + Math.abs(own)) * (.25 + useful), text });
        }
      }
    }
    for (const claim of mind.heard) {
      for (const target of PEOPLE) {
        if (target === person || this.minds[target].heard.has(claim)) continue;
        // Tsveta normally brings up her terms herself; other villagers don't volunteer them for her.
        if (claim === 'narrow-bed' && (person !== village.garden.keeper || target !== village.mill.operator || mind.stance.trial < rules.disclosure)) continue;
        if (!this.fresh(this.key(person, target, claim))) continue;
        moves.push({ id: 'relay-' + claim + '-' + target, beat: 'relay', target, claim, weight: claim === 'narrow-bed' ? 3 : .52 });
      }
    }
    return moves.filter(move => {
      if (move.beat === 'appeal' || move.beat === 'relay') {
        const line = this.wording(person, move);
        return this.count - (this.lastText.get(line) ?? -1000) >= 48;
      }
      return true;
    }).map((move) => ({ ...move, weight: move.weight * (beats[mind.previous][move.beat] ?? 1) }));
  }
  private pick<T>(weighted: { item: T; weight: number }[]): T {
    let n = this.next() * weighted.reduce((sum, entry) => sum + entry.weight, 0);
    for (const entry of weighted) if ((n -= entry.weight) < 0) return entry.item;
    return weighted[weighted.length - 1]!.item;
  }
  // A bounded role view and candidate IDs for a future model. No access to another person's private stance.
  viewFor(person: Person) {
    const mind = this.minds[person];
    const { name, motive, history, voice } = CAST[person];
    return {
      name, motive: storyText(motive), history: storyText(history), voice: storyText(voice), turn: this.count,
      trust: { ...mind.trust },
      witnessed: this.observations.has(person) ? ['The soil held water.'] : [],
      stance: { dew: stanceName(mind.stance.dew), revolt: stanceName(mind.stance.revolt), recount: stanceName(mind.stance.recount), ration: stanceName(mind.stance.ration), trial: stanceName(mind.stance.trial) },
      objective: this.objective(person),
      remembered: [...mind.heard].map(claim => storyText(CLAIMS[claim].account))
        .concat(this.sharedHandle ? ['The chipped jar served two households. Each new count needs fresh names.'] : []),
      scene: this.log.filter((line) => line.kind === 'event' || line.speaker === name || line.listener === name || (!line.listener && !line.privateToTraveler)).slice(-8),
      candidates: this.offers(person).map(({ id, beat, weight, target, proposal, mode, claim }) => ({ id, beat, weight, target, proposal, mode, claim })),
    };
  }
  characterBrief(id: Person) {
    const view = this.viewFor(id);
    return [view.history, view.voice, 'Motive: ' + view.motive, 'Your objective: ' + view.objective,
      this.agenda.map(plan => PROPOSALS[plan] + ' — ' + view.stance[plan]).join('. '),
      'People you trust (0 to 1) ' + Object.entries(view.trust).map(([k,v]) => CAST[k as Person].name + ' ' + v).join(', '),
      ...view.remembered, ...view.witnessed].join('\n');
  }
  private hasPendingTrialBeat(person: Person) {
    if (this.reopen.has('trial') || this.accomplished.trial || (person !== village.mill.operator && person !== village.garden.keeper)) return false;
    if (person === village.mill.operator && !this.guarantee && this.minds[village.mill.operator].heard.has('narrow-bed')) return true;
    return this.guarantee && !this.minds[person].committed.trial && this.minds[person].stance.trial >= rules.threshold;
  }
  step(choose?: (person: Person, options: string[]) => Promise<number>) {
    if (this.request) return this.visit(this.request);
    const negotiating = this.minds[village.mill.operator].heard.has('narrow-bed') || this.tally || this.guarantee;
    if (negotiating) this.opening = firstJar.length + 1;
    if (this.opening < firstJar.length) {
      const [person, target, plan, mode, direction, text] = firstJar[this.opening++];
      this.topics.add(plan);
      this.apply(person, { id: 'opening', beat: 'appeal', weight: 1, target, proposal: plan, mode, direction, text });
      return;
    }
    if (this.opening === firstJar.length) {
      this.opening++;
      this.count++;
      this.asked = true;
      this.event('The last drop falls. The handle cracks. For a moment nobody moves.');
      this.say(village.garden.keeper, undefined, 'Traveler, hold the jar. Everyone has a different answer. Whose idea should we try first?');
      this.resolve();
      return;
    }
    this.asked = false;
    // Stay with the bed until the result, before opening a second negotiation.
    if (this.trialDue !== null && !this.markedBed) {
      this.count++;
      const remaining = this.trialDue - this.count;
      if (remaining === 3) this.say(village.garden.keeper, village.mill.operator, 'Here. Between the two sticks. Slowly, or it will run off.');
      if (remaining === 2) this.say(village.mill.operator, village.garden.keeper, 'It’s gone already. Is the ground so thirsty?');
      if (remaining === 1) this.say(village.garden.keeper, village.mill.operator, 'Give me your hand. Feel down here, under the crust.');
      this.resolve();
      return;
    }
    if (this.priority) {
      const plan = this.priority;
      const {lead, allies} = initiatives[plan];
      for (const id of [lead, ...allies]) {
        const pledge = this.offers(id).find(move => move.id === 'commit-' + plan);
        if (pledge && !this.accomplished[plan]) { this.apply(id, pledge); return; }
      }
      this.priority = undefined;
    }
    const pending = PEOPLE.filter(id => this.hasPendingTrialBeat(id));
    const readyToCount = !this.reopen.has('ration') && !this.tally && this.minds[village.well.keeper].stance.ration >= rules.threshold &&
      village.tallyKeepers.some(id => this.minds[id].stance.ration >= rules.threshold);
    const choices = PEOPLE.flatMap(person => this.offers(person).flatMap(move => {
      if (move.beat === 'listen') return [];
      if (readyToCount && move.id === 'commit-ration' && village.tallyKeepers.includes(person) &&
          village.tallyKeepers.find(id => this.minds[id].stance.ration >= rules.threshold) !== person) return [];
      if (pending.length && !this.guarantee && move.beat !== 'offer') return [];
      if (pending.length && !(pending.includes(person) && (move.beat === 'offer' || (move.beat === 'commit' && move.proposal === 'trial')))) return [];
      if (!pending.length && readyToCount && (move.beat !== 'commit' || move.proposal !== 'ration')) return [];
      const reply = this.focus?.listener === person && this.focus.plan === move.proposal;
      const weight = move.weight * (person === this.lastSpeaker ? .15 : 1)
        * (reply ? move.target === this.focus?.speaker ? 25 : 4 : 1);
      return [{ item: { person, move }, weight }];
    }));
    if (!choices.length) {
      this.count++;
      this.resolve();
      return;
    }
    const { person, move } = this.pick(choices);
    if (choose) {
      const turn = this.turn;
      const alternatives = choices.filter(c => c.item.person === person && c.item.move !== move)
        .sort((a,b) => b.weight - a.weight).map(c => c.item.move);
      const options = [move, ...alternatives.slice(0, 4)];
      if (options.length > 1) {
        return choose(person, options.map(m => [m.beat, m.proposal, m.target, m.claim, m.mode, m.direction === -1 ? 'against' : '', m.text].filter(Boolean).join(' ')))
          .catch(() => -1).then(i => {
            if (this.turn === turn) this.apply(person, options[i] ?? move);
          });
      }
    }
    this.apply(person, move);
  }
  // Contract for a brain adapter. A stale or invented move cannot mutate the sim.
  takeCandidate(person: Person, turn: number, id: string): boolean {
    if (this.count !== turn) return false;
    const move = this.offers(person).find((candidate) => candidate.id === id);
    if (!move) return false;
    this.apply(person, move);
    return true;
  }
  private wording(person: Person, move: Turn) {
    if (move.claim) return CLAIMS[move.claim].source === person ? firsthand[move.claim] : CLAIMS[move.claim].account;
    if (move.proposal && isInitiative(move.proposal)) return move.text!;
    if (move.id === 'opening' || !move.proposal || Math.sign(CAST[person].opening[move.proposal]) === move.direction) return this.recallCount(move.text!);
    return move.proposal === 'trial'
      ? (move.direction! > 0 ? 'Let him carry one jar. I want to see what grows.' : 'Leave the river where it is. I won’t risk the garden today.')
      : (move.direction! > 0 ? 'I could live with a turn at the well.' : 'Who will stop the same hand reaching twice?');
  }
  private apply(person: Person, move: Turn) {
    this.count++;
    this.lastSpeaker = person;
    this.focus = undefined;
    const mind = this.minds[person];
    mind.previous = move.beat;
    const { proposal, target, claim, mode, direction, text } = move;
    if (move.beat === 'appeal' && target && proposal && mode && direction && text) {
      this.mark(this.key(person, target, proposal));
      this.mark(this.key(person, '*', proposal + mode));
      this.focus = { listener: target, speaker: person, plan: proposal };
      this.say(person, target, this.wording(person, move));
      this.persuade(person, target, proposal, mode, direction);
    } else if (move.beat === 'relay' && target && claim) {
      this.mark(this.key(person, target, claim));
      this.say(person, target, this.wording(person, move));
      this.travelerKnows.add(claim);
      this.hearClaim(person, target, claim);
    } else if (move.beat === 'offer') {
      this.guarantee = true;
      this.shift(village.garden.keeper, 'trial', rules.offerStrength * (this.minds[village.garden.keeper].trust[village.mill.operator] ?? .76));
      this.say(person, village.garden.keeper, text!);
    } else if (move.beat === 'commit' && proposal) {
      mind.committed[proposal] = true;
      if (isInitiative(proposal)) {
        const initiative = initiatives[proposal];
        this.say(person, undefined, initiative.lead === person ? initiative.pledge : initiative.join);
        this.resolve();
        return;
      }
      const sentence = proposal === 'ration'
        ? (person === village.well.keeper ? 'I will let you count what rises. Don’t mistake a tally for the sacrifice.' : person === initiatives.recount.lead ? 'I’ll count by ear. Set each jar down on the stone.' : 'I’ll knot a thread for each household that draws water.')
        : (person === village.mill.operator ? 'I’ll leave my spade here and bring the jar myself.' : 'I’ll let Stoyan water one row of beans. The rest stays mine to tend.');
      const renewed = proposal === 'trial'
        ? (person === village.mill.operator ? 'I can make another trip on the same terms.' : 'You remembered to ask. The same row, then.')
        : this.sharedHandle && person !== village.well.keeper
        ? (person === initiatives.recount.lead ? 'Call me the house. I’ll take a fresh count.' : 'I’ll tie a knot for each house, whoever carries the jar.')
        : (person === village.well.keeper ? 'One more round. Leave the stick where I can see it.' : person === initiatives.recount.lead ? 'I’ll listen for the first jar again.' : 'I’ve cut a fresh length of thread for the count.');
      this.say(person, undefined, this.expired.has(proposal) ? renewed : sentence, false, true);
    }
    // Listen is a real self-transition. Not every turn needs another line in the Loom.
    this.resolve();
  }
  talk(move: TravelerMove): boolean {
    if (move.type === 'challenge') {
      if (!this.canChallenge) return false;
      this.count++;
      this.challenged = true;
      if (move.response === 'return') {
        this.say('traveler', initiatives.recount.lead, 'Send it back. Nobody gets a second turn.');
        this.say(initiatives.recount.lead, undefined, 'I know the sound of that chip. I don’t know whose door it went to.');
        // Rada questions the order. Her objection is not a public pledge.
        this.persuade('traveler', initiatives.recount.lead, 'recount', 'reason', 1);
      } else {
        this.say('traveler', village.garden.keeper, 'Will you walk the line and ask who sent the jar?');
        this.say(village.garden.keeper, undefined, 'I know most of the hands here. Let me speak to Rada.');
        this.persuade('traveler', village.garden.keeper, 'recount', 'hope', 1);
        this.priority = 'recount';
      }
      this.resolve();
      return true;
    }
    if (move.type === 'send') {
      this.count++;
      this.request = move.request;
      const {speaker,listener,topic} = move.request;
      this.say('traveler', speaker, move.text);
      this.say(speaker, undefined, 'I’ll find ' + CAST[listener].name + ' and ask about ' + topic + '.', true);
      this.resolve();
      return true;
    }
    if (move.type === 'intervene') {
      if (!this.waitingForTraveler || !this.topics.has(move.proposal)) return false;
      this.asked = false;
      this.count++;
      if (isInitiative(move.proposal)) {
        const { lead, allies, ask } = initiatives[move.proposal];
        this.priority = move.proposal;
        this.say('traveler', lead, storyText(ask));
        this.persuade('traveler', allies[0], move.proposal, 'hope', 1);
      } else if (move.proposal === 'trial') {
        this.say('traveler', village.garden.keeper, 'Tell him where to stop. I’ll see that he hears you.');
        this.say(village.garden.keeper, village.mill.operator, firsthand['narrow-bed']);
        this.travelerKnows.add('narrow-bed');
        this.hearClaim(village.garden.keeper, village.mill.operator, 'narrow-bed');
      } else {
        this.say('traveler', village.well.keeper, 'Let ' + (village.tallyKeepers[0] === 'baba-rada' ? storyText('Rada') : CAST[village.tallyKeepers[0]].name) + ' keep the count. Nobody takes a second jar before every house has had one.');
        this.persuade('traveler', village.well.keeper, 'ration', 'bargain', 1);
        this.persuade('traveler', village.tallyKeepers[0], 'ration', 'reason', 1);
        this.focus = { speaker: village.tallyKeepers[0], listener: village.well.keeper, plan: 'ration' };
      }
      this.resolve();
      return true;
    }
    const { target } = move;
    if (move.type === 'relay') {
      if (!this.travelerKnows.has(move.claim) || this.minds[target].heard.has(move.claim)) return false;
      this.count++;
      this.say('traveler', target, storyText(CLAIMS[move.claim].account));
      this.hearClaim('traveler', target, move.claim);
      this.say(target, undefined, move.claim === 'narrow-bed' && target === village.mill.operator
        ? 'One row of beans? That is a different conversation. Let me think what I can promise.'
        : 'I hear you. That doesn’t make it settled.', true);
    } else if (move.type === 'ask') {
      const key = this.key('traveler', target, 'ask');
      if (!this.fresh(key, 5)) return false;
      this.count++;
      this.mark(key);
      if (target === initiatives.dew.lead || target === initiatives.revolt.lead) {
        const plan = target === initiatives.dew.lead ? 'dew' : 'revolt';
        this.topics.add(plan);
        this.reopen.delete(plan);
      }
      this.say('traveler', target, move.text || 'What would you need before you gave your word?');
      const known = (Object.keys(CLAIMS) as Claim[]).find(claim => CLAIMS[claim].source === target && !this.travelerKnows.has(claim));
      if (known) this.travelerKnows.add(known);
      const stateReply = target === initiatives.dew.lead && this.accomplished.dew ? this.harvest ? 'Come measure what we gathered before anyone spends a drop.' : 'Help me keep the cloth stretched till dawn.'
        : target === initiatives.revolt.lead && this.accomplished.revolt ? 'They heard the bells. Now they’re asking me for water.'
        : target === village.garden.keeper && this.markedBed && !this.guarantee ? 'He stopped at the thread. I’ll hear him out if he asks again.'
        : target === village.mill.operator && this.markedBed && !this.guarantee ? 'The thread marks where I stopped. I’ll ask her before I cross that gate again.'
        : target === village.garden.keeper && this.guarantee
        ? this.markedBed ? 'I want to see how the other row fares before I give him another turn.' : 'Let me watch the soil before we speak of a second jar.'
        : target === village.mill.operator && this.guarantee ? 'Let Tsveta judge the roots. No channel until she’s ready.'
        : target === initiatives.recount.lead && this.disputed ? 'I know the sound of that chip. I don’t know whose door it went to. Will someone walk the line?'
        : target === initiatives.recount.lead && this.sharedHandle ? this.tally ? 'I count the houses now. Two neighbours can share a handle.' : 'I remember both houses. Ask me for a new count when Lamia agrees.'
        : target === initiatives.recount.lead && this.tally ? 'Quiet, so I can hear the rims. Every jar has its own note.' : undefined;
      this.say(target, undefined, stateReply ?? (needs[target] + (known && target !== village.garden.keeper ? ' ' + firsthand[known] : '')), true);
    } else {
      if (!this.topics.has(move.proposal) || this.accomplished[move.proposal]) return false;
      const key = this.key('traveler', target, move.proposal);
      if (!this.fresh(key, 10)) return false;
      this.count++;
      this.mark(key);
      const plan = PROPOSALS[move.proposal].toLowerCase();
      const argumentsByMode: Record<Mode, string> = {
        reason: 'Can we ' + plan + ' on terms we can check?',
        hope: 'If we ' + plan + ', there might be something left to pass on.',
        fable: 'One coal can light another hearth. Could we ' + plan + '?',
        omen: 'The signs won’t wait for us. Could we ' + plan + '?',
        rumor: 'I’ve heard talk about whether to ' + plan + '. Would you listen?',
        bargain: 'What would it take for you to agree to ' + plan + '?',
      };
      this.say('traveler', target, move.text?.trim().slice(0, 280) || argumentsByMode[move.mode]);
      this.persuade('traveler', target, move.proposal, move.mode, 1);
      this.say(target, undefined, stanceName(this.minds[target].stance[move.proposal]) === 'oppose' ? 'I heard you. My answer isn’t yes.'
        : 'There’s something in that. You don’t have my word yet.', true);
    }
    if (move.type === 'appeal' || this.minds[village.mill.operator].heard.has('narrow-bed')) this.asked = false;
    this.resolve();
    return true;
  }
}
