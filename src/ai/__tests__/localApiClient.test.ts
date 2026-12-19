import { afterEach, expect, it, vi } from 'vitest';
import { chatWithExternalApi } from '../localApiClient';

afterEach(() => vi.unstubAllGlobals());

it('accepts a non-streaming JSON private reply even when the browser asked to stream', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    choices: [{ message: { content: 'A promise will do.' } }],
  }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } })));
  const onChunk = vi.fn();
  const reply = await chatWithExternalApi({
    provider: 'custom', baseUrl: 'http://127.0.0.1:5184/v1', model: 'private-test', messages: [
      { role: 'user', content: 'What will you accept?' },
    ], onChunk,
  });
  expect(reply.text).toBe('A promise will do.');
  expect(onChunk).toHaveBeenCalledWith(reply.text);
});
