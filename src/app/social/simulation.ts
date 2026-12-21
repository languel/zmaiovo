import { village, needs, CAST, CLAIMS, PEOPLE, PROPOSALS, type Claim, type Mode, type Person, type Proposal } from './cast';

type Stance = 'oppose' | 'consider' | 'favor';
type Beat = 'listen' | 'appeal' | 'relay' | 'offer' | 'commit';
type Turn = { id: string; beat: Beat; weight: number; target?: Person; proposal?: Proposal; mode?: Mode; claim?: Claim; direction?: number; text?: string };
export type Line = { id: number; from?: Person | 'traveler'; to?: Person; speaker: string; listener?: string; privateToTraveler?: boolean; text: string; kind: 'speech' | 'event' };
export type TravelerMove =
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

const PLANS = ['ration', 'trial'] as const;
const MODES = ['reason', 'rumor', 'omen', 'hope', 'fable', 'bargain'] as const;
const threshold = .53;
const between = (n: number) => Math.max(-1, Math.min(1, n));
const stanceName = (n: number): Stance => n < -.32 ? 'oppose' : n > .40 ? 'favor' : 'consider';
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
    committed: { ration: false, trial: false },
    heard: new Set((Object.keys(CLAIMS) as Claim[]).filter((claim) => CLAIMS[claim].source === person)),
    previous: 'listen',
  };
}

const firsthand: Record<Claim, string> = {
  'river-danger': 'Take water from the river without my blessing and see what follows it home.',
  'river-speaks': 'I heard the water spirit. It had terms of its own.',
  'three-pulls': 'An eagle above, a crab behind, a pike in the water. Where did the cart go?',
  'narrow-bed': 'You may ask me for one bed, Stoyan. Leave the rest of the garden out of it.',
};

const voices: Record<Person, Partial<Record<Mode, [string, string]>>> = {
  lamia: {
    omen: ['The hail has missed your roofs for so long you’ve forgotten the sound.', 'There is a reason the river never learned to hold still.'],
    bargain: ['Count the jars, if you must. You still owe me an answer.', 'Bring me what I asked for before you bring the river to my door.'],
    fable: ['The crab did not invent the weight of the cart.', 'A cauldron never asks what the fire wants. Ask it when your supper burns.'],
  },
  'kuker-marin': {
    fable: ['The eagle, crab and pike all pulled. By dusk the cart was still there.', 'My teacher said to ring the bells at the gate, not put a spirit in charge of the well.'],
    omen: ['The bells are meant to keep such things outside.', 'If the water begs to be brought in, ask why it can’t cross the threshold alone.'],
    reason: ['Share the water if you need to. But don’t call it hers to give.', 'A wheel is one thing. A new river through the village is another.'],
  },
  'baba-rada': {
    omen: ['I heard the bucket strike stone twice this morning. Nobody waited for it to fill.', 'The swallows turned back over the brook. I don’t know what they saw.'],
    fable: ['There was a man who saved every drop and forgot who he was saving it for.', 'Of the three at the cart, which stopped long enough to hear the others?'],
    rumor: ['Someone at the well said the jars were counted after dark. I did not hear it myself.', 'I hear the wheel turning. That’s not the same as hearing the river give its consent.'],
  },
  'samodiva-raina': {
    hope: ['Even a trickle can reach another house if the first one leaves some.', 'A river can run beside us without belonging to us.'],
    fable: ['When they pulled the cart apart, the pike still wanted to go home.', 'The tale ends at the cart. It never asks where they were taking it.'],
    rumor: ['The words I heard at the brook were not meant for the whole village.', 'The river said it would come. It did not say what it would bring.'],
  },
  tsveta: {
    reason: ['A jar for indigo is a jar I can’t take to the beans.', 'Wet soil is something I can see. I can’t measure what a promise will cost.'],
    bargain: ['I’ll count jars if everyone knows when her turn comes.', 'One bed, not the whole garden. I need that said back to me.'],
    hope: ['I want to finish the blue border and still have beans in August.', 'I can spare the corner where the beans didn’t come up. That is not the same as giving you the garden.'],
  },
  stoyan: {
    reason: ['We can count what the well gives before we argue about who owns it.', 'The wheel tells me what the current can move. It tells me nothing about what we can drink.'],
    hope: ['We can keep taking turns at the well, but I’d rather not leave our children counting drops.', 'Imagine coming home with mud on your shoes instead of dust.'],
    bargain: ['Give me one jar and I won’t hold up the line.', 'One bed, and no one drinks from it. I can work with that.'],
  },
};

