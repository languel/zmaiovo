import { describe, expect, it } from 'vitest';
import { paidOpenAIModels, freeTextModels, isOpenRouterModelId, toggleOpenRouterFavorite } from './openRouterModels';

const row = (id: string, input = ['text'], output = ['text'], prompt = '0', completion = '0') => ({
  id, name: id, architecture: { input_modalities: input, output_modalities: output }, pricing: { prompt, completion },
});

describe('OpenRouter model choices', () => {
  it('lists only zero-price :free variants with text in and out', () => {
    expect(freeTextModels({ data: [
      row('z/multimodal:free', ['image', 'text']),
      row('a/chat:free'),
      row('a/chat:free'),
      row('~a/chat-latest:free'),
      row('a/chat'),
      row('a/paid:free', ['text'], ['text'], '0', '.00001'),
      row('a/embed:free', ['text'], ['embeddings']),
      row('a/image-only:free', ['image']),
      row('a/no-pricing:free', ['text'], ['text'], ''),
    ] }).map(({ id }) => id)).toEqual(['~a/chat-latest:free', 'a/chat:free', 'z/multimodal:free']);
    expect(() => freeTextModels({})).toThrow('Unexpected model catalog.');
  });

  it('toggles only model IDs in favorites and never accepts credentials or broad auto routers', () => {
    expect(toggleOpenRouterFavorite([], 'a/chat:free')).toEqual(['a/chat:free']);
    expect(toggleOpenRouterFavorite(['a/chat:free'], 'a/chat:free')).toEqual([]);
    expect(toggleOpenRouterFavorite([], 'vendor/sk-or-v1-' + 'a'.repeat(32))).toEqual([]);
    expect(isOpenRouterModelId('https://openrouter.ai')).toBe(false);
    expect(isOpenRouterModelId('openrouter/auto')).toBe(false);
    expect(isOpenRouterModelId('~liquid/chat:free')).toBe(true);
  });
});

it('lists only available paid interactive OpenAI picks with text output', () => {
  const paid = (id: string) => row(id, ['text'], ['text'], '0.01');
  expect(paidOpenAIModels({data: [
    paid('openai/gpt-6.3-astra'), paid('openai/gpt-6.3-astra:batch'), paid('other/gpt-6-luna'),
    row('openai/gpt-6-luna'), row('openai/gpt-6.2-sol', ['text'], ['image'], '1'),
  ]}).map(m => m.id)).toEqual(['openai/gpt-6.3-astra']);
});
