import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { Plugin } from 'vite';

const PREFIX = '/__zmaiovo_siwc';
const ISSUER = 'https://auth.openai.com';
const AUTHORIZE = `${ISSUER}/api/accounts/authorize`;
const TOKEN = `${ISSUER}/api/accounts/oauth/token`;
const REVOKE = `${ISSUER}/api/accounts/oauth/revoke`;
const RESOURCE = 'https://api.openai.com/v1';
const DIRECT = 'chatgpt.tokens.use.direct';
const SCOPES = `openid profile email offline_access resource.invoke ${DIRECT}`;
const MODEL_ALLOWLIST = ['gpt-6-luna', 'gpt-6.1-sol', 'gpt-6.2-sol', 'gpt-6.3-astra'] as const;
const PENDING_COOKIE = 'zmaiovo_siwc_pending';
const SESSION_COOKIE = 'zmaiovo_siwc_session';
const MAX_BODY = 48 * 1024;
const MAX_OAUTH_RESPONSE = 192 * 1024;
const MAX_INFERENCE_RESPONSE = 512 * 1024;
const PENDING_MS = 5 * 60_000;
const SESSION_MS = 60 * 60_000;
const id = () => randomBytes(32).toString('base64url');
const JWKS = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`), { timeoutDuration: 8_000 });

type Message = { role: 'system' | 'user' | 'assistant'; content: string };
type Pending = {
  origin: string; state: string; nonce: string; verifier: string; redirectUri: string; expires: number;
  issuedClient?: string; previous?: string; exchanging?: boolean;
};
type Outcome = { host: string; note: string; expires: number; ok: boolean };
type Session = {
  origin: string; access: string | null; refresh: string | null; client: string;
  model: string | null; reason: string | null; expires: number; busy?: AbortController;
};
type Dependencies = {
  enabled?: () => boolean;
  hostId?: () => Promise<string>;
  now?: () => number;
  fetch?: typeof fetch;
  verify?: (token: string, client: string, nonce: string) => Promise<void>;
};

function object(input: unknown): Record<string, unknown> | null {
  return input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : null;
}

function sharedHeaders(res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
}

function json(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(value));
}

function loopbackOrigin(req: IncomingMessage) {
  const port = req.socket.localPort;
  if (!port || req.headers.host !== `127.0.0.1:${port}`) return null;
  if (!['127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    || !['127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.localAddress ?? '')
    || Object.keys(req.headers).some((name) => name === 'forwarded' || name.startsWith('x-forwarded-'))) return null;
  return `http://127.0.0.1:${port}`;
}

function browserCookie(name: string, value: string, ttl: number, sameSite: 'Lax' | 'Strict') {
  return `${name}=${value}; Path=${PREFIX}; HttpOnly; SameSite=${sameSite}; Max-Age=${Math.max(0, Math.floor(ttl / 1000))}`;
}

function getCookie(req: IncomingMessage, name: string) {
  const all = (req.headers.cookie ?? '').split(';').map((value) => value.trim());
  const candidates = all.filter((value) => value.startsWith(name + '='));
  if (candidates.length !== 1) return '';
  const value = candidates[0].slice(name.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : '';
}

function sameState(actual: string | null, expected: string) {
  return !!actual && actual.length === expected.length && /^[A-Za-z0-9_-]+$/.test(actual)
    && timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

/** Stable installation ID only. No account identifiers or reusable credentials touch disk. */
let host: Promise<string> | undefined;
function diskHostId() {
  host ??= (async () => {
    const dir = join(homedir(), '.zmaiovo');
    const file = join(dir, 'chatgpt-host-id');
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const candidate = `urn:uuid:${randomUUID()}`;
    try { await fs.writeFile(file, candidate + '\n', { mode: 0o600, flag: 'wx' }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
    const info = await fs.lstat(file);
    if (!info.isFile() || info.size > 128) throw new Error('Invalid local host identity file.');
    const value = (await fs.readFile(file, 'utf8')).trim();
    if (!/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)) {
      throw new Error('Invalid local host identity.');
    }
    return value;
  })().catch((error) => {
    host = undefined;
    throw error;
  });
  return host;
}

async function verifyIdentity(token: string, client: string, nonce: string): Promise<void> {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: ISSUER, audience: client, algorithms: ['RS256'], requiredClaims: ['sub', 'iat', 'exp', 'nonce'],
  });
  if (typeof payload.sub !== 'string' || !payload.sub || payload.nonce !== nonce
    || ((Array.isArray(payload.aud) && payload.aud.length > 1) || payload.azp !== undefined) && payload.azp !== client) {
    throw new Error('Invalid signed-in identity.');
  }
}

async function readRequest(req: IncomingMessage) {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (!Number.isFinite(declared) || declared > MAX_BODY) { req.resume(); return null; }
  const timer = setTimeout(() => req.destroy(), 8_000);
  timer.unref();
  try {
    const parts: Buffer[] = [];
    let count = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      const bytes = Buffer.from(chunk);
      count += bytes.length;
      if (count > MAX_BODY) { req.resume(); return null; }
      parts.push(bytes);
    }
    return object(JSON.parse(Buffer.concat(parts).toString('utf8')));
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function boundedJson(response: Response) {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_OAUTH_RESPONSE) throw new Error('Oversized upstream OAuth result.');
      raw += decoder.decode(value, { stream: true });
    }
    return object(JSON.parse(raw + decoder.decode()));
  } finally { void reader.cancel().catch(() => {}); reader.releaseLock(); }
}

