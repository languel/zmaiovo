import { expect, it } from 'vitest';
import type { ChatMessage } from '../engine/types';
import { SocialVillage } from './social/simulation';
import { requestMeeting } from './social/walks';
import { MEMORY_BUDGET, WORLD_BUDGET, worldBrief, chosenMeeting, pledgeRecord, recallGesture, scribeIntent, scribePrompt, stageReply } from './scribeDirector';

const message = (text:string, scribeReply=false) => ({
  text, scribeReply, source:scribeReply?'story-sim':'human-text',
} as ChatMessage);

it('keeps the Traveler’s gesture while separating folklore from play', () => {
  const past = [message('I tie a blue thread to my cup. Give me choices.'),message('The wind stirs.',true),
    message('Tell a folktale.'), message('A locket falls.',true)];
  expect(recallGesture('What colour was my thread?',past)).toContain('I tie a blue thread to my cup.');
  expect(recallGesture('Where did I put my sword?',past)).toBeUndefined();
  const prompt = scribePrompt('If I break my cup?',past,'Dry well');
  expect(JSON.stringify(prompt)).not.toContain('locket');
  expect(prompt.at(-1)?.content).toBe('If I break my cup?');
  expect(scribeIntent('What does silence sound like? Give me two choices.')).toBe('choice');
});

it('offers executable meetings, and only resolves explicit choices', () => {
  const plans = new SocialVillage(27).publicPlans;
  expect(pledgeRecord('Who pledged?',plans)).toMatch(/No one/);
  const offer = stageReply('Give me choices about tribute','The square waits.',plans)!.text;
  expect(chosenMeeting('2')).toBeUndefined();
  expect(chosenMeeting('I am unsure about the first',offer)).toBeUndefined();
  expect(requestMeeting(chosenMeeting('I choose the first one.',offer)!,'narrator')).toMatchObject({speaker:'kuker-marin',listener:'stoyan'});
  expect(requestMeeting(chosenMeeting('2',offer)!,'narrator')).toMatchObject({speaker:'baba-rada',listener:'lamia'});
  plans.revolt = {names:['Stoyan','Kuker Marin'],enacted:true};
  expect(pledgeRecord('Who pledged?',plans)).toContain('Stoyan and Kuker Marin');
  expect(stageReply('Give me choices','',plans)?.text).toMatch(/water after the bells/);
});

it('rejects invented commitments and keeps multi-sentence folk tales', () => {
  expect(stageReply('What if I ring?', 'Marin has pledged.')).toBeUndefined();
  expect(stageReply('Tell a fable.', 'The wheel turned. The stream stood still.')?.text).toContain('The stream stood still.');
});

it('keeps only relevant complete facts and bounded dialogue even after a long visit', () => {
  const v = new SocialVillage(27);
  const plans = v.publicPlans;
  plans.revolt.names.push('Kuker Marin');
  const brief = worldBrief('Who supports refusing tribute?', v.describe() + ' Marin ' + 'x'.repeat(700), plans);
  expect(brief).toContain('Pledged: Kuker Marin');
  expect(brief).not.toMatch(/garden|xxxx/);
  expect(brief.length).toBeLessThanOrEqual(WORLD_BUDGET);
  const past = Array.from({length:100},(_,i)=>[message('I set down jar number '+i+'.'),message('The village listens to the echo of your jar on the stones.',true)]).flat();
  const messages = scribePrompt('What if I drop the jar?',past,v.describe(),undefined,plans);
  expect(messages.slice(1,-1).reduce((n,m)=>n+m.content.length,0)).toBeLessThanOrEqual(MEMORY_BUDGET);
  expect(messages.at(-3)?.content).toContain('99');
  expect(scribePrompt('Tell a legend',past,v.describe())).toHaveLength(2);
});
