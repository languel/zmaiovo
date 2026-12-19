import { DurableObject } from 'cloudflare:workers';
import { DAILY_LIMIT, IDLE_MS, MAX_BODY, MONTHLY_LIMIT, ORIGIN, PATH_CHAT, PATH_TTS, routePayload } from './protocol.mjs';

const safeHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
const json = (status, error) => Response.json({ error }, { status, headers: safeHeaders });
function cors(response) {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', ORIGIN);
  return new Response(response.body, { status: response.status, headers });
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let data = '';
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); return null; }
      data += decoder.decode(next.value, { stream: true });
    }
    return JSON.parse(data + decoder.decode());
  } catch { return null; }
  finally { reader.releaseLock(); }
}

async function matchesCode(request, secret) {
  const supplied = request.headers.get('Authorization') ?? '';
  if (!secret || secret.length < 24 || supplied.length > 160 || !supplied.startsWith('Bearer ')) return false;
  const cryptoDigest = (value) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  const [a, b] = await Promise.all([cryptoDigest(supplied.slice(7)), cryptoDigest(secret)]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export default {
  async fetch(request, env) {
    if (request.headers.get('Origin') !== ORIGIN) return json(403, 'Origin is not allowed.');
    const path = new URL(request.url).pathname;
    if (path !== PATH_CHAT && path !== PATH_TTS) return cors(json(404, 'Not found.'));
    if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204, headers: {
      ...safeHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, content-type',
    } }));
    if (request.method !== 'POST' || request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return cors(json(405, 'Expected a JSON POST.'));
    if (!await matchesCode(request, env.PILOT_CODE)) return cors(json(401, 'A valid demo access code is required.'));
    const payload = routePayload(path, await readBody(request));
    if (!payload) return cors(json(400, 'Invalid or oversized Omni request.'));
    // Never pass credentials or user headers to the inference process.
    try {
      const reply = await env.OMNI.getByName('one-omni').fetch('http://internal/omni', {
        method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' },
      });
      return cors(reply);
    } catch { return cors(json(503, 'Hosted Omni is temporarily unavailable.')); }
  },
};

export class OmniPilot extends DurableObject {
  busy = false;

  takeSlot() {
    const sql = this.ctx.storage.sql;
    const today = new Date().toISOString();
    const day = today.slice(0, 10);
    const month = today.slice(0, 7);
    return this.ctx.storage.transactionSync(() => {
      sql.exec('CREATE TABLE IF NOT EXISTS budget (period TEXT PRIMARY KEY, calls INTEGER NOT NULL)');
      sql.exec('DELETE FROM budget WHERE period < ?', month);
      const count = (period) => sql.exec('SELECT calls FROM budget WHERE period = ?', period).toArray()[0]?.calls ?? 0;
      if (count(day) >= DAILY_LIMIT || count(month) >= MONTHLY_LIMIT) return false;
      for (const period of [day, month]) sql.exec('INSERT INTO budget VALUES (?, 1) ON CONFLICT(period) DO UPDATE SET calls = calls + 1', period);
      return true;
    });
  }

  async fetch(request) {
    if (this.busy) return json(429, 'Omni is busy. Try again shortly.');
    this.busy = true;
    try {
      if (!this.takeSlot()) return json(429, 'Hosted Omni has reached its demo limit.');
      const { path, data } = await request.json();
      const container = this.ctx.container;
      if (!container?.running) container.start({ image: container.images.base, instance: 'standard-3', enableInternet: false });
      await container.setInactivityTimeout(IDLE_MS);
      const port = container.getTcpPort(8080);
      let ready = false;
      for (let i = 0; i < 40 && !ready; i++) {
        try {
          const health = await port.fetch('http://container/health', { signal: AbortSignal.timeout(900) });
          ready = health.ok;
          await health.body?.cancel();
        } catch {}
        if (!ready) await scheduler.wait(300);
      }
      if (!ready) return json(503, 'Omni is warming up. Try again shortly.');
      const upstream = await port.fetch('http://container' + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data), signal: AbortSignal.timeout(25_000),
      });
      if (!upstream.ok) {
        await upstream.body?.cancel().catch(() => {});
        return json(503, 'Omni could not finish this request.');
      }
      if (path === '/tts') {
        if (!upstream.headers.get('Content-Type')?.startsWith('audio/wav')) {
          await upstream.body?.cancel().catch(() => {});
          return json(502, 'Omni did not return speech.');
        }
        return new Response(upstream.body, { headers: { ...safeHeaders, 'Content-Type': 'audio/wav' } });
      }
      const info = await upstream.json();
      const text = info?.choices?.[0]?.message?.content?.trim();
      if (!text) return json(502, 'Omni did not return text.');
      return Response.json({ choices: [{ message: { role: 'assistant', content: text.slice(0, 1300) } }] }, { headers: safeHeaders });
    } catch { return json(503, 'Hosted Omni is temporarily unavailable.'); }
    finally { this.busy = false; }
  }
}
