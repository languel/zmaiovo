import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL_SETTINGS } from '../data/defaultData';
import { observedBrain, replyBrainSettings } from './visitorBrain';

describe('visitor brain comparison', () => {
  it('leaves Story Sim unchanged and pins WebGPU to Omni without any paid API', () => {
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { id: 'story' })).toBeUndefined();
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { id: 'omni' })).toMatchObject({
      inferenceMode: 'strict-webgpu', brainEngine: 'lfm3-omni', localApiEnabled: false, voiceEngine: 'light',
    });
  });

  it('uses only the selected private server and never puts a credential in the model settings', () => {
    const baseUrl = 'http://127.0.0.1:5184/local-brain';
    expect(replyBrainSettings({ ...DEFAULT_MODEL_SETTINGS, localApiKey: 'do not inherit' }, {
      id: 'chatgpt', model: 'eligible-model', baseUrl,
    })).toMatchObject({
      inferenceMode: 'local-api', localApiProvider: 'openai', localApiKey: '', localApiUrl: baseUrl,
      localApiModel: 'eligible-model',
    });
    expect(() => replyBrainSettings(DEFAULT_MODEL_SETTINGS, { id: 'pratt' })).toThrow(/not connected/);
  });

  it('reports the actual engine, not the chosen option, on Story Sim fallback', () => {
    expect(observedBrain('chatgpt', 'story-sim')).toBe('story');
    expect(observedBrain('pratt', 'custom-api')).toBe('pratt');
    expect(observedBrain('nim', 'custom-api')).toBe('nim');
    expect(observedBrain('omni', 'lfm3-omni')).toBe('omni');
    expect(observedBrain('story', 'custom-api')).toBeNull();
  });
});