export class SocialVillage {
  readonly seed: number;
  private rng: number;
  private minds = Object.fromEntries(PEOPLE.map((person) => [person, openingMind(person)])) as Record<Person, Mind>;
  private lastEdge = new Map<string, number>();
  private lastSpeaker?: Person;
  private travelerKnows = new Set<Claim>();
  private count = 0;
  private id = 0;
  private guarantee = false;
  private renew: Partial<Record<Proposal, number>> = {};
  private observations = new Set<Person>();
  get markedBed() { return this.observations.size > 0; }
  get tally() { return this.accomplished.ration; }
  private trialDue: number | null = null;
  private log: Line[] = [];
  private accomplished: Record<Proposal, boolean> = { ration: false, trial: false };

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.rng = this.seed || 1;
    this.event('The well gives a trickle. Lamia asks for a sacrifice, but will not say what counts.');
    this.event('Some want to share the trickle. Stoyan wants to try the river. Neither has the backing to act.');
  }
  describe() {
    const tally = this.tally ? 'The jars are being counted.' : 'Nobody has secured a turn for every household.';
    const bed = this.accomplished.trial ? 'Tsveta has agreed to one watering.' :
      this.guarantee ? 'Stoyan has offered to carry one jar. The bed is Tsveta’s to lend.' :
      this.minds.stoyan.heard.has('narrow-bed') ? 'Stoyan knows Tsveta’s terms. He still has to make an offer.' :
      this.travelerKnows.has('narrow-bed') ? 'You have Tsveta’s terms. Tell Stoyan she’ll risk a single bed.' :
      'Tsveta needs water for the dye bath and the garden. Ask her what she can risk.';
    return [tally, bed, this.markedBed ? 'The earth held water. No one knows if it is safe to drink.' : ''].join(' ').trim();
  }
  get turn() { return this.count; }
  get lines(): readonly Line[] { return this.log; }
  hasHeard(person: Person, claim: Claim) { return this.minds[person].heard.has(claim); }
  get knownClaims(): Claim[] { return [...this.travelerKnows]; }
  get outcome() {
    if (this.accomplished.ration && this.accomplished.trial) return 'two-waters experiment';
    if (this.accomplished.trial) return 'river trial';
    if (this.accomplished.ration) return 'shared trickle';
    return 'impasse';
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
    this.log.push({ id: ++this.id, speaker: 'The Loom', text, kind: 'event' });
  }
  private say(from: Person | 'traveler', to: Person | undefined, text: string, privateToTraveler = false) {
    this.log.push({ id: ++this.id, from, to, speaker: from === 'traveler' ? 'You' : CAST[from].name, listener: to && CAST[to].name, privateToTraveler, text, kind: 'speech' });
  }
  private key(from: string, to: string, topic: string) { return [from, to, topic].join(':'); }
  private fresh(key: string, gap = 12) { return this.count - (this.lastEdge.get(key) ?? -999) >= gap; }
  private mark(key: string) { this.lastEdge.set(key, this.count); }
  private shift(person: Person, plan: Proposal, amount: number) {
    const mind = this.minds[person];
    mind.stance[plan] = between(mind.stance[plan] + amount);
    if (mind.committed[plan] && mind.stance[plan] < .08 && !this.accomplished[plan]) {
      mind.committed[plan] = false;
      this.say(person, undefined, 'I take back my word on that. I haven’t changed my mind about why we need water.');
    }
  }
  private hearClaim(source: Person | 'traveler', target: Person, claim: Claim) {
    const mind = this.minds[target];
    if (mind.heard.has(claim)) return;
    mind.heard.add(claim); // Same provenance does not count as corroboration.
    if (claim === 'river-danger') this.shift(target, 'trial', -.19);
    if (claim === 'river-speaks') this.shift(target, 'trial', target === 'kuker-marin' ? -.14 : .11);
    if (claim === 'narrow-bed' && target === 'stoyan') this.shift(target, 'trial', source === 'traveler' ? .16 : .08);
  }
  private persuade(source: Person | 'traveler', target: Person, proposal: Proposal, mode: Mode, direction: number) {
    const voice = CAST[target];
    const trust = source === 'traveler' ? .75 : this.minds[target].trust[source] ?? .76;
    const sensitivity = voice.hears[mode] ?? .88;
    this.shift(target, proposal, direction * (.16 + this.next() * .10) * trust * sensitivity);
  }
  // An agreement lasts for one round of use. Memory and trust survive its expiry.
  private resolve() {
    for (const plan of PLANS) {
      if (this.renew[plan] !== this.count) continue;
      delete this.renew[plan];
      this.accomplished[plan] = false;
      if (plan === 'trial') this.guarantee = false;
      for (const person of PEOPLE) {
        const mind = this.minds[person];
        mind.committed[plan] = false;
        mind.stance[plan] = (mind.stance[plan] + CAST[person].opening[plan]) / 2;
      }
      this.event(plan === 'ration'
        ? 'The last jar leaves the well. A new line forms. Who will keep the next tally?'
        : 'The bed dries. Tsveta leaves the red thread in place. She gave her word for one watering.');
    }
    if (this.renew.ration === this.count + 24) {
      this.event('Baba Rada hears the same chipped rim a second time. Someone has brought a neighbour’s jar.');
      this.shift('baba-rada', 'ration', -.24);
    }
    if (this.renew.trial === this.count + 18) {
      this.say('tsveta', 'stoyan', 'The beans on your side of the thread have lifted their heads. The other row is still bent.');
      this.shift('tsveta', 'trial', .1);
    }
    if (this.trialDue !== null && this.count >= this.trialDue) {
      this.trialDue = null;
      this.observations.add(village.garden.keeper);
      this.observations.add(village.mill.operator);
      const keeper = this.minds[village.garden.keeper];
      keeper.trust.stoyan = Math.min(1, (keeper.trust.stoyan ?? .76) + .10);
      this.event('The soil darkens and holds the water. Tsveta marks the bed with a red thread. Nobody can say from that whether the water is fit to drink.');
    }
    const did = (id: Person, plan: Proposal) => this.minds[id].committed[plan];
    if (!this.accomplished.ration && did(village.well.keeper, 'ration') && village.tallyKeepers.some(id => did(id, 'ration'))) {
      this.accomplished.ration = true;
      this.renew.ration = this.count + 36;
      // A guaranteed place in line reduces the need to risk the garden.
      if (!this.accomplished.trial) this.shift('tsveta', 'trial', -.20);
      this.event('Two hands put a tally by the well. The trickle has not grown, but the jars now have an order. The demand for a sacrifice remains.');
    }
    if (!this.accomplished.trial && this.guarantee && did(village.mill.operator, 'trial') && did(village.garden.keeper, 'trial')) {
      this.accomplished.trial = true;
      this.renew.trial = this.count + 36;
      this.trialDue = this.count + 4;
      this.event('Stoyan carries river water to one marked bed with Tsveta’s consent. The water is not for drinking and no channel has been dug.');
    }
  }
  private offers(person: Person): Turn[] {
    const mind = this.minds[person];
    const voice = CAST[person];
    const moves: Turn[] = [{ id: 'listen', beat: 'listen', weight: .75 }];
    if (person === 'stoyan' && !this.guarantee && mind.heard.has('narrow-bed')) {
      moves.push({ id: 'offer-one-bed', beat: 'offer', target: 'tsveta', weight: 9,
        text: 'One marked bed, no channel, and no one drinks from it. Tsveta, I’ll stop at that.' });
    }
    for (const proposal of PLANS) {
      if (this.accomplished[proposal]) continue;
      const role = proposal === 'ration' ? ['lamia', 'baba-rada', 'tsveta'].includes(person) : person === 'stoyan' || (person === 'tsveta' && this.guarantee);
      if (role && mind.stance[proposal] >= threshold && !mind.committed[proposal]) {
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
          const text = voices[person][mode]?.[proposal === 'ration' ? 0 : 1];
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
        if (claim === 'narrow-bed' && (person !== 'tsveta' || target !== 'stoyan' || mind.stance.trial < .28)) continue;
        if (!this.fresh(this.key(person, target, claim))) continue;
        moves.push({ id: 'relay-' + claim + '-' + target, beat: 'relay', target, claim, weight: claim === 'narrow-bed' ? 3 : .52 });
      }
    }
    return moves.map((move) => ({ ...move, weight: move.weight * (beats[mind.previous][move.beat] ?? 1) }));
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
      name, motive, history, voice, turn: this.count,
      trust: { ...mind.trust },
      witnessed: this.observations.has(person) ? ['The soil held water.'] : [],
      stance: { ration: stanceName(mind.stance.ration), trial: stanceName(mind.stance.trial) },
      remembered: [...mind.heard].map((claim) => CLAIMS[claim].account),
      scene: this.log.filter((line) => line.kind === 'event' || line.speaker === name || line.listener === name || (!line.listener && !line.privateToTraveler)).slice(-8),
      candidates: this.offers(person).map(({ id, beat, weight, target, proposal, mode, claim }) => ({ id, beat, weight, target, proposal, mode, claim })),
    };
  }
  private hasPendingTrialBeat(person: Person) {
    if (this.accomplished.trial || (person !== 'stoyan' && person !== 'tsveta')) return false;
    if (person === 'stoyan' && !this.guarantee && this.minds.stoyan.heard.has('narrow-bed')) return true;
    return this.guarantee && !this.minds[person].committed.trial && this.minds[person].stance.trial >= threshold;
  }
  step() {
    const person = this.pick(PEOPLE.map((person) => ({
      item: person, weight: (person === this.lastSpeaker ? .30 : 1) * (this.hasPendingTrialBeat(person) ? 3.5 : 1),
    })));
    const move = this.pick(this.offers(person).map((move) => ({ item: move, weight: move.weight })));
    this.apply(person, move);
  }
  // Contract for a later brain adapter. A stale or invented move cannot mutate the sim.
  takeCandidate(person: Person, turn: number, id: string): boolean {
    if (this.count !== turn) return false;
    const move = this.offers(person).find((candidate) => candidate.id === id);
    if (!move) return false;
    this.apply(person, move);
    return true;
  }
  private apply(person: Person, move: Turn) {
    this.count++;
    this.lastSpeaker = person;
    const mind = this.minds[person];
    mind.previous = move.beat;
    const { proposal, target, claim, mode, direction, text } = move;
    if (move.beat === 'appeal' && target && proposal && mode && direction && text) {
      this.mark(this.key(person, target, proposal));
      this.mark(this.key(person, '*', proposal + mode));
      // The authored fragments already express the opening position. When a
      // person changes sides, speak the reversal instead of appending a contradiction.
      const reversed = Math.sign(CAST[person].opening[proposal]) !== direction;
      const reversal = proposal === 'trial'
        ? (direction > 0 ? 'Let him carry one jar. I want to see what grows.' : 'Leave the river where it is. I won’t risk the garden today.')
        : (direction > 0 ? 'Give me the stick. I’ll cut a notch for every jar.' : 'A tally is easy to cut. Who will stop the same hand reaching twice?');
      this.say(person, target, reversed ? reversal : text);
      this.persuade(person, target, proposal, mode, direction);
    } else if (move.beat === 'relay' && target && claim) {
      this.mark(this.key(person, target, claim));
      this.say(person, target, CLAIMS[claim].source === person ? firsthand[claim] : CLAIMS[claim].account);
      this.travelerKnows.add(claim);
      this.hearClaim(person, target, claim);
    } else if (move.beat === 'offer') {
      this.guarantee = true;
      this.shift('tsveta', 'trial', .92 * (this.minds.tsveta.trust.stoyan ?? .76));
      this.say(person, 'tsveta', text!);
    } else if (move.beat === 'commit' && proposal) {
      mind.committed[proposal] = true;
      const sentence = proposal === 'ration'
        ? (person === 'lamia' ? 'I will let you count what rises. Don’t mistake a tally for the sacrifice.' : 'I’ll put my name to keeping the tally.')
        : (person === 'stoyan' ? 'I’ll bring the water myself. One bed and no more.' : 'I’ll lend the marked bed. The rest stays mine to tend.');
      this.say(person, undefined, sentence);
    }
    // Listen is a real self-transition. Not every turn needs another line in the Loom.
    this.resolve();
  }
  talk(move: TravelerMove): boolean {
    const { target } = move;
    if (move.type === 'relay') {
      if (!this.travelerKnows.has(move.claim) || this.minds[target].heard.has(move.claim)) return false;
      this.count++;
      this.say('traveler', target, CLAIMS[move.claim].account);
      this.hearClaim('traveler', target, move.claim);
      this.say(target, undefined, move.claim === 'narrow-bed' && target === 'stoyan'
        ? 'One bed? That is a different conversation. Let me think what I can promise.'
        : 'I hear you. That doesn’t make it settled.', true);
    } else if (move.type === 'ask') {
      const key = this.key('traveler', target, 'ask');
      if (!this.fresh(key, 5)) return false;
      this.count++;
      this.mark(key);
      this.say('traveler', target, move.text || 'What would you need before you gave your word?');
      const known = (Object.keys(CLAIMS) as Claim[]).find((claim) => CLAIMS[claim].source === target);
      if (known) this.travelerKnows.add(known);
      this.say(target, undefined, needs[target] + (known && target !== 'tsveta' ? ' ' + firsthand[known] : ''), true);
    } else {
      if (this.accomplished[move.proposal]) return false;
      const key = this.key('traveler', target, move.proposal);
      if (!this.fresh(key, 10)) return false;
      this.count++;
      this.mark(key);
      const plan = PROPOSALS[move.proposal].toLowerCase();
      const argumentsByMode: Record<Mode, string> = {
        reason: 'Can we ' + plan + ' on terms we can check?',
        hope: 'If we ' + plan + ', there might be something left to pass on.',
        fable: 'The cart only moves if two pull together. Could we ' + plan + '?',
        omen: 'The signs won’t wait for us. Could we ' + plan + '?',
        rumor: 'I’ve heard talk about whether to ' + plan + '. Would you listen?',
        bargain: 'What would it take for you to agree to ' + plan + '?',
      };
      this.say('traveler', target, move.text?.trim().slice(0, 280) || argumentsByMode[move.mode]);
      this.persuade('traveler', target, move.proposal, move.mode, 1);
      this.say(target, undefined, stanceName(this.minds[target].stance[move.proposal]) === 'oppose' ? 'I heard you. My answer isn’t yes.'
        : 'There’s something in that. You don’t have my word yet.', true);
    }
    this.resolve();
    return true;
  }
}
