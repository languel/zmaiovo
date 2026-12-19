import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }));
vi.mock('../ai/audioPipeline', () => ({ getAudioContext: () => ({}) }));
vi.mock('../ai/mixer', () => ({ busInput: vi.fn() }));
vi.mock('./player', async (original) => ({
  ...await original<typeof import('./player')>(),
  MusicPlayer: class {
    playing = false;
    start() { this.playing = true; mocks.start(); }
    stop(fade: number) { this.playing = false; mocks.stop(fade); }
    setCue() {}
    setRules() {}
    setSpeaking() {}
    setMaxSong() {}
    onPhrase() {}
  },
}));

import { villageMusic } from './villageMusic';

afterEach(() => { villageMusic.setEnabled(false, { remember: false }); vi.useRealTimers(); });

describe('visitor turn music floor', () => {
  it('fades before waiting and cannot start a melody when dictation becomes a reply', () => {
    vi.useFakeTimers();
    villageMusic.setEnabled(true, { remember: false });
    expect(mocks.start).toHaveBeenCalledTimes(1);
    villageMusic.holdForVisitor('dictation', true);
    expect(mocks.stop).toHaveBeenCalledWith(.25);
    villageMusic.holdForVisitor('dictation', false);
    villageMusic.holdForVisitor('reply', true);
    villageMusic.setSpeaking(false, { answer: true });
    villageMusic.resume();
    vi.advanceTimersByTime(1000);
    expect(villageMusic.answerPauseMs()).toBe(0);
    expect(mocks.start).toHaveBeenCalledTimes(1);
    villageMusic.holdForVisitor('reply', false);
    vi.advanceTimersByTime(380);
    expect(mocks.start).toHaveBeenCalledTimes(2);
    villageMusic.holdForVisitor('reply', true);
    villageMusic.setEnabled(false, { remember: false });
    villageMusic.holdForVisitor('reply', false);
    vi.advanceTimersByTime(380);
    expect(mocks.start).toHaveBeenCalledTimes(2);
  });
});
