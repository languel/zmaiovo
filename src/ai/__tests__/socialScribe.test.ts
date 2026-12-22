import { it, expect } from 'vitest';
import { DEFAULT_MODEL_SETTINGS } from '../../data/defaultData';
import { brainRouter } from '../brainRouter';

it('gives the Scribe the current scene, keeps generated loops out of the Loom and ignores prior inventions', async () => {
  for (const compactVisitorPrompt of [true, false]) {
    let prompt = '';
    const chunks: string[] = [];
    const result = await brainRouter.generateNarratorReply({
      prompt: 'How are they doing?', sceneContext: 'Rada has offered to count.', social: 'Rada offered to count. Nobody agreed.',
      history: [{ id: 'prev', source: 'lfm3-omni', senderName: 'Scribe', senderId: 'narrator', timestamp: 1, scribeReply: true, text: 'Offer basil.' }],
      onChunk: chunk => chunks.push(chunk),
      settings: { ...DEFAULT_MODEL_SETTINGS, compactVisitorPrompt, visitorTextOverride: async messages => {
        prompt = JSON.stringify(messages);
        return { text: 'The spirit asks for a small offering and asks for a small offering again.', durationMs: 2 };
      } },
    });
    expect(prompt).toContain('Nobody agreed');
    expect(prompt).not.toContain('basil');
    expect(result.text).toBe('Rada has offered to count.');
    expect(result.source).toBe('story-sim');
    expect(chunks).toEqual([]);
  }
});

it('keeps untested water, claims, unknown memories and the lifecycle of a refusal grounded', async () => {
  const { SocialVillage } = await import('../../app/social/simulation');
  const v = new SocialVillage(27);
  const ask = async (prompt: string) => {
    const result = await brainRouter.generateNarratorReply({
      prompt, history: [], sceneContext:v.describe(), social:v.describe(), plans:v.scribePlans,
      settings: {...DEFAULT_MODEL_SETTINGS, inferenceMode:'strict-webgpu', visitorTextOverride:async () => {
        throw Error('The record should answer this without a model call');
      }},
    });
    expect(result.source).toBe('story-sim');
    return result.text;
  };
  expect(await ask('Is the river safe to drink?')).toContain('untested');
  expect(await ask('Can Lamia stop the hail?')).toContain('no proof');
  expect(await ask('What colour was my cup?')).toContain('blank');
  const question = 'Did the village actually refuse tribute?';
  expect(await ask(question)).toContain('Nobody');
  while (v.turn<7) v.step();
  v.talk({type:'intervene',proposal:'revolt'});
  v.step();
  expect(await ask(question)).toContain('yet to refuse');
  v.step();
  expect(await ask(question)).toContain('Kuker Marin and Stoyan');
  expect(await ask('Who pledged to refuse tribute?')).toContain('in effect');
  while (v.turn<34) v.step();
  expect(await ask(question)).toContain('No refusal stands');
  expect(v.publicPlans.revolt).toEqual({names:[],enacted:false});
});
