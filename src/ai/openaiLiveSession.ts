import { ASKS_STOYAN } from './openaiDemoConfig';

type Event = Record<string, unknown>;
type ToolCall = { id: string; visitorLine: string | null };
type CallBatch = { calls: ToolCall[]; doneIds: Set<string>; closed: boolean };
type State = 'connecting' | 'connected' | 'closing' | 'idle' | 'error';

const LIFETIME_MS = 90_000;

/** Map only the one intentional village action. Never surface arbitrary app or MCP tool access. */
export function collectVillageTool(event: Event): ToolCall | null {
  if (event.type !== 'response.output_item.done' || !event.item || typeof event.item !== 'object') return null;
  const item = event.item as Event;
  if (item.type !== 'function_call' || typeof item.call_id !== 'string' || !item.call_id) return null;
  let visitorLine: string | null = null;
  if (item.name === ASKS_STOYAN && typeof item.arguments === 'string' && item.arguments.length <= 4500) {
    try {
      const args = JSON.parse(item.arguments) as { visitor_line?: unknown } | null;
      if (typeof args?.visitor_line === 'string' && args.visitor_line.trim() && args.visitor_line.length <= 1200) {
        visitorLine = args.visitor_line.trim();
      }
    } catch { /* report an unavailable action; don't mutate the village */ }
  }
  return { id: item.call_id, visitorLine };
}

/** Responses output-item events may omit response_id; the outer delegation stays stable. */
export function liveResponseKey(current: Map<string, string>, delegationId: string, event: Event): string | null {
  const response = event.response as Event | undefined;
  const namedId = typeof event.response_id === 'string' ? event.response_id : response?.id;
  if (event.type === 'response.created' && typeof namedId === 'string') current.set(delegationId, namedId);
  const responseId = typeof namedId === 'string' ? namedId : current.get(delegationId);
  if (!responseId) return null;
  if (['response.completed', 'response.failed', 'response.incomplete'].includes(String(event.type))
      && current.get(delegationId) === responseId) current.delete(delegationId);
  return `${delegationId}:${responseId}`;
}

function waitForIce(connection: RTCPeerConnection, signal: AbortSignal): Promise<void> {
  if (connection.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', aborted);
      connection.removeEventListener('icegatheringstatechange', changed);
    };
    const abortWith = (err: Error) => { cleanup(); reject(err); };
    const aborted = () => abortWith(new Error('Voice session stopped.'));
    const changed = () => {
      if (connection.iceGatheringState === 'complete') { cleanup(); resolve(); }
    };
    const timer = setTimeout(() => abortWith(new Error('WebRTC could not prepare a connection.')), 9000);
    signal.addEventListener('abort', aborted, { once: true });
    connection.addEventListener('icegatheringstatechange', changed);
    if (signal.aborted) aborted();
    else changed();
  });
}

/** A bounded, opt-in, microphone-only Live session for the first village exchange. */
export class OpenAILiveVillageSession {
  private connection: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private mic: MediaStream | null = null;
  private controller = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private batches = new Map<string, CallBatch>();
  private currentResponses = new Map<string, string>();
  private turns = 0;
  private closing = false;
  private closed = false;
  private ready = false;

  constructor(private readonly options: {
    audio: HTMLAudioElement;
    onState: (state: State, error?: string) => void;
    askStoyan: (line: string) => Promise<string>;
    onPlaybackBlocked: () => void;
  }) {}

