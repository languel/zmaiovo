import { LIQUID_FREE_MODEL } from './openRouterModels';
import type { ChatMessage, ModelSettings, ReplyModelSettings, VisitorTextOverride } from '../engine/types';

export type PrivateBrain = 'pratt' | 'ollama' | 'openrouter' | 'openai' | 'nim' | 'chatgpt';
export type VisitorBrain = 'browser-agent' | 'story' | 'omni' | 'liquid-small' | 'openrouter-session' | 'hosted-omni' | PrivateBrain;
export type BrainProfile = { id: PrivateBrain; label: string; model: string; available: boolean };

export const LIQUID_SMALL_MODEL = 'onnx-community/LFM2.5-350M-ONNX';
export function appleMobile(navigator: { userAgent: string; maxTouchPoints?: number }) {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) > 1);
}
export const OMNI_MODEL = 'LiquidAI/LFM3-Omni-2B-GGUF';
export const BRAIN_LABELS: Record<VisitorBrain, string> = {
  story: 'Story Sim',
  'browser-agent': 'Browser agent',
  omni: 'Liquid Omni · WebGPU',
  'hosted-omni': 'Liquid Omni · Hosted',
  'liquid-small': 'Liquid 350M · WebGPU',
  pratt: 'PrattLLM',
  ollama: 'Liquid · Ollama',
  openai: 'OpenAI · API key',
  openrouter: 'OpenRouter',
  'openrouter-session': 'OpenRouter · temporary key',
  nim: 'NVIDIA NIM',
  chatgpt: 'ChatGPT · Sign in',
};

export type BrainLane = { id: VisitorBrain; model?: string; baseUrl?: string; textOverride?: VisitorTextOverride; accessCode?: string; omniVoice?: boolean };

export function replyBrainSettings(settings: ModelSettings, lane: BrainLane): ReplyModelSettings | undefined {
  if (lane.id === 'story') return;
  if (lane.id === 'liquid-small') return {
    ...settings, inferenceMode: 'strict-webgpu', brainEngine: 'transformers-onnx', textModelId: LIQUID_SMALL_MODEL, textDtype: 'q4',
    localApiEnabled: false, enableWebSpeechFallback: false, voiceEngine: 'light',
  };
  if (lane.id === 'omni') return {
    ...settings, inferenceMode: 'strict-webgpu', brainEngine: 'lfm3-omni', localApiEnabled: false,
    enableWebSpeechFallback: false, voiceEngine: lane.omniVoice ? 'omni' : 'light',
    visitorReplyVoice: Boolean(lane.omniVoice),
  };
  if (lane.id === 'hosted-omni') {
    if (!lane.baseUrl || !lane.accessCode) throw new Error('Hosted Omni is not connected.');
    const voice = lane.omniVoice ? {
      enableOmniTts: true, voiceEngine: 'api' as const, voiceApiEnabled: true, voiceProvider: 'custom' as const,
      voiceApiUrl: lane.baseUrl, voiceApiModel: 'liquid-omni', voiceApiKey: lane.accessCode,
    } : {};
    return {
      ...settings, ...voice, inferenceMode: 'local-api', localApiEnabled: true,
      localApiProvider: 'custom', localApiModel: 'liquid-omni', localApiUrl: lane.baseUrl, localApiKey: lane.accessCode,
      compactVisitorPrompt: true, visitorReplyVoice: Boolean(lane.omniVoice),
    };
  }
  if (lane.id === 'openrouter-session' || lane.id === 'browser-agent') {
    if (!lane.textOverride) throw new Error('The temporary dialogue key is not connected.');
    return { ...settings, inferenceMode: 'local-api', localApiEnabled: false, localApiKey: '', visitorTextOverride: lane.textOverride, compactVisitorPrompt: lane.model === LIQUID_FREE_MODEL };
  }
  if (!lane.model || !lane.baseUrl) throw new Error('The selected dialogue brain is not connected.');
  return {
    ...settings, inferenceMode: 'local-api', localApiEnabled: true,
    localApiProvider: lane.id === 'ollama' ? 'ollama' : lane.id === 'chatgpt' ? 'openai' : 'custom',
    localApiModel: lane.model, localApiUrl: lane.baseUrl, localApiKey: '',
    enableWebSpeechFallback: false, voiceEngine: 'light',
  };
}

export function observedBrain(lane: VisitorBrain, source: ChatMessage['source']): VisitorBrain | null {
  switch (source) {
    case 'browser-agent': return lane === source ? lane : null;
    case 'story-sim': return 'story';
    case 'lfm3-omni': return 'omni';
    case 'webgpu-onnx': return lane === 'liquid-small' ? lane : null;
    case 'ollama': return lane === 'ollama' ? 'ollama' : null;
    case 'openrouter': return lane === 'openrouter-session' ? lane : null;
    case 'openai': return lane === 'chatgpt' ? 'chatgpt' : null;
    case 'custom-api': return ['pratt', 'openrouter', 'openai', 'nim', 'hosted-omni'].includes(lane) ? lane : null;
    default: return null;
  }
}
