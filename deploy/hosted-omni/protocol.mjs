export const ORIGIN = 'https://languel.github.io';
export const MODEL = 'liquid-omni';
export const MAX_BODY = 8192;
export const PATH_CHAT = '/v1/chat/completions';
export const PATH_TTS = '/v1/audio/speech';
export const IDLE_MS = 30_000;
export const DAILY_LIMIT = 60;
export const MONTHLY_LIMIT = 360;
export function routePayload(path, body) {
  if (!body || body.model !== MODEL) return null;
  if (path === PATH_CHAT) {
    const input = body.messages;
    if (!Array.isArray(input) || input.length < 1 || input.length > 7 || input.at(-1)?.role !== 'user') return null;
    const messages = [];
    let chars = 0;
    for (const item of input) {
      if (!item || !['system', 'assistant', 'user'].includes(item.role) ||
          typeof item.content !== 'string' || !item.content.trim() || item.content.length > 1400) return null;
      chars += item.content.length;
      if (chars > 2400) return null;
      messages.push({ role: item.role, content: item.content });
    }
    return { path: PATH_CHAT, data: { model: MODEL, messages, max_tokens: 96, temperature: .45, stream: false } };
  }
  if (path === PATH_TTS && typeof body.input === 'string' && body.input.trim() && body.input.length <= 260) {
    return { path: '/tts', data: {
      input: body.input.trim(),
      voice: ['male', 'onyx', 'echo', 'fable', 'alloy'].includes(body.voice) ? 'male' : 'female',
      lang: 'en', response_format: 'wav', stream: false, n_predict: 144,
    } };
  }
  return null;
}
