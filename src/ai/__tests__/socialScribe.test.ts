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
