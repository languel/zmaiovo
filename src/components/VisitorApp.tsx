import { useEffect, useMemo, useRef, useState, useLayoutEffect, type FormEvent } from 'react';
import { ArrowRight, ChevronDown, CircleHelp, Settings2, Volume2, VolumeX } from 'lucide-react';
import { getAudioContext } from '../ai/audioPipeline';
import { brainRouter } from '../ai/brainRouter';
import { phononEngine } from '../ai/phononEngine';
import { setPhononRoster } from '../ai/phononVoiceRecipe';
import { createBrowserSimulation } from '../app/browserSimulation';
import { startMusicEar } from '../app/musicEar';
import { startSimulationDriver } from '../app/simulationDriver';
import { visitorThread, WELL_SPEAKER, type VisitorLine } from '../app/visitorThread';
import { VisitorChronicle, VISITOR_PROLOGUE, type ChronicleLine } from '../app/visitorChronicle';
import { answerVisitorScribe, routeVisitorQuestion, SCRIBE_ID, VISITOR_HELP } from '../app/visitorScribe';
import { DEFAULT_MODEL_SETTINGS } from '../data/defaultData';
import { EAVESDROP_WHOLE_MAP_RADIUS, isWholeMapEavesdrop } from '../engine/spatialMix';
import type { ModelSettings } from '../engine/types';
import { villageMusic } from '../music/villageMusic';
import { DEFAULT_AESTHETIC_SETTINGS } from '../utils/aestheticThemes';
import { DEFAULT_WORLD_PACK_ID, findWorldPack } from '../world/packs';
import { OpenAILiveDemo } from './OpenAILiveDemo';
import { VillageView } from './VillageView';
import './visitor.css';

type PrivateDialogue = { id: 'pratt' | 'ollama'; label: string; model: string };

const PRIVATE_ROUTES = import.meta.env.DEV ? '/__seloai_openai' : null;

const AESTHETIC = { ...DEFAULT_AESTHETIC_SETTINGS, showDecorations: false };

/** Always begin from the authored world, never the research studio's saved world or API settings. */
function newVisit() {
  const pack = findWorldPack(DEFAULT_WORLD_PACK_ID)!.build();
  const cast = pack.cast ?? [];
  const settings: ModelSettings = {
    ...DEFAULT_MODEL_SETTINGS,
    inferenceMode: 'story-sim',
    localApiEnabled: false,
    autoLoadCachedModel: false,
    voiceEngine: 'light',
    enableWebSpeechFallback: false,
    enableOmniTts: false,
    interludeSeconds: 10,
    proximityRadiusTiles: EAVESDROP_WHOLE_MAP_RADIUS,
  };
  const sim = createBrowserSimulation(pack.map, cast, [], settings, pack.context, { timers: 'sim' });
  sim.holdStory = true;
  return { sim, cast, settings };
}

function Thread({ lines, visitorId, names }: { lines: VisitorLine[]; visitorId: string; names: ReadonlyMap<string, string> }) {
  return (
    <ol className="z-thread">
      {lines.map((line) => (
        <li key={`${line.villagerId}:${line.id}`}>
          <span className="z-stitch" aria-hidden="true">✣</span>
          <p><strong>{line.senderId === visitorId ? `You → ${names.get(line.villagerId) ?? 'villager'}` : line.senderName}:</strong> {line.text}</p>
        </li>
      ))}
    </ol>
  );
}

