import { describe, expect, it } from 'vitest';
import { demoBudget } from '../../../server/openaiDemo';
import { buildChatRequestSpec } from '../localApiClient';
import { buildLiveSession, openAIDemoBrainSettings } from '../openaiDemoConfig';
import { collectVillageTool, liveResponseKey } from '../openaiLiveSession';

describe('private OpenAI village pilot', () => {
  it('enforces both a rolling rate and a total budget', () => {
    const take = demoBudget(3, 2);
    expect(take(1)).toBe('ok');
    expect(take(5000)).toBe('ok');
    expect(take(59000)).toBe('wait');
    expect(take(60001)).toBe('ok');
    expect(take(120001)).toBe('spent');
  });

  it('uses GPT-Live 1.2 and exposes only Stoyan as a delegation tool', () => {
    const session = buildLiveSession();
    expect(session.model).toBe('gpt-live-1.2');
    expect(session.delegation.responses.model).toBe('gpt-6-luna');
    expect(session.delegation.responses.tools.map((tool) => tool.name)).toEqual(['ask_stoyan']);
    expect(session.delegation.responses.parallel_tool_calls).toBe(false);
  });

  it('keeps the browser key empty and points the village to a same-origin test route', () => {
    expect(openAIDemoBrainSettings('http://localhost:5183')).toMatchObject({
      inferenceMode: 'local-api',
      localApiProvider: 'openai',
      localApiKey: '',
      localApiUrl: 'http://localhost:5183/__seloai_openai',
      localApiModel: 'gpt-6-luna',
    });
  });

  it('only extracts a complete, bounded in-world function call', () => {
    const item = { type: 'function_call', name: 'ask_stoyan', call_id: 'call_123', arguments: '{"visitor_line":"  Who gets the last water?  "}' };
    expect(collectVillageTool({ type: 'response.output_item.done', item }))
      .toEqual({ id: 'call_123', visitorLine: 'Who gets the last water?' });
    expect(collectVillageTool({ type: 'response.output_item.added', item })).toBeNull();
    expect(collectVillageTool({ type: 'response.output_item.done', item: { ...item, name: 'other_tool' } }))
      .toEqual({ id: 'call_123', visitorLine: null });
    expect(collectVillageTool({ type: 'response.output_item.done', item: { ...item, arguments: '{"visitor_line":false}' } }))
      .toEqual({ id: 'call_123', visitorLine: null });
  });

  it('correlates output events without response_id to their delegation’s active response', () => {
    const current = new Map<string, string>();
    expect(liveResponseKey(current, 'delegate_a', { type: 'response.created', response: { id: 'resp_1' } })).toBe('delegate_a:resp_1');
    expect(liveResponseKey(current, 'delegate_b', { type: 'response.created', response: { id: 'resp_2' } })).toBe('delegate_b:resp_2');
    expect(liveResponseKey(current, 'delegate_a', { type: 'response.output_item.done' })).toBe('delegate_a:resp_1');
    expect(liveResponseKey(current, 'delegate_b', { type: 'response.output_item.done' })).toBe('delegate_b:resp_2');
    expect(liveResponseKey(current, 'delegate_a', { type: 'response.completed', response: { id: 'resp_1' } })).toBe('delegate_a:resp_1');
    expect(current.has('delegate_a')).toBe(false);
    expect(current.get('delegate_b')).toBe('resp_2');
  });

  it('uses current OpenAI model token fields without changing non-OpenAI clients', () => {
    const common = { baseUrl: 'https://api.openai.com/v1', model: 'gpt-6-luna', messages: [], maxTokens: 96 };
    const luna = buildChatRequestSpec({ ...common, provider: 'openai' }).body;
    expect(luna).toMatchObject({ max_completion_tokens: 96, reasoning_effort: 'none', store: false });
    expect(luna).not.toHaveProperty('max_tokens');
    expect(luna).not.toHaveProperty('temperature');
    const astra = buildChatRequestSpec({ ...common, provider: 'openai', model: 'gpt-6.3-astra' }).body;
    expect(astra).toMatchObject({ max_completion_tokens: 768, reasoning_effort: 'low', store: false });
    expect(buildChatRequestSpec({ ...common, provider: 'ollama' }).body).toMatchObject({ max_tokens: 96, temperature: 0.5 });
  });
});
