import type { ModelSettings } from '../engine/types';

export const LIVE_MODEL = 'gpt-live-1.2';
export const VILLAGE_BRAIN_MODEL = 'gpt-6-luna';
export const ASKS_STOYAN = 'ask_stoyan';

export function buildLiveSession() {
  return {
    model: LIVE_MODEL,
    instructions: [
      'You are the well-side guide in Zmeyovo, a fictional Bulgarian village in drought.',
      'Speak plainly and briefly. Ask the visitor to put one question to Stoyan about the water.',
      'Delegate every in-world question from the visitor to the backend. Never invent the village reply.',
      'Read the exact spoken line supplied by ask_stoyan without changing it. If no reply comes back, say so.',
    ].join(' '),
    delegation: {
      type: 'responses',
      responses: {
        model: VILLAGE_BRAIN_MODEL,
        instructions: 'For each in-world visitor utterance, call ask_stoyan exactly once with the visitor’s actual wording, not a summary. Relay its reply verbatim or report that no reply was recorded. Never invent changes or speak for other villagers.',
        tools: [{
          type: 'function',
          name: ASKS_STOYAN,
          description: 'Place the visitor’s actual spoken turn into the village conversation and get Stoyan’s exact recorded reply.',
          parameters: {
            type: 'object',
            properties: { visitor_line: { type: 'string', description: 'Exactly what the visitor said.' } },
            required: ['visitor_line'],
            additionalProperties: false,
          },
          strict: true,
        }],
        parallel_tool_calls: false,
      },
    },
  };
}

/** Explicit, temporary demo preference; don't persist it automatically. */
export function openAIDemoBrainSettings(origin: string): Partial<ModelSettings> {
  return {
    inferenceMode: 'local-api',
    localApiEnabled: true,
    localApiProvider: 'openai',
    localApiUrl: `${origin}/__seloai_openai`,
    localApiModel: VILLAGE_BRAIN_MODEL,
    localApiKey: '',
  };
}
