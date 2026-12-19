import { describe, expect, it } from 'vitest';
import { dialogueProfile } from '../../../server/dialogueProfile';

describe('private dialogue profiles', () => {
  it('requires explicit opt-in and a key for the fixed Pratt endpoint', () => {
    expect(dialogueProfile({ PRATT_LLM_API_KEY: 'test-only' })).toBeNull();
    expect(dialogueProfile({ ZMAIOVO_DIALOGUE: 'pratt' })).toBeNull();
    const profile = dialogueProfile({ ZMAIOVO_DIALOGUE: 'pratt', PRATT_LLM_API_KEY: 'test-only', PRATT_LLM_BASE_URL: 'https://ignored.invalid' });
    expect(profile).toMatchObject({ model: 'pratt-qwen', origin: 'https://llm.pratt.edu/v1' });
  });

  it('uses only the installed local Liquid model without forwarding an API key', () => {
    expect(dialogueProfile({ ZMAIOVO_DIALOGUE: 'ollama', OPENAI_API_KEY: 'test-only' })).toMatchObject({
      key: '', model: 'lfm3-1.7b-pi:latest', origin: 'http://127.0.0.1:11434/v1', parameters: { reasoning_effort: 'none' },
    });
  });
});
