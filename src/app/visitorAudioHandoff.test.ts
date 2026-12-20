import { afterEach, describe, expect, it, vi } from 'vitest';
import { createVisitorAudioHandoff } from './visitorAudioHandoff';

function create() {
  const session = { type: 'auto' as 'auto' | 'playback' | 'play-and-record' };
  const resume = vi.fn();
  const visible = vi.fn(() => true);
  return { session, resume, visible, handoff: createVisitorAudioHandoff({ session: () => session, resume, visible }) };
}
afterEach(() => vi.useRealTimers());

describe('visitor audio routing', () => {
  it('selects media playback on the first sound tap and recovers without a microphone', () => {
    const { session, resume, handoff } = create();
    handoff.playback(false);
    expect(session.type).toBe('auto');
    handoff.playback(true);
    expect(session.type).toBe('playback');
    session.type = 'auto';
    handoff.foreground();
    expect(session.type).toBe('playback');
    expect(resume).toHaveBeenCalledOnce();
    handoff.playback(false);
    handoff.foreground();
    expect(session.type).toBe('auto');
    expect(resume).toHaveBeenCalledOnce();
    handoff.playback(true);
    handoff.dispose();
    expect(session.type).toBe('auto');
  });

  it('restores playback and retries once if Safari returns to capture mode late', () => {
    vi.useFakeTimers();
    const { session, resume, handoff } = create();
    handoff.playback(true);
    expect(session.type).toBe('playback');
    handoff.capture();
    expect(session.type).toBe('auto');
    session.type = 'play-and-record';
    handoff.release();
    expect(session.type).toBe('playback');
    expect(resume).toHaveBeenCalledOnce();
    session.type = 'play-and-record';
    vi.advanceTimersByTime(320);
    expect(session.type).toBe('playback');
    expect(resume).toHaveBeenCalledTimes(2);
  });

  it('does not interrupt a second capture or restart muted sound', () => {
    vi.useFakeTimers();
    const { session, resume, handoff } = create();
    handoff.playback(true);
    handoff.capture();
    handoff.release();
    handoff.capture();
    expect(session.type).toBe('auto');
    session.type = 'play-and-record';
    vi.advanceTimersByTime(400);
    expect(session.type).toBe('play-and-record');
    expect(resume).toHaveBeenCalledOnce();
    handoff.playback(false);
    handoff.release();
    vi.advanceTimersByTime(400);
    expect(resume).toHaveBeenCalledOnce();
    expect(session.type).toBe('auto');
  });

  it('only restores audio for a visible page and tolerates unsupported audio routing', () => {
    vi.useFakeTimers();
    const { session, resume, visible, handoff } = create();
    handoff.playback(true);
    handoff.capture();
    visible.mockReturnValue(false);
    handoff.release();
    vi.advanceTimersByTime(400);
    expect(resume).not.toHaveBeenCalled();
    visible.mockReturnValue(true);
    handoff.foreground();
    expect(session.type).toBe('playback');
    expect(resume).toHaveBeenCalledOnce();
    handoff.dispose();
    expect(session.type).toBe('auto');

    const fallback = createVisitorAudioHandoff({ session: () => { throw Error('unavailable'); }, visible, resume });
    fallback.playback(true);
    fallback.capture();
    fallback.release();
    expect(resume).toHaveBeenCalledTimes(2);
    fallback.dispose();
  });
});