function toMessages(value: unknown): Message[] | null {
  if (!Array.isArray(value) || !value.length || value.length > 36) return null;
  const messages: Message[] = [];
  let total = 0;
  for (const item of value) {
    const raw = object(item);
    if (!raw || (raw.role !== 'user' && raw.role !== 'assistant' && raw.role !== 'system')
      || typeof raw.content !== 'string' || !raw.content.trim() || raw.content.length > 20_000) return null;
    total += raw.content.length;
    if (total > 32_000) return null;
    messages.push({ role: raw.role, content: raw.content });
  }
  return messages.some((item) => item.role === 'user') ? messages : null;
}

async function completedResponse(response: Response) {
  if (!response.body || !response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream')) {
    throw new Error('Expected streamed village inference.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let buffer = '';
  let total = 0;
  let eventLines: string[] = [];
  let finished = false;
  function parseEvent() {
    if (!eventLines.length) return;
    const event = object(JSON.parse(eventLines.join('\n')));
    eventLines = [];
    if (event?.type === 'response.output_text.delta' && typeof event.delta === 'string') text += event.delta;
    else if (event?.type === 'response.completed') {
      if (object(event.response)?.status !== 'completed') throw new Error('Response did not complete.');
      finished = true;
    } else if (event?.type === 'error' || event?.type === 'response.failed' || event?.type === 'response.incomplete') {
      throw new Error('Village reply did not complete.');
    }
    if (text.length > 12_000) throw new Error('Oversized village reply.');
  }
  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_INFERENCE_RESPONSE) throw new Error('Oversized upstream inference.');
      buffer += decoder.decode(value, { stream: true });
      for (;;) {
        const n = buffer.indexOf('\n');
        if (n < 0 || finished) break;
        const line = buffer.slice(0, n).replace(/\r$/, '');
        buffer = buffer.slice(n + 1);
        if (!line) parseEvent();
        else if (line.startsWith('data:')) eventLines.push(line.slice(5).trimStart());
      }
    }
    if (!finished || !text.trim()) throw new Error('No completed village reply.');
    return text.trim();
  } finally { void reader.cancel().catch(() => {}); reader.releaseLock(); }
}

function sendCompletion(res: ServerResponse, model: string, message: string, stream: boolean) {
  const id = `chatcmpl-${randomUUID()}`;
  const created = Math.floor(Date.now() / 1000);
  if (!stream) return json(res, 200, {
    id, object: 'chat.completion', created, model,
    choices: [{ index: 0, message: { role: 'assistant', content: message }, finish_reason: 'stop' }],
  });
  // Release text only after confirmed upstream completion, even for the existing streaming adapter.
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  const base = { id, object: 'chat.completion.chunk', created, model };
  res.end(
    `data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: { role: 'assistant', content: message }, finish_reason: null }] })}\n\n`
    + `data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`,
  );
}

