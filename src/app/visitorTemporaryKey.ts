import type { VisitorTextOverride } from '../engine/types';
import { isOpenRouterModelId } from './openRouterModels';

export const OPENROUTER_CHAT = 'https://openrouter.ai/api/v1/chat/completions';
export const TEMPORARY_KEY_MS = 20 * 60_000;
const MAX_MESSAGES = 24;
const MAX_JSON = 48 * 1024;
const MAX_REQUESTS = 12;

export function canAcceptTemporaryKey(page: Window, browser: Navigator) {
  try {
    return page.isSecureContext && page.top === page && page.opener === null && !browser.serviceWorker?.controller;
  } catch {
    return false;
  }
}

/** Captures no key in model settings, React state, logs, or browser storage. */
export function createTemporaryKeySession(
  show: (model: string | null) => void,
  allowed: () => boolean,
  fetchText: typeof fetch = (...args) => fetch(...args),
) {
  let active: { key: string; model: string; expires: number; used: number; stop: AbortController } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    clearTimeout(timer);
    if (!active) return;
    const current = active;
    active = undefined;
    current.key = '';
    current.stop.abort();
    show(null);
  };
  const settings: VisitorTextOverride = async (messages, options) => {
    const session = active;
    if (!allowed() || !session || session.expires <= Date.now() || session.used >= MAX_REQUESTS) {
      clear();
      throw new Error('The temporary OpenRouter key is no longer active.');
    }
    const body = JSON.stringify({
      model: session.model,
      messages: messages.slice(-MAX_MESSAGES),
      max_tokens: Math.max(32, Math.min(256, options.maxTokens)),
      temperature: options.temperature,
      stream: false,
    });
    if (body.length > MAX_JSON) throw new Error('The exchange is too large.');
    session.used += 1;
    const started = performance.now();
    const timeout = new AbortController();
    const onClear = () => timeout.abort();
    session.stop.signal.addEventListener('abort', onClear, { once: true });
    const deadline = setTimeout(onClear, 30_000);
    try {
      const response = await fetchText(OPENROUTER_CHAT, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.key}`,
          'Content-Type': 'application/json',
          'X-OpenRouter-App-Visibility': 'hidden',
        },
        body, signal: timeout.signal, credentials: 'omit', cache: 'no-store',
        redirect: 'error', referrerPolicy: 'no-referrer',
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        if (response.status === 401) clear();
        throw new Error('OpenRouter rejected the exchange.');
      }
      const payload = await response.json();
      const text: unknown = payload?.choices?.[0]?.message?.content;
      if (active !== session || timeout.signal.aborted || typeof text !== 'string' || !text.trim()) throw new Error('No usable OpenRouter reply.');
      return { text: text.trim().slice(0, 12000), durationMs: Math.round(performance.now() - started) };
    } catch {
      // Never surface an upstream body, header, exception, or credential to the app log.
      throw new Error('Temporary OpenRouter reply was unavailable.');
    } finally {
      clearTimeout(deadline);
      session.stop.signal.removeEventListener('abort', onClear);
      if (active === session && session.used >= MAX_REQUESTS) clear();
    }
  };
  return {
    use(key: string, model: string) {
      if (!allowed() || !/^sk-or-v1-[A-Za-z0-9_-]{20,160}$/.test(key) || !isOpenRouterModelId(model)) return false;
      clear();
      active = { key, model, expires: Date.now() + TEMPORARY_KEY_MS, used: 0, stop: new AbortController() };
      timer = setTimeout(clear, TEMPORARY_KEY_MS);
      show(model);
      return true;
    },
    selectModel(model: string) {
      if (!active || !allowed() || active.expires <= Date.now() || active.used >= MAX_REQUESTS ||
          !isOpenRouterModelId(model)) return false;
      active.model = model;
      show(model);
      return true;
    },
    clear,
    settings,
  };
}
