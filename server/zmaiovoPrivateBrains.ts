import type { IncomingMessage, ServerResponse } from 'node:http';
import { openAIModels } from '../src/app/openAIModels';
import type { Plugin } from 'vite';

const PREFIX = '/__zmaiovo_brains';
const MAX_REQUEST = 48 * 1024;
const MAX_RESPONSE = 256 * 1024;
const MODELS = /^[a-z0-9][a-z0-9_.:/-]{0,127}$/i;
const HOST = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::[0-9]{1,5})?$/;
const LOCAL_PEERS = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);
type Environment = Readonly<Record<string, string | undefined>>;
type ProviderId = 'pratt' | 'ollama' | 'openrouter' | 'openai' | 'nim';
type Message = { role: 'system' | 'user' | 'assistant'; content: string };
type Profile = {
  id: ProviderId;
  label: string;
  model: string | null;
  available: boolean;
  endpoint: string;
  key?: string;
};

function configuredModel(value?: string): string | null {
  const clean = value?.trim() ?? '';
  return MODELS.test(clean) && !clean.includes('..') && !clean.endsWith('/') ? clean : null;
}

function profiles(env: Environment): Profile[] {
  const pratt = env.PRATT_LLM_API_KEY?.trim();
  const openAI = env.ZMAIOVO_OPENAI_API_KEY?.trim();
  const openRouter = env.OPENROUTER_API_KEY?.trim();
  const nvidia = env.NVIDIA_NIM_API_KEY?.trim() || env.NVIDIA_API_KEY?.trim();
  const openRouterModel = configuredModel(env.ZMAIOVO_OPENROUTER_MODEL);
  const nvidiaModel = configuredModel(env.ZMAIOVO_NIM_MODEL);
  return [
    {
      id: 'pratt', label: 'PrattLLM', model: 'pratt-qwen', available: Boolean(pratt),
      endpoint: 'https://llm.pratt.edu/v1/chat/completions', key: pratt,
    },
    {
      id: 'ollama', label: 'Ollama (this Mac)', model: 'lfm3-1.7b-pi:latest',
      available: env.ZMAIOVO_ENABLE_OLLAMA === '1' || env.ZMAIOVO_DIALOGUE === 'ollama',
      endpoint: 'http://127.0.0.1:11434/v1/chat/completions',
    },
    {
      id: 'openrouter', label: 'OpenRouter', model: openRouterModel, available: Boolean(openRouter && openRouterModel),
      endpoint: 'https://openrouter.ai/api/v1/chat/completions', key: openRouter,
    },
    {
      id: 'openai', label: 'OpenAI', model: 'gpt-4.1-mini', available: Boolean(openAI),
      endpoint: 'https://api.openai.com/v1/chat/completions', key: openAI,
    },
    {
      id: 'nim', label: 'NVIDIA NIM', model: nvidiaModel, available: Boolean(nvidia && nvidiaModel),
      endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', key: nvidia,
    },
  ];
}

function json(res: ServerResponse, status: number, value: unknown) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(value));
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const timer = setTimeout(() => {
      fail(new Error('request timed out'));
      req.resume();
    }, 5_000);
    const clean = () => {
      clearTimeout(timer);
      req.off('data', data);
      req.off('end', done);
      req.off('error', fail);
      req.off('aborted', fail);
    };
    const fail = (error?: unknown) => {
      clean();
      reject(error);
    };
    const done = () => {
      clean();
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (error) { reject(error); }
    };
    const data = (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_REQUEST) {
        fail(new Error('request too large'));
        req.resume();
      } else chunks.push(chunk);
    };
    req.on('data', data);
    req.once('end', done);
    req.once('error', fail);
    req.once('aborted', fail);
  });
}

async function readUpstreamJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('missing response');
  const buffers: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.length;
      if (size > MAX_RESPONSE) {
        await reader.cancel();
        throw new Error('response too large');
      }
      buffers.push(next.value);
    }
    return JSON.parse(Buffer.concat(buffers).toString('utf8'));
  } finally {
    reader.releaseLock();
  }
}

function textMessages(input: unknown): Message[] | undefined {
  if (!Array.isArray(input) || input.length < 1 || input.length > 24) return;
  const messages: Message[] = [];
  for (const value of input) {
    if (!value || typeof value !== 'object') return;
    const { role, content } = value as Record<string, unknown>;
    if (role !== 'system' && role !== 'assistant' && role !== 'user') return;
    if (typeof content !== 'string' || !content.trim() || content.length > 16_000) return;
    messages.push({ role, content });
  }
  return messages[messages.length - 1]?.role === 'user' ? messages : undefined;
}

/** Some NIM chat templates require exactly one leading system message and alternating text roles. */
function nimMessages(input: Message[]): Message[] {
  const messages: Message[] = [];
  const system = input.filter((message) => message.role === 'system').map((message) => message.content).join('\n\n');
  if (system) messages.push({ role: 'system', content: system });
  for (const message of input) {
    if (message.role === 'system') continue;
    const previous = messages[messages.length - 1];
    if (previous?.role === message.role) previous.content += '\n\n' + message.content;
    else if (!messages.some((entry) => entry.role === 'user') && message.role === 'assistant') {
      messages.push({ role: 'user', content: 'Earlier in this village conversation:' }, { ...message });
    } else messages.push({ ...message });
  }
  return messages;
}

