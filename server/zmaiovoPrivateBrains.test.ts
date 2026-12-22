import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { ViteDevServer } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { zmaiovoPrivateBrainsPlugin } from './zmaiovoPrivateBrains';

const localhostFetch = globalThis.fetch;
const env = {
  PRATT_LLM_API_KEY: 'fake-pratt',
  ZMAIOVO_OPENAI_API_KEY: 'fake-openai',
  OPENROUTER_API_KEY: 'fake-openrouter',
  ZMAIOVO_OPENROUTER_MODEL: 'liquid/lfm-fixture:free',
  NVIDIA_NIM_API_KEY: 'fake-nim',
  ZMAIOVO_NIM_MODEL: 'nvidia/llm-fixture',
  ZMAIOVO_ENABLE_OLLAMA: '1',
};

const mockReply = () => new Response(JSON.stringify({
  id: 'internal',
  choices: [{ message: { content: 'I hear you, Traveler.', reasoning_content: 'private upstream field' } }],
  other: 'not exposed',
}));

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0)) await close();
  vi.unstubAllGlobals();
});

async function start(config: Record<string, string | undefined> = env) {
  type Handler = (req: IncomingMessage, res: ServerResponse) => void;
  const plugin = zmaiovoPrivateBrainsPlugin(config);
  const fn = plugin.configureServer;
  if (typeof fn !== 'function') throw new Error('expected test plugin');
  let prefix = '';
  let route: Handler | undefined;
  fn.call({} as never, {
    middlewares: { use: (path: string, handler: Handler) => { prefix = path; route = handler; } },
  } as unknown as ViteDevServer);
  const server = createServer((req, res) => {
    if (!req.url?.startsWith(prefix) || !route) return res.writeHead(404).end();
    req.url = req.url.slice(prefix.length);
    route(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  cleanup.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('expected local server');
  const origin = `http://127.0.0.1:${address.port}`;
  const get = (path: string, headers?: HeadersInit) => localhostFetch(origin + prefix + path, { headers });
  const post = (id: string, data: unknown, headers?: Record<string, string>) => localhostFetch(
    origin + prefix + '/' + id + '/chat/completions', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data),
    });
  return { get, post };
}

const turn = [{ role: 'system', content: 'You are Lamia.' }, { role: 'user', content: 'Is the well dry?' }];
const body = (model: string) => ({ model, messages: turn, stream: true, max_tokens: 170, tools: [{ type: 'function' }] });

describe('Zmaiovo local comparison HTTP routes', () => {
  it('exposes only provider availability and model names; no keys or upstream URLs', async () => {
    const { get } = await start({ ...env, NVIDIA_NIM_API_KEY: undefined, NVIDIA_API_KEY: undefined });
    const response = await get('/status');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = await response.json();
    expect(result.providers).toEqual([
      { id: 'pratt', label: 'PrattLLM', model: 'pratt-qwen', available: true },
      { id: 'ollama', label: 'Ollama (this Mac)', model: 'lfm3-1.7b-pi:latest', available: true },
      { id: 'openrouter', label: 'OpenRouter', model: 'liquid/lfm-fixture:free', available: true },
      { id: 'openai', label: 'OpenAI', model: 'gpt-4.1-mini', available: true },
      { id: 'nim', label: 'NVIDIA NIM', model: 'nvidia/llm-fixture', available: false },
    ]);
    expect(JSON.stringify(result)).not.toMatch(/fake-|https:/);
  });

  it('routes five fixed providers and strips extra model output/client tool fields', async () => {
    const upstream = vi.fn(async (_url: unknown, _options: RequestInit | undefined) => mockReply());
    vi.stubGlobal('fetch', upstream);
    const { post } = await start();
    for (const [id, model, url, key] of [
      ['pratt', 'pratt-qwen', 'https://llm.pratt.edu/v1/chat/completions', 'fake-pratt'],
      ['ollama', 'lfm3-1.7b-pi:latest', 'http://127.0.0.1:11434/v1/chat/completions', ''],
      ['openrouter', 'liquid/lfm-fixture:free', 'https://openrouter.ai/api/v1/chat/completions', 'fake-openrouter'],
      ['openai', 'gpt-4.1-mini', 'https://api.openai.com/v1/chat/completions', 'fake-openai'],
      ['nim', 'nvidia/llm-fixture', 'https://integrate.api.nvidia.com/v1/chat/completions', 'fake-nim'],
    ]) {
      const response = await post(id, body(model));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ choices: [{ message: { role: 'assistant', content: 'I hear you, Traveler.' } }] });
      const [endpoint, options] = upstream.mock.calls.at(-1)!;
      expect(endpoint).toBe(url);
      expect(new Headers(options?.headers).get('Authorization')).toBe(key ? 'Bearer ' + key : null);
      expect(options?.redirect).toBe('error');
      const sent = JSON.parse(String(options?.body));
      expect(sent).toMatchObject({ model, messages: turn, stream: false, max_tokens: id === 'pratt' ? 512 : id === 'nim' ? 360 : 170 });
      expect(sent.tools).toBeUndefined();
    }
  });

  it('allows premium OpenAI models only from the picker', async () => {
    const upstream = vi.fn(async (_url: unknown, _options: RequestInit | undefined) => mockReply());
    vi.stubGlobal('fetch', upstream);
    const { post } = await start();
    expect((await post('openai', body('unlisted'))).status).toBe(400);
    expect((await post('openai', body('gpt-6.3-astra'))).status).toBe(200);
    expect(upstream).toHaveBeenCalledOnce();
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toMatchObject({
      model: 'gpt-6.3-astra', max_completion_tokens: 2048, reasoning_effort: 'low', store: false,
    });
  });

  it('rejects proxying, cross-origin access, unauthorized models, and nontext messages before spending', async () => {
    const upstream = vi.fn(async () => mockReply());
    vi.stubGlobal('fetch', upstream);
    const { get, post } = await start({ ...env, ZMAIOVO_OPENAI_API_KEY: undefined, OPENROUTER_API_KEY: undefined });
    expect((await get('/status', { 'X-Forwarded-For': '203.0.113.1' })).status).toBe(403);
    expect((await post('pratt', body('pratt-qwen'), { Origin: 'https://elsewhere.invalid' })).status).toBe(403);
    expect((await post('pratt', body('unauthorized-model'))).status).toBe(400);
    expect((await post('pratt', { ...body('pratt-qwen'), messages: [{ role: 'user', content: [{ type: 'image_url' }] }] })).status).toBe(400);
    expect((await post('openai', body('gpt-4.1-mini'))).status).toBe(503);
    expect((await post('openrouter', body('liquid/lfm-fixture:free'))).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('stops after ten calls per provider and does not leak upstream error bodies', async () => {
    const upstream = vi.fn(async () => new Response('raw response might contain key fake-pratt', { status: 401 }));
    vi.stubGlobal('fetch', upstream);
    const { post } = await start();
    for (let i = 0; i < 10; i++) {
      const response = await post('pratt', body('pratt-qwen'));
      expect(response.status).toBe(502);
      expect(await response.text()).toBe('{"error":"PrattLLM returned HTTP 401."}');
    }
    expect((await post('pratt', body('pratt-qwen'))).status).toBe(429);
    expect(upstream).toHaveBeenCalledTimes(10);
  });
});
