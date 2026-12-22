import { afterEach, expect, it } from 'vitest';
import template from '../../examples/world.template.json';
import { headlessDirector } from './director';
import { installSetup, original } from './villageSetup';
import { captureState, parseWorld, restoreStory, worldFile } from './worldFile';
import { requestMeeting } from './social/walks';
import { SocialVillage } from './social/simulation';

afterEach(() => installSetup(original));

it('keeps the portable template in sync and separates drafts, evaluations and active names', () => {
  const d = headlessDirector();
  expect(d.command('!template')).toEqual(template);
  d.command('!import ' + JSON.stringify(template));
  d.command('!patch {"people.tsveta.name":"Ива","people.tsveta.trust.stoyan":0,"seed":44}');
  expect(d.command('!run 1')).toMatchObject({seed:44, lines:expect.arrayContaining([
    expect.objectContaining({listener:'Ива', text:expect.stringMatching(/^Ива,/)})])});
  expect(d.command('!active people.tsveta.name')).toBe('Tsveta');
  expect(d.command('!brief stoyan')).toContain('Tsveta');
  d.command('!apply');
  expect(d.command('!brief stoyan')).toContain('Ива');
  expect(requestMeeting('Ask Ива about beans','stoyan')?.listener).toBe('tsveta');
  expect(d.stage!.story.roleBrief('tsveta')?.context).toContain(original.people.tsveta.voice);
  expect(d.stage!.story.roleBrief('tsveta')?.context).toContain('Stoyan 0');
  expect(d.command('!export world')).not.toHaveProperty('state');
});

it('rejects malformed files and commands without partially editing the draft', () => {
  const d = headlessDirector();
  for (const input of ['freeze','!freeze later','!patch {"seed":15,"people.stoyan.trust.tsveta":4}',
    '!set people.__proto__.voice fail','!set opening.length 2','!set seed 0', '!set people.tsveta.name Lamia',
    '!import {"version":2}', '!import '+JSON.stringify({...template,map:{}})]) {
    expect(() => d.command(input)).toThrow();
  }
  expect(d.command('!get')).toEqual(original);
});

it('resumes the same social turns after a JSON checkpoint, including a pending request and RNG', () => {
  const s = new SocialVillage(27);
  for (let i=0;i<7;i++) s.step();
  expect(s.talk({type:'intervene',proposal:'trial'})).toBe(true);
  for (let i=0;i<5;i++) s.step();
  s.talk({type:'send',text:'Ask Raina',request:{speaker:'tsveta',listener:'samodiva-raina',topic:'birds'}});
  const wire = JSON.stringify(worldFile(original,captureState(s)));
  const restored = restoreStory(parseWorld(JSON.parse(wire)).state!);
  for (let i=0;i<70;i++) { s.step(); restored.step(); }
  expect(JSON.stringify(captureState(restored))).toBe(JSON.stringify(captureState(s)));
});

it('exports active state separately from draft and resumes at the saved turn', () => {
  const d = headlessDirector();
  for (let i=0;i<20;i++) d.command('!step');
  d.command('!set seed 1234');
  const saved = d.command('!export state');
  expect(saved).toMatchObject({kind:'state',setup:{seed:27},state:{social:{count:20}}});
  const next = d.command('!step');
  d.command('!import '+JSON.stringify(saved));
  expect(d.command('!state')).toMatchObject({turn:21});
  d.command('!apply');
  expect(d.command('!state')).toMatchObject({turn:20});
  expect(d.command('!step')).toEqual(next);
});

it('uses alternate decision roles, opening acts, rules and model instructions', () => {
  const d = headlessDirector();
  d.command('!patch {"rules.persuasion":0,"rules.variation":0,"opening.0.to":"lamia","village.mill.operator":"kuker-marin","people.kuker-marin.known":["narrow-bed"],"brainRules":"Act cautiously."}');
  d.command('!apply');
  expect(d.command('!brief stoyan')).toContain('Act cautiously.');
  expect(d.command('!brief stoyan')).toContain('Kuker Marin at the mill');
  expect(d.stage!.story.phase).toBe('Negotiation');
  expect(d.stage!.story.viewFor('kuker-marin').candidates.some(c => c.beat==='offer')).toBe(true);
  d.command('!restore');
  d.command('!patch {"rules.persuasion":0,"rules.variation":0,"opening.0.to":"lamia"}');
  d.command('!apply');
  d.command('!step');
  expect(d.stage!.story.lines.at(-1)?.to).toBe('lamia');
  expect(d.stage!.story.trace.at(-1)?.people[0].stance).toEqual(original.people.lamia.opening);
});
