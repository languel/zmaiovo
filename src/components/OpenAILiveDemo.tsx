/// <reference types="vite/client" />
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VillageSimulation } from '../engine/simulation';
import type { ModelSettings } from '../engine/types';
import { openAIDemoBrainSettings, VILLAGE_BRAIN_MODEL } from '../ai/openaiDemoConfig';
import { OpenAILiveVillageSession } from '../ai/openaiLiveSession';

export function OpenAILiveDemo({ sim, onBrainSettings }: {
  sim: VillageSimulation;
  onBrainSettings: (patch: Partial<ModelSettings>) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');
  const [needsPlay, setNeedsPlay] = useState(false);
  const [brainOn, setBrainOn] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const live = useRef<OpenAILiveVillageSession | null>(null);
  const active = useRef(false);
  const priorBrain = useRef<Partial<ModelSettings> | null>(null);
  const voiceOwnsBrain = useRef(false);
  const applyBrainSettings = useRef(onBrainSettings);
  applyBrainSettings.current = onBrainSettings;
  const hasStoyan = sim.runtimes.has('stoyan');

  const restoreBrain = useCallback(() => {
    const prior = priorBrain.current;
    voiceOwnsBrain.current = false;
    if (!prior) return;
    priorBrain.current = null;
    // Don't overwrite a different API choice the user made elsewhere while testing.
    if (sim.modelSettings.localApiUrl === openAIDemoBrainSettings(location.origin).localApiUrl) {
      applyBrainSettings.current(prior);
    }
  }, [sim]);

  const selectOpenAIBrain = () => {
    if (!priorBrain.current) {
      const current = sim.modelSettings;
      priorBrain.current = {
        inferenceMode: current.inferenceMode, localApiEnabled: current.localApiEnabled,
        localApiProvider: current.localApiProvider, localApiUrl: current.localApiUrl,
        localApiModel: current.localApiModel, localApiKey: current.localApiKey,
      };
    }
    applyBrainSettings.current(openAIDemoBrainSettings(location.origin));
    setBrainOn(true);
  };

  useEffect(() => {
    if (!import.meta.env.DEV || !['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname)) return;
    active.current = true;
    const request = new AbortController();
    const closeOnLeave = () => live.current?.stop();
    window.addEventListener('pagehide', closeOnLeave);
    void fetch('/__seloai_openai/status', { signal: request.signal, cache: 'no-store' })
      .then((res) => res.ok && res.headers.get('content-type')?.includes('application/json') ? res.json() : null)
      .then((result) => { if (!request.signal.aborted) setAvailable(result?.enabled === true); })
      .catch(() => {});
    return () => {
      active.current = false;
      request.abort();
      window.removeEventListener('pagehide', closeOnLeave);
      live.current?.dispose();
      live.current = null;
      restoreBrain();
    };
  }, [restoreBrain, hasStoyan]);

  if (!available || !hasStoyan) return null;
  const start = () => {
    if (!audio.current || (state !== 'idle' && state !== 'error')) return;
    setMessage('');
    setNeedsPlay(false);
    const session: OpenAILiveVillageSession = new OpenAILiveVillageSession({
      audio: audio.current,
      onState(value, error) {
        if (!active.current || live.current !== session) return;
        setState(value);
        if (value === 'connected' && !priorBrain.current) {
          voiceOwnsBrain.current = true;
          selectOpenAIBrain();
        }
        if ((value === 'idle' || value === 'error') && voiceOwnsBrain.current) {
          restoreBrain();
          setBrainOn(false);
        }
        if (error) setMessage(error);
      },
      onPlaybackBlocked() { if (active.current && live.current === session) setNeedsPlay(true); },
      async askStoyan(line) {
        const thread = sim.getOrCreateHumanConversation('stoyan');
        const before = new Set(thread.messages.map((entry) => entry.id));
        // Bypass @mentions and don't synthesize the same turn twice. The normal village
        // path records Stoyan's actual line in the Loom before the Live guide reads it back.
        await sim.sendUserTextToVillager('stoyan', line, false, false);
        const parsed = sim.conversations.find((conversation) => conversation.id === thread.id);
        const reply = parsed?.messages.find((entry) =>
          entry.senderId === 'stoyan' && (entry.kind === 'speech' || !entry.kind)
          && !before.has(entry.id) && entry.text.trim());
        if (!reply) return '';
        if (active.current && live.current === session) {
          setMessage(reply.source === 'openai' ? 'Stoyan’s OpenAI reply is in the Loom.' : 'Stoyan’s reply is in the Loom.');
        }
        return reply.text;
      },
    });
    live.current = session;
    void session.start();
  };

  const running = state === 'connecting' || state === 'connected' || state === 'closing';
  return (
    <section aria-label="Private OpenAI demo" className="flex flex-wrap items-center gap-2 border-b border-borderFolk bg-card px-2 py-1 text-xs">
      <button type="button" className="rounded border border-borderFolk px-2 py-1"
        disabled={running} onClick={() => {
          if (brainOn) {
            restoreBrain();
            setBrainOn(false);
            setMessage('Restored the previous village brain.');
          } else {
            selectOpenAIBrain();
            setMessage(`Village brain set to OpenAI ${VILLAGE_BRAIN_MODEL}. The demo key stays on the server.`);
          }
        }}>
        {brainOn ? 'Restore previous village brain' : 'Use OpenAI village brain'}
      </button>
      <button type="button" className="rounded border border-borderFolk px-2 py-1"
        disabled={state === 'closing'} onClick={() => running ? live.current?.stop() : start()}>
        {running ? 'End live voice' : 'Talk to Stoyan (OpenAI)'}
      </button>
      {needsPlay ? <button type="button" className="underline" onClick={() => {
        void audio.current?.play().then(() => setNeedsPlay(false)).catch(() => setMessage('This browser could not play live audio.'));
      }}>Play live audio</button> : null}
      <span role="status">
        {message || (state === 'connecting' ? 'Connecting…' : state === 'connected' ? 'Microphone on • 90-second demo'
          : state === 'closing' ? 'Microphone off • closing…' : 'Live voice sends microphone audio to OpenAI.')}
      </span>
      <audio ref={audio} autoPlay hidden />
    </section>
  );
}
