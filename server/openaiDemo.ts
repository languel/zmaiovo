import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { dialogueProfile } from './dialogueProfile';
import { LIVE_MODEL, VILLAGE_BRAIN_MODEL, buildLiveSession } from '../src/ai/openaiDemoConfig';

const PREFIX = '/__seloai_openai';
const MAX_BODY_BYTES = 64 * 1024;
const OFFICIAL = 'https://api.openai.com/v1';

function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

function loopback(req: IncomingMessage): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.host ?? '')
    && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    && !req.headers.forwarded && !req.headers['x-forwarded-for'];
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += data.length;
    if (bytes > MAX_BODY_BYTES) {
      req.resume();
      throw new Error('request too large');
    }
    chunks.push(data);
  }
  const out: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!out || Array.isArray(out) || typeof out !== 'object') throw new Error('invalid request');
  return out as Record<string, unknown>;
}

function chatMessages(value: unknown) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 40) return null;
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [];
  for (const message of value) {
    if (!message || typeof message.content !== 'string' || message.content.length > 24_000) return null;
    const { role, content } = message;
    if (role !== 'system' && role !== 'user' && role !== 'assistant') return null;
    messages.push({ role, content });
  }
  return messages;
}

export function demoBudget(maxTotal: number, maxPerMinute: number) {
  let used = 0;
  let recent: number[] = [];
  return (now = Date.now()) => {
    recent = recent.filter((attempt) => now - attempt < 60_000);
    if (used >= maxTotal) return 'spent' as const;
    if (recent.length >= maxPerMinute) return 'wait' as const;
    used++;
    recent.push(now);
    return 'ok' as const;
  };
}

/** Private localhost proof only. Not installed in vite preview or the production build. */
export function openaiDemoPlugin(): Plugin {
  const chatBudget = demoBudget(30, 10);
  const liveBudget = demoBudget(4, 2);
  let chatInFlight = 0;
  return {
    name: 'seloai-openai-local-demo',
    configureServer(server) {
      server.middlewares.use(PREFIX, async (req, res) => {
        const path = (req.url ?? '').split('?')[0];
        if (!loopback(req) || req.headers['sec-fetch-site'] === 'cross-site') {
          return json(res, 403, { error: 'Only the local demo may access this endpoint.' });
        }
        const dialogue = dialogueProfile(process.env);
        const apiKey = process.env.SELOAI_OPENAI_DEMO === '1' ? process.env.OPENAI_API_KEY?.trim() : '';
        if (req.method === 'GET' && path === '/status') {
          return json(res, 200, {
            enabled: Boolean(apiKey), liveModel: LIVE_MODEL, brainModel: VILLAGE_BRAIN_MODEL,
            dialogue: dialogue ? { id: dialogue.id, label: dialogue.label, model: dialogue.model } : null,
          });
        }
        if (req.method === 'GET' && path === '/models' && apiKey) {
          return json(res, 200, { data: [{ id: VILLAGE_BRAIN_MODEL }] });
        }
        if (req.method !== 'POST' || !['/session', '/chat/completions', '/dialogue/chat/completions'].includes(path)) {
          return json(res, 404, { error: 'Not found.' });
        }
        if (req.headers.origin !== `http://${req.headers.host}`
          || req.headers['content-type']?.split(';')[0] !== 'application/json') {
          return json(res, 403, { error: 'Expected a local same-origin JSON request.' });
        }
        const textLane = path === '/dialogue/chat/completions';
        if (textLane ? !dialogue : !apiKey) return json(res, 503, { error: 'This private demo route is disabled.' });

        let data: Record<string, unknown>;
        try { data = await body(req); }
        catch { return json(res, 400, { error: 'Expected a JSON object under 64 KB.' }); }
        const key = textLane ? dialogue?.key : apiKey;
        const headers = { ...(key ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' };
        if (path === '/session') {
          if (typeof data.sdp !== 'string' || !/^v=0\r?\n/.test(data.sdp)) {
            return json(res, 400, { error: 'A WebRTC offer is required.' });
          }
          const allowance = liveBudget();
          if (allowance !== 'ok') {
            return json(res, 429, { error: allowance === 'spent' ? 'Local Live pilot session budget reached.' : 'Local Live pilot is limited to two starts per minute.' });
          }
          try {
            const upstream = await fetch(`${OFFICIAL}/live/sessions`, {
              method: 'POST', headers, signal: AbortSignal.timeout(18_000),
              body: JSON.stringify({ session: buildLiveSession(), transport: { type: 'webrtc', sdp: data.sdp } }),
            });
            if (!upstream.ok) throw new Error(`Live HTTP ${upstream.status}`);
            const result = await upstream.json();
            if (typeof result?.transport?.sdp !== 'string' || typeof result?.session?.id !== 'string') {
              throw new Error('No WebRTC SDP answer');
            }
            return json(res, 201, { sdp: result.transport.sdp, id: result.session.id });
          } catch (error) {
            const status = error instanceof Error && /^Live HTTP \d{3}$/.test(error.message) ? error.message : 'connection failed';
            return json(res, 502, { error: `OpenAI Live session failed (${status}).` });
          }
        }

        const profile = textLane ? dialogue! : null;
        const model = profile?.model ?? VILLAGE_BRAIN_MODEL;
        const messages = chatMessages(data.messages);
        if (!messages || data.model !== model) {
          return json(res, 400, { error: 'This route only accepts text for the configured village model.' });
        }
        if (chatInFlight >= 2) return json(res, 429, { error: 'Village brain is busy.' });
        const allowance = chatBudget();
        if (allowance !== 'ok') {
          return json(res, 429, { error: allowance === 'spent' ? 'Local village brain test budget reached.' : 'Local village brain is limited to ten requests per minute.' });
        }
        chatInFlight++;
        try {
          const requested = data.max_completion_tokens ?? data.max_tokens;
          const limit = typeof requested === 'number' && Number.isFinite(requested)
            ? Math.max(32, Math.min(512, Math.round(requested))) : 160;
          // Pratt's Qwen alias spends some of max_tokens on reasoning before it speaks.
          const providerLimit = profile?.id === 'pratt' ? Math.max(limit, 360) : limit;
          const upstream = await fetch(`${profile?.origin ?? OFFICIAL}/chat/completions`, {
            method: 'POST', headers: { ...headers, 'Accept-Encoding': 'identity' },
            signal: AbortSignal.timeout(25_000), redirect: 'error',
            body: JSON.stringify({
              model, messages, stream: data.stream === true,
              ...(profile
                ? { max_tokens: providerLimit, ...profile.parameters }
                : { max_completion_tokens: limit, reasoning_effort: 'none', store: false }),
            }),
          });
          if (!upstream.ok) return json(res, 502, { error: `${profile?.label ?? 'OpenAI'} village brain failed (HTTP ${upstream.status}).` });
          if (data.stream !== true) {
            const result: unknown = await upstream.json();
            return json(res, 200, result);
          }
          res.setHeader('Content-Type', 'text/event-stream');
          res.setHeader('Cache-Control', 'no-store');
          const reader = upstream.body?.getReader();
          if (reader) {
            try {
              while (!res.destroyed) {
                const part = await reader.read();
                if (part.done) break;
                res.write(Buffer.from(part.value));
              }
              if (res.destroyed) await reader.cancel();
            } finally {
              reader.releaseLock();
            }
          }
          res.end();
        } catch {
          if (!res.headersSent) json(res, 502, { error: 'The village brain connection failed.' });
          else res.end();
        } finally {
          chatInFlight--;
        }
      });
    },
  };
}