/** Dev-only private desktop pilot. No public, LAN or preview routes. */
export function zmaiovoSiwcPlugin(deps: Dependencies = {}): Plugin {
  const enabled = deps.enabled ?? (() => process.env.ZMAIOVO_SIWC === '1');
  const now = deps.now ?? Date.now;
  const upstream = deps.fetch ?? fetch;
  const verify = deps.verify ?? verifyIdentity;
  const hostId = deps.hostId ?? diskHostId;
  const pending = new Map<string, Pending>();
  const sessions = new Map<string, Session>();
  const outcomes = new Map<string, Outcome>();
  let requests = 0;
  let latestRequests: number[] = [];
  let active = 0;
  let starts: number[] = [];

  async function revoke(client: string, token: string | null) {
    if (!token) return;
    try {
      const response = await upstream(REVOKE, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6_000),
        body: new URLSearchParams({ client_id: client, token, token_type_hint: 'refresh_token' }),
      });
      void response.body?.cancel().catch(() => {});
    } catch { /* local logout always ends local access */ }
  }

  async function accountModel(access: string) {
    const response = await upstream(`${RESOURCE}/models`, {
      headers: { Authorization: `Bearer ${access}` }, redirect: 'error', signal: AbortSignal.timeout(9_000),
    });
    if (!response.ok) { void response.body?.cancel().catch(() => {}); return null; }
    const catalog = (await boundedJson(response))?.models;
    if (!Array.isArray(catalog)) return null;
    const visible = new Set(catalog.map(object).filter((m) => m?.visibility === 'list').map((m) => m?.slug));
    return MODEL_ALLOWLIST.find((model) => visible.has(model)) ?? null;
  }

  function redirectResult(res: ServerResponse, origin: string, ok: boolean, note: string, cookies: string[]) {
    const result = id();
    outcomes.set(result, { host: origin, ok, note, expires: now() + 30_000 });
    res.statusCode = 303;
    res.setHeader('Set-Cookie', cookies);
    res.setHeader('Location', `${PREFIX}/result?ticket=${result}`);
    res.end();
  }

  function resultPage(res: ServerResponse, outcome?: Outcome) {
    const note = outcome?.note ?? 'This sign-in result has expired. Return to Zmaiovo and try again.';
    res.statusCode = outcome?.ok ? 200 : 400;
    res.setHeader('Content-Security-Policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Zmaiovo sign-in</title><h1>Zmaiovo</h1><p>${note}</p><p>You can close this tab and return to the village.</p></html>`);
  }

  return {
    name: 'zmaiovo-siwc-loopback',
    configureServer(server) {
      server.middlewares.use(PREFIX, async (req, res) => {
        sharedHeaders(res);
        const origin = loopbackOrigin(req);
        if (!origin) return json(res, 403, { error: 'ChatGPT is only offered on the private 127.0.0.1 development app.' });
        if (!enabled()) return json(res, 404, { enabled: false, error: 'The local ChatGPT pilot is disabled.' });
        let url: URL;
        try { url = new URL(req.url ?? '/', origin); }
        catch { return json(res, 400, { error: 'Invalid local route.' }); }
        if (url.origin !== origin) return json(res, 403, { error: 'Invalid local route.' });
        const path = url.pathname;
        const when = now();
        for (const [key, attempt] of pending) if (attempt.expires <= when) pending.delete(key);
        for (const [key, outcome] of outcomes) if (outcome.expires <= when) outcomes.delete(key);
        for (const [key, session] of sessions) if (session.expires <= when) {
          session.busy?.abort();
          sessions.delete(key);
        }

        const sessionId = getCookie(req, SESSION_COOKIE);
        const existing = sessions.get(sessionId);
        const current = existing?.origin === origin ? existing : undefined;

        // The only cross-site navigation is an OAuth callback; the initiating Lax cookie
        // plus a single, expiring, unpredictable state bind it to this browser and port.
        if (req.method === 'GET' && path === '/callback') {
          const key = getCookie(req, PENDING_COOKIE);
          const attempt = pending.get(key);
          const one = (name: string) => {
            const values = url.searchParams.getAll(name);
            return values.length === 1 ? values[0] : null;
          };
          if (!attempt || attempt.exchanging || attempt.origin !== origin || !sameState(one('state'), attempt.state)
            || (url.searchParams.has('iss') && one('iss') !== ISSUER)) {
            return resultPage(res);
          }
          attempt.exchanging = true;
          const cleanupCookie = browserCookie(PENDING_COOKIE, '', 0, 'Lax');
          const deny = (note: string) => {
            // A newer start or local sign-out may have invalidated this callback.
            if (pending.get(key) !== attempt) return resultPage(res);
            pending.delete(key);
            return redirectResult(res, origin, false, note, [cleanupCookie]);
          };
          if (url.searchParams.has('error')) return deny('Sign-in was not approved. No ChatGPT plan usage was started.');
          const returnedClient = one('client_id');
          const client = returnedClient ?? attempt.issuedClient;
          const code = one('code');
          if (!client || !/^oaiapp_[A-Za-z0-9_-]{5,256}$/.test(client)
            || (url.searchParams.has('client_id') && !returnedClient)
            || (attempt.issuedClient && client !== attempt.issuedClient)
            || !code || code.length > 4096) {
            return deny('OpenAI did not return a complete registration. Try signing in again.');
          }
          try {
            const tokenResponse = await upstream(TOKEN, {
              method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
              body: new URLSearchParams({
                grant_type: 'authorization_code', client_id: client, code, code_verifier: attempt.verifier,
                redirect_uri: attempt.redirectUri, resource: RESOURCE,
              }),
            });
            if (!tokenResponse.ok) { void tokenResponse.body?.cancel().catch(() => {}); throw new Error('Exchange rejected.'); }
            const auth = await boundedJson(tokenResponse);
            if (typeof auth?.id_token !== 'string') throw new Error('Missing identity token.');
            await verify(auth.id_token, client, attempt.nonce);
            const granted = typeof auth.scope === 'string' && auth.scope.split(/\s+/).includes(DIRECT);
            const access = granted && typeof auth.token_type === 'string' && auth.token_type.toLowerCase() === 'bearer'
              && typeof auth.access_token === 'string' && auth.access_token.length > 0 ? auth.access_token : null;
            const refresh = typeof auth.refresh_token === 'string' && auth.refresh_token.length > 0 ? auth.refresh_token : null;
            const ttl = typeof auth.expires_in === 'number' && Number.isFinite(auth.expires_in)
              ? Math.min(SESSION_MS, Math.floor(auth.expires_in * 1000)) : 0;
            if (access && ttl < 1000) throw new Error('Invalid token lifetime.');
            // Do not retain or reuse either credential after this local browser session expires.
            const model = access ? await accountModel(access).catch(() => null) : null;
            const reason = !access ? 'This account did not grant ChatGPT plan usage.' :
              !model ? 'No supported dialogue model was available for this ChatGPT account.' : null;
            if (pending.get(key) !== attempt || attempt.expires <= now()) {
              void revoke(client, refresh);
              return resultPage(res);
            }
            const previous = attempt.previous ? sessions.get(attempt.previous) : undefined;
            if (sessions.size >= 8 && !previous) {
              void revoke(client, refresh);
              return deny('Too many local sessions. Close an existing session and try again.');
            }
            if (previous && previous.origin === origin) {
              previous.busy?.abort();
              sessions.delete(attempt.previous!);
              void revoke(previous.client, previous.refresh);
            }
            pending.delete(key);
            const next = id();
            const maxAge = access ? ttl : PENDING_MS;
            sessions.set(next, { origin, access, refresh, client, model, reason, expires: now() + maxAge });
            return redirectResult(res, origin, !reason, reason ?? 'ChatGPT is connected for text dialogue.', [
              cleanupCookie, browserCookie(SESSION_COOKIE, next, maxAge, 'Strict'),
            ]);
          } catch { return deny('ChatGPT sign-in could not be verified. No local session was added. Try again.'); }
        }

        if (req.method === 'GET' && path === '/result') {
          const key = url.searchParams.get('ticket') ?? '';
          const outcome = outcomes.get(key);
          if (outcome?.host === origin) { outcomes.delete(key); return resultPage(res, outcome); }
          return resultPage(res);
        }
        if (req.headers['sec-fetch-site'] === 'cross-site'
          || (req.headers.origin !== undefined && req.headers.origin !== origin)) {
          return json(res, 403, { error: 'Expected a local same-origin request.' });
        }
        if (req.method === 'GET' && path === '/status') return json(res, 200, {
          enabled: true, connected: Boolean(current?.access && current.model), model: current?.model ?? null,
          signedIn: Boolean(current), reason: current?.reason ?? null,
        });
        if (req.method !== 'POST' || !['/start', '/disconnect', '/dialogue', '/dialogue/chat/completions'].includes(path)) {
          return json(res, 404, { error: 'Not found.' });
        }
        if (req.headers.origin !== origin || req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
          return json(res, 403, { error: 'Expected a local same-origin JSON request.' });
        }

        const data = await readRequest(req);
        if (!data) return json(res, 400, { error: 'Expected a JSON object under 48 KB.' });
        if (path === '/start') {
          starts = starts.filter((t) => when - t < 60_000);
          if (pending.size >= 8 || starts.length >= 5) return json(res, 429, { error: 'Too many sign-in attempts. Try again in a minute.' });
          starts.push(when);
          try {
            const installation = await hostId();
            const key = id();
            const state = id();
            const nonce = id();
            const verifier = id();
            const redirectUri = `${origin}${PREFIX}/callback`;
            const issuedClient = data.newProfile === true ? undefined : current?.client;
            const url = new URL(AUTHORIZE);
            url.search = new URLSearchParams({
              client_id: issuedClient ?? 'dynamic_agent_client',
              ...(!issuedClient ? { agent_name_hint: 'Zmaiovo' } : {}), ext_agent_host_id: installation,
              response_type: 'code', redirect_uri: redirectUri, scope: SCOPES, resource: RESOURCE, state, nonce,
              code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
            }).toString();
            const oldKey = getCookie(req, PENDING_COOKIE);
            if (pending.get(oldKey)?.origin === origin) pending.delete(oldKey);
            pending.set(key, {
              origin, state, nonce, verifier, redirectUri, expires: now() + PENDING_MS, issuedClient,
              previous: current ? sessionId : undefined,
            });
            res.setHeader('Set-Cookie', browserCookie(PENDING_COOKIE, key, PENDING_MS, 'Lax'));
            return json(res, 200, { authorizeUrl: url.toString() });
          } catch { return json(res, 503, { error: 'Could not prepare the private ChatGPT sign-in.' }); }
        }
        if (path === '/disconnect') {
          if (current) {
            current.busy?.abort();
            sessions.delete(sessionId);
            void revoke(current.client, current.refresh);
          }
          const outstanding = getCookie(req, PENDING_COOKIE);
          if (pending.get(outstanding)?.origin === origin) pending.delete(outstanding);
          res.setHeader('Set-Cookie', [
            browserCookie(SESSION_COOKIE, '', 0, 'Strict'), browserCookie(PENDING_COOKIE, '', 0, 'Lax'),
          ]);
          return json(res, 200, { connected: false });
        }

        if (!current?.access || !current.model || current.expires <= now()) {
          return json(res, 401, { error: 'Sign in to ChatGPT and enable plan usage first.' });
        }
        const messages = toMessages(data.messages);
        if (!messages || data.model !== current.model) return json(res, 400, { error: 'Expected text for the connected village dialogue model.' });
        latestRequests = latestRequests.filter((t) => when - t < 60_000);
        if (active >= 2 || current.busy || requests >= 25 || latestRequests.length >= 8) {
          return json(res, 429, { error: 'The local ChatGPT pilot reached its request limit or is busy.' });
        }
        active++;
        requests++;
        latestRequests.push(when);
        const controller = new AbortController();
        current.busy = controller;
        const close = () => controller.abort();
        res.once('close', close);
        try {
          const instructions = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
          const response = await upstream(`${RESOURCE}/responses`, {
            method: 'POST', headers: { Authorization: `Bearer ${current.access}`, 'Content-Type': 'application/json' },
            redirect: 'error', signal: AbortSignal.any([AbortSignal.timeout(35_000), controller.signal]),
            body: JSON.stringify({
              model: current.model, input: messages.filter((m) => m.role !== 'system'),
              ...(instructions ? { instructions } : {}), store: false, stream: true, max_output_tokens: 1024,
            }),
          });
          if (!response.ok) {
            void response.body?.cancel().catch(() => {});
            if (response.status === 401 || response.status === 403) {
              current.access = null; current.model = null;
              current.reason = 'The ChatGPT connection needs to be authorized again.';
              return json(res, 401, { error: current.reason });
            }
            if (response.status === 429) return json(res, 429, { error: 'ChatGPT plan usage is temporarily limited.' });
            return json(res, 502, { error: 'The ChatGPT plan did not return a village reply.' });
          }
          const text = await completedResponse(response);
          if (!res.destroyed) return sendCompletion(res, current.model, text, data.stream === true);
        } catch {
          if (!res.destroyed) return json(res, 502, { error: 'The ChatGPT dialogue request did not complete.' });
        } finally {
          res.off('close', close);
          current.busy = undefined;
          active--;
        }
      });
    },
  };
}
