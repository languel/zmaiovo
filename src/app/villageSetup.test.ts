import { afterEach, expect, it } from 'vitest';
import { SocialVillage } from './social/simulation';
import { installSetup, original } from './villageSetup';

afterEach(() => installSetup(original));

it('starts visits and previews with the edited beliefs and relationships', () => {
  const draft = structuredClone(original);
  draft.people.stoyan.known.push('narrow-bed');
  draft.people.stoyan.trust.tsveta = .4;
  draft.people.stoyan.opening.trial = -.9;
  draft.claims["narrow-bed"].account = 'Only a single bean row.';
  expect(new SocialVillage(27).hasHeard('stoyan', 'narrow-bed')).toBe(false);
  installSetup(draft);
  const story = new SocialVillage(27);
  expect(story.phase).toBe('Negotiation');
  expect(story.preview().viewFor('stoyan')).toMatchObject({
    trust: { tsveta: .4 }, stance: { trial: 'oppose' }, remembered: ['Only a single bean row.'],
  });
  installSetup(original);
  expect(new SocialVillage(27).phase).toBe('The miller’s proposal');
});

it('uses the edited first exchange and rejects invalid drafts before changing any role', () => {
  const draft = structuredClone(original);
  draft.opening[0].text = 'Can we try the river?';
  installSetup(draft);
  const story = new SocialVillage(27);
  story.step();
  expect(story.lines.at(-1)?.text).toBe(draft.opening[0].text);
  draft.people.lamia.motive = 'Changed';
  draft.people.stoyan.trust.tsveta = 2;
  expect(() => installSetup(draft)).toThrow();
  expect(new SocialVillage(27).viewFor('lamia').motive).toBe(original.people.lamia.motive);
});
