import { describe, expect, it } from 'vitest';
import { PEOPLE } from './cast';
import { SocialVillage } from './simulation';

const step = (story: SocialVillage, n: number) => { for (let i = 0; i < n; i++) story.step(); };

describe('Zmaiovo social village', () => {
  it('starts with a trickle and no commitments', () => {
    const story = new SocialVillage(27);
    expect(story.outcome).toBe('impasse');
    expect(story.lines[0]?.text).toContain('trickle');
    expect(story.publicPlans.trial.names).toEqual([]);
    expect(story.publicPlans.ration.names).toEqual([]);
  });

  it('plays the same living Loom from the same seed without a traveler', () => {
    const a = new SocialVillage(27), b = new SocialVillage(27);
    step(a, 35);
    step(b, 35);
    expect(a.lines).toEqual(b.lines);
    expect(a.lines.length).toBeGreaterThan(10);
    expect(new Set(a.lines.map((line) => line.speaker)).size).toBeGreaterThan(5);
    expect(a.lines.some((line) => line.speaker === 'You')).toBe(false);
  });

  it('opens a concrete offer through Tsveta without awarding immediate agreement', () => {
    const story = new SocialVillage(27);
    expect(story.talk({ type: 'relay', target: 'stoyan', claim: 'narrow-bed' })).toBe(false);
    story.talk({ type: 'ask', target: 'tsveta' });
    expect(story.knownClaims).toContain('narrow-bed');
    expect(story.talk({ type: 'relay', target: 'stoyan', claim: 'narrow-bed' })).toBe(true);
    expect(story.talk({ type: 'relay', target: 'stoyan', claim: 'narrow-bed' })).toBe(false);
    expect(story.publicPlans.trial.enacted).toBe(false);
    expect(story.viewFor('stoyan').candidates.some((choice) => choice.id === 'offer-one-bed')).toBe(true);
    step(story, 35);
    expect(story.publicPlans.trial).toEqual({ enacted: true, names: ['Tsveta', 'Stoyan'] });
    expect(story.lines.find((line) => line.text.includes('Nobody can say'))).toBeDefined();
  });

  it('keeps a traveler intervention distinct from an unattended run at the same horizon', () => {
    const a = new SocialVillage(27), b = new SocialVillage(27);
    b.talk({ type: 'ask', target: 'tsveta' });
    b.talk({ type: 'relay', target: 'stoyan', claim: 'narrow-bed' });
    step(a, 18);
    step(b, 16);
    expect(a.turn).toBe(b.turn);
    expect(b.publicPlans.trial.enacted).toBe(true);
    expect(a.publicPlans.trial.enacted).toBe(false);
  });

  it('renews consent while keeping the witnesses and trust from the first watering', () => {
    const story = new SocialVillage(27);
    const trust = story.viewFor('tsveta').trust.stoyan!;
    story.talk({ type: 'ask', target: 'tsveta' });
    story.talk({ type: 'relay', target: 'stoyan', claim: 'narrow-bed' });
    while (!story.publicPlans.trial.enacted && story.turn < 20) story.step();
    expect(story.publicPlans.trial.enacted).toBe(true);
    step(story, 3);
    expect(story.markedBed).toBe(false);
    story.step();
    expect(story.markedBed).toBe(true);
    expect(PEOPLE.filter(id => story.viewFor(id).witnessed.length)).toEqual(['tsveta', 'stoyan']);
    step(story, 32);
    expect(story.publicPlans.trial).toEqual({ enacted: false, names: [] });
    expect(story.markedBed).toBe(true);
    expect(story.viewFor('tsveta').trust.stoyan).toBeGreaterThan(trust);
  });

  it('requires distinct roles and explicit commitments; the brain cannot invent actions', () => {
    const story = new SocialVillage(42);
    const turn = story.turn;
    expect(story.takeCandidate('stoyan', turn, 'conjure-water')).toBe(false);
    expect(story.takeCandidate('stoyan', turn, 'commit-trial')).toBe(true);
    expect(story.takeCandidate('tsveta', turn, 'commit-trial')).toBe(false);
    expect(story.takeCandidate('tsveta', story.turn, 'commit-trial')).toBe(false);
    expect(story.publicPlans.trial).toEqual({ enacted: false, names: ['Stoyan'] });
  });

  it('does not show a model other people’s private conversations or initial claims', () => {
    const story = new SocialVillage(42);
    expect(story.viewFor('tsveta').remembered.length).toBe(1);
    expect(story.viewFor('stoyan').remembered).toEqual([]);
    story.talk({ type: 'ask', target: 'tsveta' });
    expect(story.viewFor('stoyan').scene.some((line) => line.text.includes('whole garden'))).toBe(false);
    expect(story.viewFor('stoyan').scene.some((line) => line.speaker === 'You')).toBe(false);
  });

  it('sustains both impasses and changes across seeds while honoring finite horizons', () => {
    const outcomes = Array.from({ length: 24 }, (_, i) => {
      const story = new SocialVillage(27 + i * 891);
      step(story, 70);
      expect(story.turn).toBe(70);
      expect(story.lines.length).toBeGreaterThan(12);
      for (const person of PEOPLE) expect(story.viewFor(person).candidates.length).toBeGreaterThan(0);
      return story.outcome;
    });
    expect(outcomes).toContain('impasse');
    expect(outcomes.some((outcome) => outcome !== 'impasse')).toBe(true);
  });

  it('removes semantically duplicate short-term moves even when the listener changes', () => {
    const story = new SocialVillage(27);
    const person = 'lamia';
    const first = story.viewFor(person).candidates.find((candidate) => candidate.beat === 'appeal')!;
    expect(story.takeCandidate(person, story.turn, first.id)).toBe(true);
    const candidates = story.viewFor(person).candidates;
    expect(candidates.some((candidate) => candidate.beat === 'appeal' &&
      candidate.mode === first.mode && candidate.proposal === first.proposal)).toBe(false);
  });
});
