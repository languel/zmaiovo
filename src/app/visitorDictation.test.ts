import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendDictation, createDictation, dictationConstructor, type DictationStage } from './visitorDictation';

class MockRecognition {
  static last: MockRecognition;
  lang = '';
  continuous = true;
  interimResults = true;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { MockRecognition.last = this; }
}

function create() {
  const ui = { text: vi.fn<(value: string, autoSend: boolean) => void>(), stage: vi.fn<(value: DictationStage) => void>(), note: vi.fn<(value: string) => void>() };
  return { ...ui, dictation: createDictation(MockRecognition, 'en', ui) };
}

afterEach(() => vi.useRealTimers());

describe('visitor dictation', () => {
  it('runs one browser utterance and sends only once after natural capture ends', () => {
    const { dictation, stage, text } = create();
    expect(dictationConstructor({ webkitSpeechRecognition: MockRecognition })).toBe(MockRecognition);
    expect(dictationConstructor({})).toBeUndefined();
    dictation.start();
    const rec = MockRecognition.last;
    expect(stage).toHaveBeenLastCalledWith('starting');
    expect(rec.interimResults).toBe(false);
    rec.onstart?.();
    expect(stage).toHaveBeenLastCalledWith('listening');
    const results = [{ isFinal: false, 0: { transcript: 'early' } }];
    rec.onresult?.({ results });
    expect(text).not.toHaveBeenCalled();
    const final = [{ isFinal: true, 0: { transcript: ' Why is the well dry?  ' } }];
    rec.onresult?.({ results: final });
    rec.onresult?.({ results: final });
    expect(text).not.toHaveBeenCalled();
    rec.onend?.();
    expect(text).toHaveBeenCalledOnce();
    expect(text).toHaveBeenCalledWith('Why is the well dry?', true);
    expect(stage).toHaveBeenLastCalledWith('idle');
    expect(appendDictation('Lamia,', ' Why is the well dry?')).toBe('Lamia, Why is the well dry?');
    expect(appendDictation('x'.repeat(279), 'one more')).toHaveLength(280);
  });

  it('cancels without accepting a late browser result and recovers from permission denial', () => {
    const { dictation, text, stage, note } = create();
    dictation.start();
    const rec = MockRecognition.last;
    const late = rec.onresult!;
    dictation.cancel();
    late({ results: [{ isFinal: true, 0: { transcript: 'do not keep this' } }] });
    expect(rec.abort).toHaveBeenCalledOnce();
    expect(text).not.toHaveBeenCalled();
    dictation.start();
    MockRecognition.last.onerror?.({ error: 'not-allowed' });
    expect(note).toHaveBeenLastCalledWith(expect.stringContaining('mic permission'));
    expect(stage).toHaveBeenLastCalledWith('idle');
  });

  it('stops after the limit and releases capture even if the browser does not finish', () => {
    vi.useFakeTimers();
    const { dictation, stage } = create();
    dictation.start();
    const rec = MockRecognition.last;
    vi.advanceTimersByTime(18_000);
    expect(rec.stop).toHaveBeenCalledOnce();
    expect(stage).toHaveBeenLastCalledWith('finishing');
    vi.advanceTimersByTime(3000);
    expect(rec.abort).toHaveBeenCalledOnce();
    expect(stage).toHaveBeenLastCalledWith('idle');
  });

  it('keeps final text as a draft on manual stop or missing end, never auto-sends', () => {
    vi.useFakeTimers();
    const { dictation, text } = create();
    const final = { results: [{ isFinal: true, 0: { transcript: 'Where is Lamia?' } }] };
    dictation.start();
    dictation.stop();
    MockRecognition.last.onresult?.(final);
    MockRecognition.last.onend?.();
    expect(text).toHaveBeenLastCalledWith('Where is Lamia?', false);
    dictation.start();
    MockRecognition.last.onresult?.(final);
    vi.advanceTimersByTime(3000);
    expect(text).toHaveBeenCalledTimes(2);
    expect(text).toHaveBeenLastCalledWith('Where is Lamia?', false);
    dictation.start();
    MockRecognition.last.onresult?.(final);
    dictation.cancel();
    expect(text).toHaveBeenCalledTimes(2);
  });
});
