import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL_SETTINGS } from '../data/defaultData';
import { appleMobile, LIQUID_SMALL_MODEL, observedBrain, replyBrainSettings } from './visitorBrain';

describe('visitor brain comparison', () => {
  it('leaves Story Sim unchanged and pins WebGPU to Omni without any paid API', () => {
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { id: 'story' })).toBeUndefined();
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { id: 'omni' })).toMatchObject({
      inferenceMode: 'strict-webgpu', brainEngine: 'lfm3-omni', localApiEnabled: false, voiceEngine: 'light',
    });
  });

  it('keeps Omni audio opt-in for both on-device and hosted replies', () => {
    const local = { id: 'omni' } as const;
    const hosted = { id: 'hosted-omni', baseUrl: 'https://example.com/v1', accessCode: 'test only' } as const;
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, local)).toMatchObject({ visitorReplyVoice: false });
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { ...local, omniVoice: true }))
      .toMatchObject({ visitorReplyVoice: true, voiceEngine: 'omni' });
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, hosted)).toMatchObject({ visitorReplyVoice: false });
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { ...hosted, omniVoice: true }))
      .toMatchObject({ visitorReplyVoice: true, voiceEngine: 'api', voiceApiModel: 'liquid-omni' });
  });

  it('recognizes both iPhone and desktop-mode iPad without treating Mac as a phone', () => {
    expect(appleMobile({ userAgent: 'iPhone; CPU iPhone OS 26', maxTouchPoints: 5 })).toBe(true);
    expect(appleMobile({ userAgent: 'Macintosh; Intel Mac OS X', maxTouchPoints: 5 })).toBe(true);
    expect(appleMobile({ userAgent: 'Macintosh; Intel Mac OS X', maxTouchPoints: 0 })).toBe(false);
    expect(replyBrainSettings(DEFAULT_MODEL_SETTINGS, { id: 'liquid-small' })).toMatchObject({
      inferenceMode: 'strict-webgpu', brainEngine: 'transformers-onnx', textModelId: LIQUID_SMALL_MODEL,
      textDtype: 'q4', localApiEnabled: false,
    });
    expect(observedBrain('liquid-small', 'webgpu-onnx')).toBe('liquid-small');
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
    expect(observedBrain('openai', 'custom-api')).toBe('openai');
    expect(observedBrain('nim', 'custom-api')).toBe('nim');
    expect(observedBrain('omni', 'lfm3-omni')).toBe('omni');
    expect(observedBrain('story', 'custom-api')).toBeNull();
  });
});