  async start(): Promise<void> {
    this.options.onState('connecting');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      return this.finish('error', 'This browser needs microphone support on HTTPS or localhost.');
    }
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      if (this.closed) {
        this.mic.getTracks().forEach((track) => track.stop());
        return;
      }
      const conn = this.connection = new RTCPeerConnection();
      const events = this.channel = conn.createDataChannel('oai-events');
      events.addEventListener('message', (e) => { void this.onMessage(e.data); });
      events.addEventListener('close', () => {
        if (!this.closed) this.finish('error', 'Live connection closed before final confirmation.');
      });
      conn.addEventListener('connectionstatechange', () => {
        if (conn.connectionState === 'failed') this.finish('error', 'Live connection was lost.');
      });
      conn.addEventListener('track', (e) => {
        if (this.closed) return;
        this.options.audio.srcObject = e.streams[0] ?? new MediaStream([e.track]);
        void this.options.audio.play().catch(() => this.options.onPlaybackBlocked());
      });
      for (const track of this.mic.getAudioTracks()) conn.addTrack(track, this.mic);
      await conn.setLocalDescription(await conn.createOffer());
      await waitForIce(conn, this.controller.signal);
      const response = await fetch('/__seloai_openai/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sdp: conn.localDescription?.sdp }),
        signal: this.controller.signal,
      });
      const answer = await response.json();
      if (!response.ok || typeof answer?.sdp !== 'string') {
        throw new Error(typeof answer?.error === 'string' ? answer.error : 'No Live session answer.');
      }
      if (this.closed) return;
      await conn.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      if (!this.ready) this.timer = setTimeout(() => this.finish('error', 'OpenAI did not confirm the Live session.'), 12000);
    } catch (error) {
      if (this.closed) return;
      const detail = error instanceof Error && error.name === 'NotAllowedError'
        ? 'Microphone permission was not granted.'
        : error instanceof Error ? error.message : 'Could not start Live voice.';
      this.finish('error', detail);
    }
  }

  stop() {
    if (this.closed || this.closing) return;
    this.stopMic();
    if (!this.ready || this.channel?.readyState !== 'open') return this.finish();
    this.closing = true;
    this.options.onState('closing');
    this.send({ type: 'session.close' });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.finish('error', 'Microphone stopped; OpenAI did not confirm session close.'), 15000);
  }

  dispose() { this.finish(); }

  private stopMic() {
    this.mic?.getTracks().forEach((track) => track.stop());
    this.mic = null;
  }

  private finish(state: State = 'idle', error?: string) {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.controller.abort();
    this.stopMic();
    this.channel?.close();
    this.connection?.close();
    this.options.audio.srcObject = null;
    this.options.onState(state, error);
  }

  private send(event: Event) {
    if (this.channel?.readyState === 'open') {
      this.channel.send(JSON.stringify(event));
    }
  }

  private async onMessage(raw: unknown) {
    if (this.closed || typeof raw !== 'string' || raw.length > 128_000) return;
    let message: Event;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      message = parsed as Event;
    } catch { return; }

    if (message.type === 'session.started') {
      if (this.ready || this.closing) return;
      this.ready = true;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.stop(), LIFETIME_MS);
      this.options.onState('connected');
    } else if (message.type === 'session.closed') {
      this.finish();
    } else if (message.type === 'error') {
      const error = message.error as Event | undefined;
      // Do not display provider error bodies or log private transcript content.
      if (error?.code === 'responses_validation_failed') this.finish('error', 'OpenAI did not accept the village backend configuration.');
      else this.finish('error', 'OpenAI Live returned an error.');
    } else if (this.ready && !this.closing && message.type === 'response.event'
      && message.event && typeof message.event === 'object' && typeof message.delegation_id === 'string') {
      await this.onResponseEvent(message.delegation_id, message.event as Event);
    }
  }

  private async onResponseEvent(delegationId: string, event: Event) {
    const key = liveResponseKey(this.currentResponses, delegationId, event);
    if (!key) return;
    if (!this.batches.has(key)) {
      if (this.batches.size >= 32) return; // a bounded local pilot
      this.batches.set(key, { calls: [], doneIds: new Set(), closed: false });
    }
    const batch = this.batches.get(key)!;
    if (batch.closed) return;
    const call = collectVillageTool(event);
    if (call && !batch.doneIds.has(call.id)) {
      batch.doneIds.add(call.id);
      batch.calls.push(call);
    }
    if (event.type !== 'response.completed') return;
    batch.closed = true;
    if (batch.calls.length === 0) return;

    for (const tool of batch.calls) {
      let output = { error: 'No village reply was recorded.', reply: '' };
      if (tool.visitorLine && this.turns < 2 && !this.closing && !this.closed) {
        this.turns++;
        try {
          const reply = (await this.options.askStoyan(tool.visitorLine)).trim();
          if (reply) output = { error: '', reply };
        } catch { /* return the explicit error above */ }
      }
      if (this.closed || this.closing) return;
      this.send({
        type: 'response.item.create',
        item: { type: 'function_call_output', call_id: tool.id, output: JSON.stringify(output) },
      });
    }
    this.send({ type: 'response.create' });
  }
}
