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
    await expect(lease.settings(messages, request)).rejects.toThrow(/Key expired/);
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
    await expect(lease.settings(messages, request)).rejects.toThrow(/Key expired/);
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
    await expect(lease.settings(messages, request)).rejects.toThrow('OpenRouter rejected the key. Check it and try again.');
    expect(show).toHaveBeenLastCalledWith(null);
    expect(lease.use(testKey, 'author/model')).toBe(true);
    const inFlight = lease.settings(messages, request);
    lease.clear();
    await expect(inFlight).rejects.toThrow('OpenRouter request cancelled.');
    expect(show).toHaveBeenLastCalledWith(null);
  });

  it('tests the chosen model without forwarding story text or logging the upstream body', async () => {
    const network = vi.fn<typeof fetch>().mockResolvedValueOnce(reply())
      .mockResolvedValueOnce(new Response(testKey, { status: 429 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '', reasoning: testKey } }] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 503, message: testKey } })));
    const lease = createTemporaryKeySession(vi.fn(), () => true, network);
    expect(lease.use(testKey, 'a/free:free')).toBe(true);
    expect((await lease.test()).text).toBe('A banner.');
    expect(JSON.parse(String(network.mock.calls[0][1]?.body))).toMatchObject({
      model: 'a/free:free', messages: [{ role: 'user', content: expect.stringContaining('connection check') }],
    });
    expect(network.mock.calls[0][1]?.body).not.toContain(testKey);
    expect(network.mock.calls[0][1]?.body).not.toContain(messages[0].content);
    await expect(lease.test()).rejects.toThrow(/^Rate limited/);
    await expect(lease.test()).rejects.toThrow(/^Model ran out of room/);
    await expect(lease.test()).rejects.toThrow(/^OpenRouter couldn’t serve/);
  });

  it('does not start a parallel completion during a test', async () => {
    let resolve!: (r: Response) => void;
    const network = vi.fn<typeof fetch>().mockImplementation(() => new Promise((done) => { resolve = done; }));
    const lease = createTemporaryKeySession(vi.fn(), () => true, network);
    expect(lease.use(testKey, 'a/free:free')).toBe(true);
    const testing = lease.test();
    await expect(lease.settings(messages, request)).rejects.toThrow(/already running/);
    expect(network).toHaveBeenCalledOnce();
    resolve(reply());
    await testing;
  });

  it('allows measured reasoning headroom for Liquid and premium GPT models', async () => {
    const network = vi.fn<typeof fetch>().mockImplementation(async () => reply());
    const lease = createTemporaryKeySession(vi.fn(), () => true, network);
    expect(lease.use(testKey, 'liquid/lfm-3-1.7b:free')).toBe(true);
    await lease.settings(messages, request);
    expect(JSON.parse(String(network.mock.calls[0][1]?.body)).max_tokens).toBe(1024);
    expect(lease.selectModel('liquid/lfm-3-1.7b')).toBe(true);
    await lease.settings(messages, { ...request, maxTokens: 900 });
    expect(JSON.parse(String(network.mock.calls[1][1]?.body)).max_tokens).toBe(256);
    expect(lease.selectModel('openai/gpt-6.3-astra')).toBe(true);
    await lease.settings(messages, request);
    expect(JSON.parse(String(network.mock.calls[2][1]?.body))).toMatchObject({ max_tokens: 1024, reasoning: { effort: 'low' } });
  });
});
