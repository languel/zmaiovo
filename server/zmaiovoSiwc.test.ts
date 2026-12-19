import { createHash } from 'node:crypto';
import { createServer, request as nodeRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ViteDevServer } from 'vite';
import { zmaiovoSiwcPlugin } from './zmaiovoSiwc';

const PREFIX = '/__zmaiovo_siwc';
const ISSUER = 'https://auth.openai.com';
const API = 'https://api.openai.com/v1';
const CLIENT = 'oaiapp_test_only';
const ACCESS = 'mock-private-access';
const REFRESH = 'mock-private-refresh';
const ID = 'mock-private-id';
const HOST_ID = 'urn:uuid:98765432-4321-4321-8321-000000000000';

const disposers: (() => Promise<unknown>)[] = [];
afterEach(async () => { await Promise.all(disposers.splice(0).map((close) => close())); });

function completed(text: string) {
  const stream = [
    { type: 'response.output_text.delta', delta: text.slice(0, 3) },
    { type: 'response.output_text.delta', delta: text.slice(3) },
    { type: 'response.completed', response: { status: 'completed' } },
  ].map((x) => `event: ${x.type}\r\ndata: ${JSON.stringify(x)}\r\n\r\n`).join('');
  return new Response(new ReadableStream({
    start(controller) {
      const bytes = new TextEncoder().encode(stream);
      for (let i = 0; i < bytes.length; i += 11) controller.enqueue(bytes.subarray(i, i + 11));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream' } });
}

async function fixture(options: { enabled?: boolean; grant?: boolean; permitted?: boolean; incomplete?: boolean } = {}) {
  let timestamp = 100_000;
  const verify = vi.fn(async (_token: string, _audience: string, _nonce: string) => {});
  const upstream = vi.fn(async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    switch (String(input)) {
      case ISSUER + '/api/accounts/oauth/token':
        return Response.json({
          access_token: ACCESS, refresh_token: REFRESH, id_token: ID, token_type: 'Bearer', expires_in: 3600,
          scope: options.grant === false ? 'openid profile' : 'openid chatgpt.tokens.use.direct',
        });
      case API + '/models':
        return Response.json({ models: [
          { slug: 'gpt-6-luna', visibility: 'hidden' },
          { slug: options.permitted === false ? 'unsupported' : 'gpt-6.2-sol', visibility: 'list' },
        ] });
      case API + '/responses':
        return options.incomplete ? new Response(
          'data: {"type":"response.output_text.delta","delta":"partial"}\n\n',
          { headers: { 'Content-Type': 'text/event-stream' } },
        ) : completed('Test dialogue.');
      case ISSUER + '/api/accounts/oauth/revoke':
        return Response.json({});
      default:
        throw new Error(`Unexpected upstream destination ${String(input)} ${init?.method ?? 'GET'}`);
    }
  });
  type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;
  let handler: Handler | undefined;
  const plugin = zmaiovoSiwcPlugin({
    enabled: () => options.enabled !== false, fetch: upstream, hostId: async () => HOST_ID, now: () => timestamp, verify,
  });
  if (typeof plugin.configureServer !== 'function') throw new Error('Expected dev middleware.');
  plugin.configureServer({
    middlewares: { use: (base: string, fn: Handler) => {
      expect(base).toBe(PREFIX);
      handler = fn;
    } },
  } as unknown as ViteDevServer);
  const server = createServer((req, res) => {
    if (!req.url?.startsWith(PREFIX + '/') || !handler) { res.writeHead(404).end(); return; }
    req.url = req.url.slice(PREFIX.length);
    void handler(req, res).catch((error) => res.writeHead(500).end(String(error)));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  disposers.push(() => new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  }));
  const binding = server.address();
  if (typeof binding !== 'object' || !binding) throw new Error('Need a test socket.');
  const origin = `http://127.0.0.1:${binding.port}`;
  const request = (path: string, init?: RequestInit) => fetch(origin + PREFIX + path, { redirect: 'manual', ...init });
  const post = (path: string, body: object, cookie?: string, extra: Record<string, string> = {}) => request(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...extra },
    body: JSON.stringify(body),
  });
  let tokenCookie = '';
  function takeCookie(response: Response, prefix: string) {
    return response.headers.getSetCookie().find((value) => value.startsWith(prefix + '=')) ?? '';
  }
  async function start(cookie?: string) {
    const response = await post('/start', {}, cookie);
    expect(response.status).toBe(200);
    const details = await response.json() as { authorizeUrl: string };
    const auth = new URL(details.authorizeUrl);
    const pending = takeCookie(response, 'zmaiovo_siwc_pending');
    expect(pending).toMatch(/HttpOnly; SameSite=Lax/);
    const complete = async (overrides: Record<string, string | null> = {}) => {
      const q = new URLSearchParams({ state: auth.searchParams.get('state')!, code: 'mock-code', client_id: CLIENT, iss: ISSUER });
      for (const [key, value] of Object.entries(overrides)) {
        if (value === null) q.delete(key); else q.set(key, value);
      }
      const response = await request('/callback?' + q, {
        headers: { Cookie: pending.split(';')[0], 'Sec-Fetch-Site': 'cross-site' },
      });
      const issued = takeCookie(response, 'zmaiovo_siwc_session');
      if (issued) {
        expect(issued).toMatch(/HttpOnly; SameSite=Strict/);
        tokenCookie = issued.split(';')[0];
      }
      return response;
    };
    return { auth, complete };
  }
  return { origin, request, post, start, verify, upstream, advance: (ms: number) => { timestamp += ms; }, session: () => tokenCookie };
}

describe('Zmaiovo private Sign in with ChatGPT', () => {
  it('binds authorization to local state, validates the ID token, and calls only documented text inference', async () => {
    const f = await fixture();
    expect(await (await f.request('/status')).json()).toEqual({
      enabled: true, connected: false, model: null, signedIn: false, reason: null,
    });
    const attempt = await f.start();
    const auth = attempt.auth.searchParams;
    expect(attempt.auth.origin + attempt.auth.pathname).toBe(ISSUER + '/api/accounts/authorize');
    expect(auth.get('client_id')).toBe('dynamic_agent_client');
    expect(auth.get('agent_name_hint')).toBe('Zmaiovo');
    expect(auth.get('ext_agent_host_id')).toBe(HOST_ID);
    expect(auth.get('redirect_uri')).toBe(f.origin + PREFIX + '/callback');
    expect(auth.get('scope')?.split(' ')).toEqual(expect.arrayContaining(['openid', 'offline_access', 'resource.invoke', 'chatgpt.tokens.use.direct']));
    expect(auth.get('resource')).toBe(API);
    expect(auth.get('code_challenge_method')).toBe('S256');
    const denied = await attempt.complete({ state: 'bad-state' });
    expect(denied.status).toBe(400);
    expect(f.upstream).not.toHaveBeenCalled();
    const callback = await attempt.complete();
    expect(callback.status).toBe(303);
    expect(callback.headers.get('referrer-policy')).toBe('no-referrer');
    const ticket = callback.headers.get('location')?.slice(PREFIX.length);
    expect(ticket).toMatch(/^\/result\?ticket=/);
    const resultPage = await f.request(ticket!);
    expect(await resultPage.text()).toContain('ChatGPT is connected for text dialogue.');
    expect(f.verify).toHaveBeenCalledWith(ID, CLIENT, auth.get('nonce'));
    const exchange = f.upstream.mock.calls[0][1]?.body as URLSearchParams;
    expect(exchange.get('client_id')).toBe(CLIENT);
    expect(exchange.get('redirect_uri')).toBe(auth.get('redirect_uri'));
    expect(exchange.get('resource')).toBe(API);
    expect(createHash('sha256').update(exchange.get('code_verifier')!).digest('base64url')).toBe(auth.get('code_challenge'));
    expect((await attempt.complete()).status).toBe(400);
    const status = await f.request('/status', { headers: { Cookie: f.session() } });
    expect(await status.json()).toEqual({ enabled: true, connected: true, model: 'gpt-6.2-sol', signedIn: true, reason: null });

    const response = await f.post('/dialogue/chat/completions', {
      model: 'gpt-6.2-sol', messages: [{ role: 'system', content: 'Reply briefly.' }, { role: 'user', content: 'Is the well dry?' }],
    }, f.session());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ choices: [{ message: { role: 'assistant', content: 'Test dialogue.' } }] });
    const [endpoint, options] = f.upstream.mock.calls.find(([url]) => url === API + '/responses')!;
    expect(endpoint).toBe(API + '/responses');
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer ' + ACCESS);
    expect(JSON.parse(String(options?.body))).toEqual({
      model: 'gpt-6.2-sol', input: [{ role: 'user', content: 'Is the well dry?' }], instructions: 'Reply briefly.',
      store: false, stream: true, max_output_tokens: 1024,
    });
    const streaming = await f.post('/dialogue', {
      model: 'gpt-6.2-sol', stream: true, messages: [{ role: 'user', content: 'Is the well dry?' }],
    }, f.session());
    expect(streaming.headers.get('content-type')).toContain('text/event-stream');
    expect(await streaming.text()).toContain('"content":"Test dialogue."');
  });

  it('blocks foreign origin, Host, forwarding, wrong model, expired sessions, and unsafe requests', async () => {
    const f = await fixture();
    expect((await f.post('/start', {}, undefined, { Origin: 'https://different.example' })).status).toBe(403);
    const wrongHost = await new Promise<number | undefined>((resolve, reject) => {
      const req = nodeRequest(f.origin + PREFIX + '/status', { headers: { Host: '127.0.0.1:8' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
    expect(wrongHost).toBe(403);
    expect((await f.request('/status', { headers: { 'X-Forwarded-Host': 'different.example' } })).status).toBe(403);
    expect((await f.request('/status', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403);
    const attempt = await f.start();
    expect((await attempt.complete({ state: attempt.auth.searchParams.get('state'), iss: 'https://different.example' })).status).toBe(400);
    expect((await attempt.complete()).status).toBe(303);
    expect((await f.post('/dialogue', { model: 'anything', messages: [{ role: 'user', content: 'Hello' }] }, f.session())).status).toBe(400);
    expect((await f.post('/dialogue', { model: 'gpt-6.2-sol', messages: [{ role: 'system', content: 'hello' }] }, f.session())).status).toBe(400);
    expect((await f.post('/dialogue', { data: 'x'.repeat(49 * 1024) }, f.session())).status).toBe(400);
    expect((await f.post('/dialogue', {}, undefined)).status).toBe(401);
    f.advance(3_600_001);
    expect((await f.post('/dialogue', {}, f.session())).status).toBe(401);
    expect(f.upstream.mock.calls.every(([target]) => target !== API + '/responses')).toBe(true);
  });

  it('does not connect without granted plan usage and refuses a partial stream', async () => {
    for (const options of [{ grant: false }, { permitted: false }, { incomplete: true }]) {
      const f = await fixture(options);
      const attempt = await f.start();
      await attempt.complete();
      const status = await (await f.request('/status', { headers: { Cookie: f.session() } })).json() as { connected: boolean };
      expect(status.connected).toBe(options.incomplete === true);
      const response = await f.post('/dialogue', {
        model: 'gpt-6.2-sol', messages: [{ role: 'user', content: 'Is the well dry?' }],
      }, f.session());
      expect(response.status).toBe(options.incomplete ? 502 : 401);
      expect(await response.text()).not.toContain('partial');
    }
  });

  it('uses the issued client for same-session reauthorization and revokes on disconnect', async () => {
    const f = await fixture();
    const attempt = await f.start();
    await attempt.complete();
    const renewed = await f.start(f.session());
    expect(renewed.auth.searchParams.get('client_id')).toBe(CLIENT);
    expect(renewed.auth.searchParams.has('agent_name_hint')).toBe(false);
    expect((await renewed.complete({ client_id: null })).status).toBe(303);
    expect((await f.post('/disconnect', {}, f.session())).status).toBe(200);
    await vi.waitFor(() => {
      expect(f.upstream.mock.calls.some(([url, req]) => url === ISSUER + '/api/accounts/oauth/revoke'
        && (req?.body as URLSearchParams)?.get('token') === REFRESH)).toBe(true);
    });
    expect((await f.post('/dialogue', {}, f.session())).status).toBe(401);
    const disabled = await fixture({ enabled: false });
    expect((await disabled.request('/status')).status).toBe(404);
  });
});
