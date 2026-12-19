import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTemporaryKeySession, OPENROUTER_CHAT, TEMPORARY_KEY_MS } from './visitorTemporaryKey';

const testKey = 'sk-or-v1-' + 'x'.repeat(32);
const messages = [{ role: 'user' as const, content: 'What are you weaving?' }];
const request = { maxTokens: 100, temperature: .5 };
const reply = () => new Response(JSON.stringify({ choices: [{ message: { content: 'A banner.' } }] }));
afterEach(() => vi.useRealTimers());

describe('temporary OpenRouter key', () => {
  it('sends the key only in the header to its explicit provider, not in the prompt or via a relay', async () => {
    const show = vi.fn();
    const upstream = vi.fn<typeof fetch>().mockImplementation(async () => reply());
    const lease = createTemporaryKeySession(show, () => true, upstream);
    expect(lease.use(testKey, 'author/explicit-model')).toBe(true);
    expect(upstream).not.toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith('author/explicit-model');
    expect((await lease.settings(messages, request)).text).toBe('A banner.');
    const [url, init] = upstream.mock.calls[0];
    expect(url).toBe(OPENROUTER_CHAT);
    expect(init).toMatchObject({ headers: { Authorization: `Bearer ${testKey}` }, redirect: 'error', credentials: 'omit', cache: 'no-store' });
    expect(init?.body).not.toContain(testKey);
    expect(JSON.parse(String(init?.body))).toMatchObject({ messages, model: 'author/explicit-model' });
    lease.clear();
    await expect(lease.settings(messages, request)).rejects.toThrow(/no longer active/);
    expect(upstream).toHaveBeenCalledOnce();
    expect(show).toHaveBeenLastCalledWith(null);
  });

  it('expires, clears when the page environment is no longer safe, and rejects malformed inputs', async () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const network = vi.fn<typeof fetch>();
    const allowed = vi.fn(() => true);
    const lease = createTemporaryKeySession(show, allowed, network);
    expect(lease.use(testKey, 'https://example.com')).toBe(false);
    expect(lease.use('other-key', 'author/model')).toBe(false);
    expect(lease.use(testKey, 'author/model')).toBe(true);
    vi.advanceTimersByTime(TEMPORARY_KEY_MS);
    expect(show).toHaveBeenLastCalledWith(null);
    expect(lease.use(testKey, 'author/model')).toBe(true);
    allowed.mockReturnValue(false);
    await expect(lease.settings(messages, request)).rejects.toThrow(/no longer active/);
    expect(show).toHaveBeenLastCalledWith(null);
    expect(network).not.toHaveBeenCalled();
  });

  it('switches models without re-entry, network calls, or extending the key lifetime', async () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const network = vi.fn<typeof fetch>().mockImplementation(async () => reply());
    const lease = createTemporaryKeySession(show, () => true, network);
    expect(lease.use(testKey, 'a/first:free')).toBe(true);
    vi.advanceTimersByTime(TEMPORARY_KEY_MS - 100);
    expect(lease.selectModel('a/next:free')).toBe(true);
    expect(show).toHaveBeenLastCalledWith('a/next:free');
    expect(network).not.toHaveBeenCalled();
    await lease.settings(messages, request);
    expect(JSON.parse(String(network.mock.calls[0][1]?.body))).toMatchObject({ model: 'a/next:free' });
    vi.advanceTimersByTime(100);
    expect(lease.selectModel('a/first:free')).toBe(false);
    expect(show).toHaveBeenLastCalledWith(null);
  });

  it('does not forward upstream error details and aborts requests when the key is cleared', async () => {
    const upstream = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(testKey, { status: 401 }))
      .mockImplementation((_url, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error(testKey)));
      }));
    const show = vi.fn();
    const lease = createTemporaryKeySession(show, () => true, upstream);
    expect(lease.use(testKey, 'author/model')).toBe(true);
    await expect(lease.settings(messages, request)).rejects.toThrow('Temporary OpenRouter reply was unavailable.');
    expect(show).toHaveBeenLastCalledWith(null);
    expect(lease.use(testKey, 'author/model')).toBe(true);
    const inFlight = lease.settings(messages, request);
    lease.clear();
    await expect(inFlight).rejects.toThrow('Temporary OpenRouter reply was unavailable.');
    expect(show).toHaveBeenLastCalledWith(null);
  });
});
