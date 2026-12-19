/** Opt-in private text lanes. Hosts/models are intentionally not supplied by the visitor. */
export function dialogueProfile(env: NodeJS.ProcessEnv) {
  switch (env.ZMAIOVO_DIALOGUE) {
    case 'pratt': {
      const key = env.PRATT_LLM_API_KEY?.trim();
      return key ? {
        id: 'pratt' as const, label: 'PrattLLM', model: 'pratt-qwen',
        origin: 'https://llm.pratt.edu/v1', key,
        parameters: { temperature: 0.5 },
      } : null;
    }
    case 'ollama':
      return {
        id: 'ollama' as const, label: 'Liquid on Ollama', model: 'lfm3-1.7b-pi:latest',
        origin: 'http://127.0.0.1:11434/v1', key: '',
        parameters: { temperature: 0.2, reasoning_effort: 'none' },
      };
    default:
      return null;
  }
}