function replyContent(response: unknown): string | undefined {
  if (!response || typeof response !== 'object') return;
  const choices = (response as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return;
  const text = choices[0]?.message?.content;
  return typeof text === 'string' && text.trim() ? text.trim().slice(0, 12_000) : undefined;
}

/** This serves only Vite dev on a loopback socket, never Vite preview or GitHub Pages. */
export function zmaiovoPrivateBrainsPlugin(env: Environment): Plugin {
  const allProfiles = profiles(env);
  const budgets = new Map<ProviderId, { total: number; recent: number[]; busy: boolean }>();
  return {
    name: 'zmaiovo-private-brains',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(PREFIX, (req, res) => {
        void (async () => {
          const host = req.headers.host ?? '';
          if (!HOST.test(host) || !LOCAL_PEERS.has(req.socket.remoteAddress ?? '') ||
              req.headers.forwarded || req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'] ||
              (req.headers.origin && req.headers.origin !== `http://${host}`) ||
              req.headers['sec-fetch-site'] === 'cross-site') {
            return json(res, 403, { error: 'This endpoint is only available in the local developer browser.' });
          }

          const path = req.url;
          if (path === '/status' && req.method === 'GET') {
            return json(res, 200, { providers: allProfiles.map(({ id, label, model, available }) => ({ id, label, model, available })) });
          }

          const match = /^\/(pratt|ollama|openrouter|openai|nim)\/chat\/completions$/.exec(path ?? '');
          if (!match || req.method !== 'POST') return json(res, 404, { error: 'Not found.' });
          if (req.headers.origin !== `http://${host}` || req.headers['content-type']?.split(';')[0] !== 'application/json') {
            return json(res, 403, { error: 'Expected a same-origin JSON request.' });
          }
          const profile = allProfiles.find(({ id }) => id === match[1]);
          if (!profile?.available || !profile.model) return json(res, 503, { error: 'This brain is not configured.' });
          if (Number(req.headers['content-length']) > MAX_REQUEST) return json(res, 413, { error: 'Text request is too large.' });

          let data: Record<string, unknown>;
          try {
            const parsed = await readJson(req);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
            data = parsed as Record<string, unknown>;
          } catch {
            return json(res, 400, { error: 'Expected a JSON object under 48 KB.' });
          }
          const messages = textMessages(data.messages);
          const model = profile.id === 'openai' ? openAIModels.find(m => m.id === data.model)?.id : profile.model;
          if (!model || data.model !== model || !messages) {
            return json(res, 400, { error: 'Use the configured model and a text conversation ending in a visitor message.' });
          }

          const now = Date.now();
          const budget = budgets.get(profile.id) ?? { total: 0, recent: [], busy: false };
          budgets.set(profile.id, budget);
          budget.recent = budget.recent.filter((when) => now - when < 60_000);
          if (budget.busy || budget.recent.length >= 10 || budget.total >= 30) {
            return json(res, 429, { error: 'This local comparison’s request limit was reached.' });
          }
          budget.total++;
          budget.recent.push(now);
          budget.busy = true;

          try {
            const requested = data.max_tokens ?? data.max_completion_tokens;
            const cap = typeof requested === 'number' && Number.isFinite(requested)
              ? Math.max(32, Math.min(512, Math.round(requested))) : 160;
            // Some hosted reasoning models need room to think before producing a spoken line.
            const maxTokens = profile.id === 'pratt' ? 512 : profile.id === 'nim' ? Math.max(cap, 360) : cap;
            const upstream = await fetch(profile.endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept-Encoding': 'identity',
                ...(profile.key ? { Authorization: `Bearer ${profile.key}` } : {}),
              },
              signal: AbortSignal.timeout(25_000),
              redirect: 'error',
              body: JSON.stringify({
                model,
                messages: profile.id === 'nim' ? nimMessages(messages) : messages,
                stream: false,
                ...(profile.id === 'openai' && model.startsWith('gpt-6')
                  ? { max_completion_tokens: 2048, reasoning_effort: 'low', store: false }
                  : { max_tokens: maxTokens, temperature: profile.id === 'ollama' ? 0.2 : 0.5 }),
                ...(profile.id === 'ollama' ? { reasoning_effort: 'none' } : {}),
              }),
            });
            if (!upstream.ok) {
              // Do not forward an upstream error body, which may include secrets or request metadata.
              void upstream.body?.cancel().catch(() => {});
              return json(res, 502, { error: `${profile.label} returned HTTP ${upstream.status}.` });
            }
            const text = replyContent(await readUpstreamJson(upstream));
            if (!text) return json(res, 502, { error: `${profile.label} did not return a spoken reply.` });
            return json(res, 200, { choices: [{ message: { role: 'assistant', content: text } }] });
          } catch {
            return json(res, 502, { error: `${profile.label} didn’t return a usable reply.` });
          } finally {
            budget.busy = false;
          }
        })().catch(() => json(res, 500, { error: 'The local comparison route failed.' }));
      });
    },
  };
}
