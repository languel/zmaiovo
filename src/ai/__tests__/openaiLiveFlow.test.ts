import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpenAILiveVillageSession } from '../openaiLiveSession';

afterEach(() => vi.unstubAllGlobals());

describe('mocked OpenAI Live WebRTC and delegation', () => {
  it('routes one visitor line, returns the actual village reply, and closes cleanly', async () => {
    const channel = Object.assign(new EventTarget(), {
      readyState: 'open',
      send: vi.fn(),
      close: vi.fn(),
    });
    const track = { stop: vi.fn() };
    const mic = { getTracks: () => [track], getAudioTracks: () => [track] };
    const peer = Object.assign(new EventTarget(), {
      createDataChannel: vi.fn(() => channel), addTrack: vi.fn(),
      iceGatheringState: 'complete', localDescription: { sdp: 'v=0\r\nmockOffer' },
      createOffer: vi.fn(async () => ({ type: 'offer', sdp: 'v=0\r\nmockOffer' })),
      setLocalDescription: vi.fn(async () => {}), setRemoteDescription: vi.fn(async () => {}),
      close: vi.fn(),
    });
    vi.stubGlobal('window', { isSecureContext: true, RTCPeerConnection: true });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn(async () => mic) } });
    vi.stubGlobal('RTCPeerConnection', class { constructor() { return peer; } });
    const request = vi.fn(async () => new Response(JSON.stringify({ sdp: 'mockAnswer', id: 'live_mock' }), {
      status: 201, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', request);
    const onState = vi.fn();
    const askStoyan = vi.fn(async () => 'First, save enough for the children.');
    const audio = { srcObject: null, play: vi.fn(async () => {}) } as unknown as HTMLAudioElement;
    const voice = new OpenAILiveVillageSession({ audio, onState, askStoyan, onPlaybackBlocked: vi.fn() });

    try {
      await voice.start();
      expect(request).toHaveBeenCalledWith('/__seloai_openai/session', expect.objectContaining({ method: 'POST' }));
      expect(peer.setRemoteDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'mockAnswer' });
      const emit = (message: unknown) => channel.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }));
      const response = (event: unknown) => emit({ type: 'response.event', delegation_id: 'delegation_1', event });
      emit({ type: 'session.started' });
      expect(onState).toHaveBeenLastCalledWith('connected');
      response({ type: 'response.created', response: { id: 'resp_1' } });
      const item = {
        type: 'function_call', name: 'ask_stoyan', call_id: 'tool_1', arguments: JSON.stringify({ visitor_line: 'Who gets the last water?' }),
      };
      response({ type: 'response.output_item.done', item });
      response({ type: 'response.output_item.done', item }); // duplicate transport event
      response({ type: 'response.completed', response: { id: 'resp_1' } });
      await vi.waitFor(() => expect(channel.send).toHaveBeenCalledTimes(2));
      expect(askStoyan).toHaveBeenCalledTimes(1);
      expect(askStoyan).toHaveBeenCalledWith('Who gets the last water?');
      const [toolOutput, continuation] = channel.send.mock.calls.map(([event]) => JSON.parse(event));
      expect(toolOutput).toEqual({
        type: 'response.item.create',
        item: {
          type: 'function_call_output', call_id: 'tool_1',
          output: JSON.stringify({ error: '', reply: 'First, save enough for the children.' }),
        },
      });
      expect(continuation).toEqual({ type: 'response.create' });
      voice.stop();
      expect(track.stop).toHaveBeenCalledTimes(1);
      expect(channel.send).toHaveBeenLastCalledWith('{"type":"session.close"}');
      emit({ type: 'session.closed' });
      expect(peer.close).toHaveBeenCalledTimes(1);
      expect(onState).toHaveBeenLastCalledWith('idle', undefined);
    } finally {
      voice.dispose();
    }
  });
});
