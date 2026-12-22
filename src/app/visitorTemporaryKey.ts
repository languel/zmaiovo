import type { VisitorTextOverride } from '../engine/types';
import { openAIModels } from './openAIModels';
import { isOpenRouterModelId, LIQUID_FREE_MODEL } from './openRouterModels';

export const OPENROUTER_CHAT = 'https://openrouter.ai/api/v1/chat/completions';
export const TEMPORARY_KEY_MS = 20 * 60_000;
const MAX_MESSAGES = 24;
const MAX_JSON = 48 * 1024;
const MAX_REQUESTS = 12;

const PROBLEMS = {
  expired: 'Key expired. Add it again in Settings.',
  invalid: 'OpenRouter rejected the key. Check it and try again.',
  credits: 'OpenRouter reports a credit or key limit.',
  blocked: 'OpenRouter blocked this request. Check key and account settings.',
  missing: 'Model unavailable. Choose another model.',
  rate: 'Rate limited. Wait or try a different free model.',
  busy: 'An OpenRouter request is already running.',
  timeout: 'OpenRouter timed out. Try again or switch models.',
  network: 'Couldn’t reach OpenRouter from this browser.',
  provider: 'OpenRouter couldn’t serve this model. Try another.',
  rejected: 'OpenRouter rejected the request. Try another model.',
  empty: 'Model returned no text. Try another model.',
  length: 'Model ran out of room before replying. Try Liquid 350M or Story Sim.',
  large: 'This exchange is too large for the test connection.',
  cancelled: 'OpenRouter request cancelled.',
} as const;

class OpenRouterProblem extends Error {
  constructor(public readonly code: keyof typeof PROBLEMS) { super(PROBLEMS[code]); }
}

export const openRouterProblemMessage = (error: unknown): string | undefined =>
  error instanceof OpenRouterProblem ? error.message : undefined;

function statusProblem(status: unknown) {
  switch (status) {
    case 401: return new OpenRouterProblem('invalid');
    case 402: return new OpenRouterProblem('credits');
    case 403: return new OpenRouterProblem('blocked');
    case 404: return new OpenRouterProblem('missing');
    case 429: return new OpenRouterProblem('rate');
    case 408: return new OpenRouterProblem('timeout');
    case 502:
    case 503:
    case 504: return new OpenRouterProblem('provider');
    default: return new OpenRouterProblem('rejected');
  }
}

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
  let active: { key: string; model: string; expires: number; used: number; busy: boolean; stop: AbortController } | undefined;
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
      throw new OpenRouterProblem('expired');
    }
    if (session.busy) throw new OpenRouterProblem('busy');
    const reasoning = openAIModels.some(m => m.id.startsWith('gpt-6') && session.model === 'openai/' + m.id);
    const body = JSON.stringify({
      model: session.model,
      messages: messages.slice(-MAX_MESSAGES),
      // Reasoning counts toward the output cap. Keep unrelated manual models capped.
      max_tokens: reasoning || session.model === LIQUID_FREE_MODEL
        ? 1024
        : Math.max(32, Math.min(256, options.maxTokens)),
      ...(reasoning ? { reasoning: { effort: 'low' } } : { temperature: options.temperature }),
      stream: false,
    });
    if (body.length > MAX_JSON) throw new OpenRouterProblem('large');
    session.used += 1;
    session.busy = true;
    const started = performance.now();
    const timeout = new AbortController();
    const onClear = () => timeout.abort();
    session.stop.signal.addEventListener('abort', onClear, { once: true });
    let timedOut = false;
    const deadline = setTimeout(() => { timedOut = true; onClear(); }, 30_000);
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
        throw statusProblem(response.status);
      }
      const payload = await response.json();
      if (active !== session || timeout.signal.aborted) throw new OpenRouterProblem('cancelled');
      const choice = payload?.choices?.[0];
      if (payload?.error || choice?.error) throw statusProblem(payload?.error?.code ?? choice?.error?.code);
      const text: unknown = choice?.message?.content;
      if (typeof text !== 'string' || !text.trim()) {
        throw new OpenRouterProblem(choice?.finish_reason === 'length' ? 'length' : 'empty');
      }
      return { text: text.trim().slice(0, 12000), durationMs: Math.round(performance.now() - started) };
    } catch (error) {
      // Only our predefined messages leave this boundary. Never expose a response body,
      // headers, exception detail, or any user-supplied credentials.
      if (timedOut) throw new OpenRouterProblem('timeout');
      if (error instanceof OpenRouterProblem) throw error;
      throw new OpenRouterProblem(timeout.signal.aborted ? 'cancelled' : 'network');
    } finally {
      clearTimeout(deadline);
      session.busy = false;
      session.stop.signal.removeEventListener('abort', onClear);
      if (active === session && session.used >= MAX_REQUESTS) clear();
    }
  };
  return {
    use(key: string, model: string) {
      if (!allowed() || !/^sk-or-v1-[A-Za-z0-9_-]{20,160}$/.test(key) || !isOpenRouterModelId(model)) return false;
      clear();
      active = { key, model, expires: Date.now() + TEMPORARY_KEY_MS, used: 0, busy: false, stop: new AbortController() };
      timer = setTimeout(clear, TEMPORARY_KEY_MS);
      show(model);
      return true;
    },
    selectModel(model: string) {
      if (!active || active.busy || !allowed() || active.expires <= Date.now() || active.used >= MAX_REQUESTS ||
          !isOpenRouterModelId(model)) return false;
      active.model = model;
      show(model);
      return true;
    },
    test: () => settings([{ role: 'user', content: 'This is a connection check. Reply in English with just this word: Ready.' }],
      { maxTokens: 125, temperature: 0.3 }),
    clear,
    settings,
  };
}
