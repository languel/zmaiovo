import { openAIModels } from './openAIModels';
export const OPENROUTER_MODELS = 'https://openrouter.ai/api/v1/models';
export const LIQUID_FREE_MODEL = 'liquid/lfm-3-1.7b:free';
const FAVORITES_KEY = 'zmaiovo:openrouter-favorites-v1';
const FAVORITES_LIMIT = 24;

export type OpenRouterModel = { id: string; label: string };

export function isOpenRouterModelId(id: string): boolean {
  return /^~?[a-z\d][a-z\d_.-]{0,52}\/[a-z\d][a-z\d_.:-]{0,111}$/i.test(id) &&
    !id.toLowerCase().startsWith('openrouter/auto') &&
    !/sk-or-v1-/i.test(id);
}

function objectFields(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

function includesText(values: unknown) {
  return Array.isArray(values) && values.includes('text');
}

export function freeTextModels(payload: unknown): OpenRouterModel[] {
  const { data } = objectFields(payload);
  if (!Array.isArray(data)) throw new Error('Unexpected model catalog.');
  const models = new Map<string, OpenRouterModel>();
  for (const entry of data) {
    const { id, name, architecture, pricing } = objectFields(entry);
    const { input_modalities, output_modalities } = objectFields(architecture);
    const { prompt, completion } = objectFields(pricing);
    const zero = (price: unknown) => price === 0 || (typeof price === 'string' && /^0(?:\.0+)?$/.test(price));
    if (typeof id !== 'string' || !id.endsWith(':free') || !isOpenRouterModelId(id) ||
        !includesText(input_modalities) || !includesText(output_modalities) ||
        !zero(prompt) || !zero(completion) || models.has(id)) continue;
    models.set(id, { id, label: typeof name === 'string' && name.trim() ? name.trim().slice(0, 100) : id });
  }
  return [...models.values()].sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
}

export function paidOpenAIModels(payload: unknown): OpenRouterModel[] {
  const { data } = objectFields(payload);
  if (!Array.isArray(data)) return [];
  return data.flatMap(entry => {
    const { id, name, architecture, pricing } = objectFields(entry);
    const { input_modalities, output_modalities } = objectFields(architecture);
    const { prompt, completion } = objectFields(pricing);
    if (typeof id !== 'string' || !openAIModels.some(m => id === 'openai/' + m.id) || !isOpenRouterModelId(id) ||
        !includesText(input_modalities) || !includesText(output_modalities) ||
        !(Number(prompt) > 0 || Number(completion) > 0)) return [];
    return [{ id, label: typeof name === 'string' ? name.slice(0,100) : id }];
  }).sort((a,b) => b.id.localeCompare(a.id, 'en', { numeric: true }));
}

export async function fetchTextCatalog(signal: AbortSignal) {
  const result = await fetch(OPENROUTER_MODELS, {
    signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
  });
  if (!result.ok) throw new Error('Model catalog unavailable.');
  const payload = await result.json();
  return { free: freeTextModels(payload), paid: paidOpenAIModels(payload) };
}

function cleanFavorites(items: unknown): string[] {
  return Array.isArray(items)
    ? [...new Set(items.filter((item): item is string => typeof item === 'string' && isOpenRouterModelId(item)))].slice(0, FAVORITES_LIMIT)
    : [];
}

export function readOpenRouterFavorites(): string[] {
  try { return cleanFavorites(JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]')); }
  catch { return []; }
}

export function saveOpenRouterFavorites(items: string[]) {
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleanFavorites(items))); }
  catch { /* Browsers can disable storage; favorites still work until reload. */ }
}

export function toggleOpenRouterFavorite(items: string[], model: string): string[] {
  if (!isOpenRouterModelId(model)) return items;
  return items.includes(model) ? items.filter((id) => id !== model) : cleanFavorites([model, ...items]);
}
