import {afterEach, expect, it, vi} from 'vitest';
import {createBrowserBrain, type Tool} from './browserBrain';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function open() {
  vi.stubGlobal('window', {});
  const tools = new Map<string,Tool>();
  vi.stubGlobal('document',{modelContext:{registerTool(tool: Tool,{signal}:{signal:AbortSignal}){
    tools.set(tool.name,tool);
    signal.addEventListener('abort',()=>tools.delete(tool.name));
  }}});
  const expired = vi.fn();
  const brain = createBrowserBrain(vi.fn(), expired);
  const close = brain.connect();
  const ask = () => brain.ask('Scribe',7,'The jar cracked.')([{role:'user',content:'What happened?'}],{maxTokens:80,temperature:.5});
  return {tools,close,ask,expired};
}
it('allows one answer per request and revokes captured handles on departure',async()=>{
  const {tools,close,ask}=open();
  expect(tools.size).toBe(2);
  const api=window.zmaiovoBrain!;
  const first=ask();
  const id=api.read()!.id;
  expect(api.answer('old','late')).toBe(false);
  expect(api.answer(id,' ')).toBe(false);
  expect(api.answer(id,'The jar cracked.')).toBe(true);
  expect(api.answer(id,'duplicate')).toBe(false);
  await expect(first).resolves.toMatchObject({source:'browser-agent'});
  const second=ask();
  close();
  await expect(second).rejects.toThrow();
  expect(api.read()).toBeNull();
  expect(window.zmaiovoBrain).toBeUndefined();
  expect(tools.size).toBe(0);
});
it('expires an unattended request and prevents the next one from hanging',async()=>{
  vi.useFakeTimers();
  const {ask,expired,close}=open();
  const result=ask();
  vi.advanceTimersByTime(90_000);
  await expect(result).rejects.toThrow();
  await expect(ask()).rejects.toThrow();
  expect(expired).toHaveBeenCalledOnce();
  close();
});