export default function VisitorApp() {
  const [{ sim, cast, settings: initial }] = useState(newVisit);
  const [settings, setSettings] = useState(initial);
  const [entered, setEntered] = useState(false);
  const [sound, setSound] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [largeText, setLargeText] = useState(false);
  const [lightVoiceStatus, setLightVoiceStatus] = useState(() => phononEngine.getProgress().status);
  const [view, setView] = useState<'village' | 'loom'>('village');
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialogue, setDialogue] = useState<PrivateDialogue | null>(null);
  const [speakerId, setSpeakerId] = useState(WELL_SPEAKER);
  const [pendingSpeaker, setPendingSpeaker] = useState('');
  const [lines, setLines] = useState<VisitorLine[]>([]);
  const [chronicle] = useState(() => new VisitorChronicle());
  const [story, setStory] = useState<ChronicleLine[]>([]);
  const welcomeSpoken = useRef(false);
  const names = useMemo(() => new Map([
    ...cast.map(({ id, name }) => [id, name] as const), [SCRIBE_ID, initial.narratorName],
  ]), [cast, initial.narratorName]);
  const castIds = useMemo(() => new Set(names.keys()), [names]);
  const speakerName = names.get(speakerId) ?? 'the village';
  const fingerprint = useRef('');
  const help = useRef<HTMLDialogElement>(null);
  const preferences = useRef<HTMLDialogElement>(null);
  const appFrame = useRef<HTMLDivElement>(null);
  const chatLog = useRef<HTMLElement>(null);
  const readingLatest = useRef(true);
  const submitting = useRef(false);
  const welcomePending = useRef(false);
  const audioChoiceEpoch = useRef(0);
  const waitingForReply = useRef(false);

  useEffect(() => {
    if (!PRIVATE_ROUTES || !['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) return;
    const controller = new AbortController();
    void fetch(`${PRIVATE_ROUTES}/status`, { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok && response.headers.get('content-type')?.includes('application/json') ? response.json() : null)
      .then((value) => {
        const choice = value?.dialogue;
        if (!controller.signal.aborted && (choice?.id === 'pratt' || choice?.id === 'ollama')) setDialogue(choice);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setPhononRoster(cast);
    return phononEngine.subscribe(({ status }) => setLightVoiceStatus(status));
  }, [cast]);

  useEffect(() => {
    const stopDriver = startSimulationDriver(() => sim);
    const stopEar = startMusicEar(() => sim, { autoStart: false });
    const stopThread = sim.subscribe(() => {
      setStory(chronicle.capture(sim.conversations, sim.player.id));
      const next = visitorThread(sim.conversations, sim.player.id, castIds);
      const mark = JSON.stringify(next.map(({ id, text, villagerId }) => [id, text, villagerId]));
      if (mark !== fingerprint.current) {
        fingerprint.current = mark;
        setLines(next);
      }
    });
    return () => { stopThread(); stopEar(); stopDriver(); };
  }, [sim, castIds, chronicle]);

  // iOS changes the visual viewport when its keyboard opens, not always the layout viewport.
  useEffect(() => {
    const viewport = window.visualViewport;
    const frame = appFrame.current;
    if (!viewport || !frame) return;
    const fit = () => {
      if (viewport.scale === 1) frame.style.setProperty('--z-view-height', `${viewport.height}px`);
      else frame.style.removeProperty('--z-view-height');
    };
    fit();
    viewport.addEventListener('resize', fit);
    return () => viewport.removeEventListener('resize', fit);
  }, []);

  useLayoutEffect(() => {
    const log = chatLog.current;
    if (view === 'village' && log && readingLatest.current) log.scrollTop = log.scrollHeight;
  }, [lines, view]);

  const updateSettings = (patch: Partial<ModelSettings>) => {
    const next = { ...sim.modelSettings, ...patch };
    sim.updateSettings(next);
    setSettings(next);
  };

  function setPlayback(on: boolean, welcome = false) {
    const epoch = ++audioChoiceEpoch.current;
    setSound(on);
    updateSettings({ enableOmniTts: on && phononEngine.isReady() });
    if (!on) {
      brainRouter.flushAudioQueue();
      villageMusic.setEnabled(false, { remember: false });
      return;
    }
    try {
      // Open the shared audio context during the tap; the voice may arrive much later.
      getAudioContext();
      villageMusic.setEnabled(musicOn, { remember: false });
    } catch {
      setNotice('Music is unavailable in this browser.');
    }
    // Open the village immediately. Do not queue browser speech while the local voice loads.
    void phononEngine.load().then(async () => {
      if (audioChoiceEpoch.current !== epoch) return;
      updateSettings({ enableOmniTts: true });
      if (!welcome || welcomeSpoken.current) return;
      welcomeSpoken.current = true;
      welcomePending.current = true;
      sim.holdStory = true;
      try {
        // Separate stitched paragraphs give the local voice natural breaths.
        await sim.withVisitorSpeechFloor(async () => {
          for (const paragraph of VISITOR_PROLOGUE.split('\n\n')) {
            if (audioChoiceEpoch.current !== epoch) break;
            await brainRouter.speakNarration(paragraph, sim.modelSettings);
          }
        });
      } finally {
        welcomePending.current = false;
        sim.holdStory = waitingForReply.current;
      }
    }).catch(() => {
      // The voice status below offers a retry; the music and typed story still work.
      if (audioChoiceEpoch.current === epoch) updateSettings({ enableOmniTts: false });
    });
  }

  function enter(on: boolean) {
    setEntered(true);
    sim.openWithAuthoredPrologue(VISITOR_PROLOGUE);
    sim.holdStory = false;
    setPlayback(on, true);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const { targetId, question: line } = routeVisitorQuestion(speakerId, draft.trim());
    if (!entered || !line || submitting.current) return;
    const toScribe = targetId === SCRIBE_ID;
    const targetName = names.get(targetId) ?? speakerName;
    if (toScribe) setSpeakerId(SCRIBE_ID);
    submitting.current = true;
    waitingForReply.current = true;
    // Let the visitor's turn have the floor instead of starting a new ambient narration.
    sim.holdStory = true;
    setDraft('');
    setNotice('');
    setWaiting(true);
    setPendingSpeaker('');
    try {
      await sim.withVisitorSpeechFloor(async () => {
        setPendingSpeaker(targetName);
        const previousReplies = new Set(visitorThread(sim.conversations, sim.player.id, castIds).filter(({ senderId }) => senderId === targetId).map(({ id }) => id));
        // Only this deliberate visitor turn uses the configured private provider.
        // The opening, band and ambient village stay on the local story path.
        const previous = sim.modelSettings;
        const usePrivateDialogue = !toScribe && PRIVATE_ROUTES && dialogue && !previous.localApiEnabled;
        if (usePrivateDialogue) sim.updateSettings({
          ...previous,
          inferenceMode: 'local-api',
          localApiEnabled: true,
          localApiProvider: dialogue.id === 'ollama' ? 'ollama' : 'custom',
          localApiUrl: `${location.origin}${PRIVATE_ROUTES}/dialogue`,
          localApiModel: dialogue.model,
          localApiKey: '',
        });
        try {
          if (toScribe) await sim.sendUserTextToScribe(line, sound, answerVisitorScribe(line, isWholeMapEavesdrop(sim.modelSettings.proximityRadiusTiles)));
          else await sim.sendUserTextToVillager(targetId, line, sound, false);
          const reply = visitorThread(sim.conversations, sim.player.id, castIds).find(({ id, senderId }) => senderId === targetId && !previousReplies.has(id));
          if (!reply) setNotice(usePrivateDialogue ? `${dialogue.label} returned no spoken reply. You can try again.` : 'No reply yet. You can try again.');
        } catch {
          setNotice(usePrivateDialogue ? `${dialogue.label} couldn’t answer. You can try again.` : `${targetName} couldn’t answer. You can try again.`);
        } finally {
          if (usePrivateDialogue && sim.modelSettings.localApiUrl.endsWith(`${PRIVATE_ROUTES}/dialogue`)) {
            sim.updateSettings({ ...sim.modelSettings,
              inferenceMode: previous.inferenceMode, localApiEnabled: previous.localApiEnabled,
              localApiProvider: previous.localApiProvider, localApiUrl: previous.localApiUrl,
              localApiModel: previous.localApiModel, localApiKey: previous.localApiKey,
            });
          }
        }
      });
    } finally {
      waitingForReply.current = false;
      sim.holdStory = welcomePending.current;
      submitting.current = false;
      setWaiting(false);
    }
  }

  return (
    <div className="zmaiovo" ref={appFrame} data-large-text={largeText || undefined}>
      <div className="z-cloth">
        <header className="z-header">
          <span className="z-mark" aria-hidden="true">✣</span>
          <h1 className="sr-only">Zmaiovo: A village in drought</h1>
          <nav aria-label="The village and its story">
            <button type="button" aria-current={view === 'village' ? 'page' : undefined} onClick={() => setView('village')}>Village</button>
            <button type="button" disabled={!entered} aria-current={view === 'loom' ? 'page' : undefined} onClick={() => setView('loom')}>Loom</button>
          </nav>
          <div className="z-tools">
            <button type="button" className="z-audio" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} aria-pressed={sound} onClick={() => entered ? setPlayback(!sound, !welcomeSpoken.current) : enter(true)}>
              {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </button>
            <button type="button" className="z-settings-toggle" aria-label="Settings" aria-haspopup="dialog" onClick={() => preferences.current?.showModal()}>
              <Settings2 aria-hidden="true" />
            </button>
            <button type="button" className="z-help-toggle" aria-label="Help" aria-haspopup="dialog" onClick={() => help.current?.showModal()}>
              <CircleHelp aria-hidden="true" />
            </button>
          </div>
        </header>
        <main className="z-world" data-entered={entered} aria-label="Zmaiovo village and story">
          <div className="z-map">
            <VillageView sim={sim} villagers={cast} settings={settings} aestheticSettings={AESTHETIC}
              sidebarOpen={false} visitorView visitorSpeakerId={speakerId} onVisitorSpeakerChange={setSpeakerId}
              onUpdateSettings={updateSettings} onOpenMonitor={() => undefined} />
            {!entered ? (
              <div className="z-entry">
                <div className="z-entry-paper">
                  <span className="z-flower" aria-hidden="true">✣</span>
                  <h2>Zmaiovo</h2>
                  <p className="z-subtitle">A village in drought</p>
                  <p className="z-entry-voice">The Scribe</p>
                  <p className="z-prologue">{VISITOR_PROLOGUE}</p>
                  <button type="button" className="z-primary" onClick={() => enter(true)}><Volume2 aria-hidden="true" /> Enter with sound</button>
                  <button type="button" className="z-quiet" onClick={() => enter(false)}>Enter quietly</button>
                </div>
              </div>
            ) : null}
          </div>
          {entered ? (
          <div className="z-panel">
            <div className="z-log">
              <aside className="z-recent" ref={chatLog} hidden={view !== 'village'} aria-label="Conversation" aria-live="polite" tabIndex={0} onScroll={(event) => {
                const log = event.currentTarget;
                readingLatest.current = log.scrollHeight - log.clientHeight - log.scrollTop < 32;
              }}>
                {lines.length ? <Thread lines={lines} visitorId={sim.player.id} names={names} /> :
                  <p className="z-recent-empty">Your conversations appear here. The <button type="button" onClick={() => setView('loom')}>Loom</button> also keeps the village’s story.</p>}
              </aside>
              <section className="z-loom" hidden={view !== 'loom'} aria-label="The Loom log" tabIndex={0}>
              <div className="z-loom-head">
                <span className="z-flower" aria-hidden="true">✣</span>
                <h2>The Loom</h2>
                <p>The Scribe, the villagers, and you.</p>
              </div>
              {story.length ? (
                <ol className="z-thread">
                  {story.map((line) => (
                    <li key={line.key} className={line.kind === 'narration' ? 'z-narration' : undefined}>
                      <span className="z-stitch" aria-hidden="true">✣</span>
                      <div>
                        <strong>{line.senderId === sim.player.id ? `You${line.addresseeId && names.has(line.addresseeId) ? ` → ${names.get(line.addresseeId)}` : ''}` : line.senderName}:</strong>
                        {' '}<span className="z-utterance">{line.text}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="z-empty">The story begins when you enter the village.</p>}
              </section>
            </div>
            <form className="z-compose" onSubmit={send}>
              <div className="z-recipient">
                <label htmlFor="z-speaker">Talk to</label>
                <div className="z-speaker-picker">
                  <select id="z-speaker" value={speakerId} onChange={(event) => setSpeakerId(event.target.value)}>
                    {[...names].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </div>
              </div>
              <div className="z-input">
                <input id="z-question" aria-label={`Say something to ${speakerName}`} placeholder={`Say something to ${speakerName}…`} value={draft}
                  maxLength={280} onChange={(event) => setDraft(event.target.value)} enterKeyHint="send" />
                <button type="submit" aria-label={`Send to ${speakerName}`} disabled={waiting || !draft.trim()}>
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              {dialogue ? <p className="z-notice">Private text test · {dialogue.label}{dialogue.id === 'pratt' ? ' receives this exchange.' : ' runs on this Mac.'}</p> : null}
              {waiting || notice ? <p className="z-notice" role="status">{notice || (pendingSpeaker ? `${pendingSpeaker} is listening…` : 'Waiting for a pause…')}</p> : null}
              {sound && lightVoiceStatus === 'loading' ? (
                <p className="z-notice" role="status">Preparing Light Voice…</p>
              ) : null}
              {sound && (lightVoiceStatus === 'error' || lightVoiceStatus === 'unloaded') ? (
                <p className="z-notice" role="status">Light Voice is unavailable. <button type="button" className="underline" onClick={() => setPlayback(true, true)}>Retry voice</button></p>
              ) : null}
            </form>
          </div>
          ) : null}
        </main>
        <dialog ref={preferences} className="z-help" aria-labelledby="z-settings-title" onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
          <section className="z-help-paper">
            <h2 id="z-settings-title">Settings</h2>
            <div className="z-setting">
              <label htmlFor="z-listening">Listening range</label>
              <select id="z-listening" value={settings.proximityRadiusTiles} onChange={(event) => updateSettings({ proximityRadiusTiles: Number(event.target.value) })}>
                <option value={EAVESDROP_WHOLE_MAP_RADIUS}>Whole village</option>
                <option value={DEFAULT_MODEL_SETTINGS.proximityRadiusTiles}>Nearby</option>
              </select>
            </div>
            <label className="z-setting"><span>Village music</span><input type="checkbox" checked={musicOn} onChange={(event) => {
              setMusicOn(event.target.checked);
              villageMusic.setEnabled(sound && event.target.checked, { remember: false });
            }} /></label>
            <label className="z-setting"><span>Larger story text</span><input type="checkbox" checked={largeText} onChange={(event) => setLargeText(event.target.checked)} /></label>
            <form method="dialog"><button className="z-primary" type="submit">Close</button></form>
          </section>
        </dialog>
        <dialog ref={help} className="z-help" aria-labelledby="z-help-title" onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
          <section className="z-help-paper">
            <span className="z-flower" aria-hidden="true">✣</span>
            <h2 id="z-help-title">Zmaiovo</h2>
            <p className="z-subtitle">A village in drought</p>
            <dl>
              {VISITOR_HELP.map(({ title, text }) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
            </dl>
            {entered ? <button className="z-help-ask" type="button" onClick={() => {
              help.current?.close();
              setSpeakerId(SCRIBE_ID);
              document.getElementById('z-question')?.focus();
            }}>Ask the Scribe</button> : null}
            <form method="dialog"><button autoFocus className="z-primary" type="submit">Close</button></form>
          </section>
        </dialog>
        {import.meta.env.DEV && entered ? <OpenAILiveDemo sim={sim} onBrainSettings={updateSettings} /> : null}
      </div>
    </div>
  );
}
