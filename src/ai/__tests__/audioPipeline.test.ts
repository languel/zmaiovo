import { afterEach, describe, expect, it, vi } from 'vitest';
import { speakWebSpeechAsync } from '../audioPipeline';

class TestUtterance {
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  constructor(readonly text: string) {}
}

function deviceSpeech() {
  let utterance: TestUtterance | undefined;
  vi.stubGlobal('SpeechSynthesisUtterance', TestUtterance);
  vi.stubGlobal('window', {
    speechSynthesis: {
      paused: false,
      cancel: vi.fn(),
      speak: (value: TestUtterance) => { utterance = value; },
    },
  });
  return () => utterance;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('browser speech completion', () => {
  it('invokes speech immediately and reports completed playback', async () => {
    const spoken = deviceSpeech();
    const result = speakWebSpeechAsync('Welcome to Zmeyovo.');
    expect(spoken()?.text).toBe('Welcome to Zmeyovo.');
    spoken()?.onend?.();
    await expect(result).resolves.toBe(true);
  });

  it('reports a device error as a failure so another engine can try', async () => {
    const spoken = deviceSpeech();
    const result = speakWebSpeechAsync('Welcome to Zmeyovo.');
    spoken()?.onerror?.();
    await expect(result).resolves.toBe(false);
  });

  it('does not hold the story indefinitely if the browser never responds', async () => {
    vi.useFakeTimers();
    deviceSpeech();
    const result = speakWebSpeechAsync('Welcome to Zmeyovo.');
    await vi.advanceTimersByTimeAsync(2500);
    await expect(result).resolves.toBe(false);
  });
});
