import { chosenMeeting, pledgeRecord, scribeIntent } from '../app/scribeDirector';
import { connectVisitor } from '../app/visitorControls';
import { createBrowserBrain, type AgentTurn } from '../app/browserBrain';
import { VillageWalks, requestMeeting } from '../app/social/walks';
import { perform, rolePrompt } from '../app/social/brain';
import { SocialHistory } from './SocialHistory';
import { Network, Pause, Play } from 'lucide-react';
import { SocialVillage, type TravelerMove } from '../app/social/simulation';
import { CAST, isPerson, visitorNames, storyText, PROPOSALS, rules } from '../app/social/cast';
import { SocialActions } from './SocialActions';
import { useEffect, useMemo, useRef, useState, useLayoutEffect, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { ArrowDown, ArrowRight, Check, ChevronDown, CircleHelp, MessageCircle, Mic, RotateCcw, Settings2, Square, UserRound, Volume2, VolumeX } from 'lucide-react';
import { getAudioContext, resumeExistingPlayback } from '../ai/audioPipeline';
import { brainRouter } from '../ai/brainRouter';
import { chatWithExternalApi } from '../ai/localApiClient';
import { omniEngine } from '../ai/omniEngine';
import { setDip } from '../ai/mixer';
import { phononEngine } from '../ai/phononEngine';
import { setPhononRoster } from '../ai/phononVoiceRecipe';
import { actorFor, initialCasting } from '../art/needle/casting';
import { stitchedHead } from '../art/needle/rig';
import { createBrowserSimulation } from '../app/browserSimulation';
import { startMusicEar } from '../app/musicEar';
import { startSimulationDriver } from '../app/simulationDriver';
import { createVisitorAudioHandoff, visitorBrowserAudioSession } from '../app/visitorAudioHandoff';
import { canAcceptTemporaryKey, createTemporaryKeySession, openRouterProblemMessage } from '../app/visitorTemporaryKey';
import { useVisitorLocalBrains } from '../app/useVisitorLocalBrains';
import { appleMobile, BRAIN_LABELS, LIQUID_SMALL_MODEL, observedBrain, OMNI_MODEL, replyBrainSettings, type BrainLane, type VisitorBrain } from '../app/visitorBrain';
import { appendDictation, createDictation, dictationConstructor, DRAFT_LIMIT, type DictationStage } from '../app/visitorDictation';
import { visitorThread, type VisitorLine } from '../app/visitorThread';
import { loomDialogueText, VisitorChronicle, VISITOR_PROLOGUE, type ChronicleLine } from '../app/visitorChronicle';
import { answerVisitorScribe, routeVisitorQuestion, SCRIBE_ID, VISITOR_HELP } from '../app/visitorScribe';
import { DEFAULT_MODEL_SETTINGS } from '../data/defaultData';
import { EAVESDROP_WHOLE_MAP_RADIUS, isWholeMapEavesdrop } from '../engine/spatialMix';
import { EVERYONE_ID, type ModelSettings } from '../engine/types';
import { villageMusic } from '../music/villageMusic';
import { DEFAULT_AESTHETIC_SETTINGS } from '../utils/aestheticThemes';
import { DEFAULT_WORLD_PACK_ID, findWorldPack } from '../world/packs';
import { OpenAILiveDemo } from './OpenAILiveDemo';
import { VillageView } from './VillageView';
import { openAIModels } from '../app/openAIModels';
import VisitorOpenRouter from './VisitorOpenRouter';
import './visitor.css';

const HOSTED_OMNI = (() => {
  try {
    const expiresAt = Number(import.meta.env.VITE_HOSTED_OMNI_EXPIRES_AT || 0);
    if (expiresAt && Date.now() >= expiresAt * 1000) return '';
    const url = new URL(import.meta.env.VITE_HOSTED_OMNI_URL || '');
    if (url.protocol === 'https:' && ['.workers.dev', '.modal.run', '.modal.direct'].some((suffix) => url.hostname.endsWith(suffix)) && !url.port &&
        url.pathname === '/' && !url.username && !url.password && !url.hash && !url.search) return url.origin + '/v1';
  } catch { /* no hosted pilot configured */ }
  return '';
})();

const AESTHETIC = { ...DEFAULT_AESTHETIC_SETTINGS, characterScale: 1.3, showDecorations: false };

/** Always begin from the authored world, never the research studio's saved world or API settings. */
function newVisit(prologue: string, seed?: number, restored?: DebugTools) {
  const pack = findWorldPack(DEFAULT_WORLD_PACK_ID)!.build();
  const state = restored?.state;
  const social = restored && state ? restored.restoreStory(state) : new SocialVillage(seed ?? (Number(new URLSearchParams(location.search).get('seed')) || 27));
  const cast = (pack.cast ?? []).map(person => isPerson(person.id) ? {
    ...person, ...(person.id === 'stoyan' ? { role: 'Miller' } : {}),
    name: seed !== undefined ? CAST[person.id].name : person.id === 'stoyan' ? 'Stoyan' : person.name,
    identity: storyText(CAST[person.id].history), plan: storyText(CAST[person.id].motive), voiceStyle: storyText(CAST[person.id].voice),
  } : person);
  pack.context.premise = prologue;
  const settings: ModelSettings = {
    ...DEFAULT_MODEL_SETTINGS,
    ...(seed !== undefined ? { narratorName:visitorNames.scribe, playerName:visitorNames.traveler } : {}),
    inferenceMode: 'story-sim',
    localApiEnabled: false,
    autoLoadCachedModel: false,
    voiceEngine: 'light',
    enableWebSpeechFallback: false,
    enableOmniTts: false,
    interludeSeconds: 10,
    proximityRadiusTiles: EAVESDROP_WHOLE_MAP_RADIUS,
  };
  const sim = createBrowserSimulation(pack.map, cast, structuredClone(state?.conversations ?? []), settings, pack.context, { timers: 'sim' });
  if (state) {
    sim.storySet = true;
    sim.directorFrozen = sim.paused = true;
    if (!state.conversations?.length) {
      void sim.playSocialTurn([{text:prologue}, ...social.lines.slice(rules.events.length)], false, true);
    }
  }
  sim.holdStory = true;
  sim.socialScene = social;
  sim.socialWalks = new VillageWalks(sim, social);
  return { sim, cast, settings, social };
}

type DebugTools = ReturnType<typeof import('./VillageInspector').loadInspector>;
export default function VisitorApp({ debug }: { debug?: DebugTools }) {
  const prologue = debug?.prologue ?? VISITOR_PROLOGUE;
  const [{ sim, cast, social, settings: initial }, setVisit] = useState(() => newVisit(prologue, debug?.seed, debug));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [speed, setSpeed] = useState(0);
  const rate = historyOpen ? speed : 0;
  const [paused, setPaused] = useState(!!debug?.state);
  const [turn, setTurn] = useState(social.turn);
  const [visitNumber, setVisitNumber] = useState(0);
  const activeVisit = useRef(sim);
  const [confirmReset, setConfirmReset] = useState(false);
  const [settings, setSettings] = useState(initial);
  const [entered, setEntered] = useState(!!debug?.state);
  const [sound, setSound] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [largeText, setLargeText] = useState(false);
  const [lightVoiceStatus, setLightVoiceStatus] = useState(() => phononEngine.getProgress().status);
  const [loomOpen, setLoomOpen] = useState(true);
  const [response, setResponse] = useState('');
  const [draft, setDraft] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [trails, setTrails] = useState(false);
  const [pending, setPending] = useState<{ next: SocialVillage; direct: boolean }>();
  useLayoutEffect(() => {
    sim.paused = paused;
    sim.socialWalks!.showTrails = trails;
    sim.speedMultiplier = rate || 1;
  }, [sim, paused, trails, rate]);
  const [composerCover, setComposerCover] = useState(0);
  const [atLatest, setAtLatest] = useState(true);
  const loomVisible = entered && loomOpen && !historyOpen;
  const composerVisible = entered && composerOpen;
  const [waiting, setWaiting] = useState(false);
  const [notice, setNotice] = useState('');
  const [micStage, setMicStage] = useState<DictationStage>('idle');
  const [micNote, setMicNote] = useState('');
  const dictationRecipient = useRef<string | null>(null);
  const deliverDictation = useRef<(text: string, autoSend: boolean) => void>(() => {});
  const [audioHandoff] = useState(() => createVisitorAudioHandoff({
    session: () => visitorBrowserAudioSession(navigator),
    visible: () => !document.hidden,
    resume: resumeExistingPlayback,
  }));
  const [dictation] = useState(() => {
    const Speech = dictationConstructor(window as Window & Parameters<typeof dictationConstructor>[0]);
    return Speech ? createDictation(Speech, document.documentElement.lang, {
      stage: (stage) => {
        if (stage === 'starting') audioHandoff.capture();
        else if (stage === 'idle') audioHandoff.release();
        if (stage === 'starting' || stage === 'idle') villageMusic.holdForVisitor('dictation', stage !== 'idle');
        for (const bus of ['voices', 'narrator', 'guide'] as const) {
          setDip(bus, 'visitor-dictation', stage === 'idle' ? 1 : 0, stage === 'idle' ? .15 : 0);
        }
        setMicStage(stage);
      },
      text: (text, autoSend) => deliverDictation.current(text, autoSend),
      note: setMicNote,
    }) : null;
  });
  const micActive = micStage !== 'idle';
  const privateBrains = useVisitorLocalBrains();
  const [temporaryModel, setTemporaryModel] = useState<string | null>(null);
  const [temporaryAllowed, setTemporaryAllowed] = useState(false);
  const hostedInput = useRef<HTMLInputElement>(null);
  const hostedCode = useRef('');
  const [hostedReady, setHostedReady] = useState(false);
  const [omniVoice, setOmniVoice] = useState(false);
  const [hostedCheck, setHostedCheck] = useState('');
  const [checkingHosted, setCheckingHosted] = useState(false);
  const [routerSelection, setRouterSelection] = useState('');
  const temporaryInput = useRef<HTMLInputElement>(null);
  const [temporaryKey] = useState(() => createTemporaryKeySession(setTemporaryModel, () => canAcceptTemporaryKey(window, navigator)));
  const [brain, setBrain] = useState<VisitorBrain>('story');
  const [controlsEnabled, setControlsEnabled] = useState(() => import.meta.env.DEV &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('agent') === '1');
  const [agentTurn, setAgentTurn] = useState<AgentTurn | null>(null);
  const agent = useMemo(() => brain === 'browser-agent' && entered ? createBrowserBrain(setAgentTurn, () => {
    setBrain('story');
    setNotice('Browser agent timed out. Story Sim resumed.');
  }) : null, [brain, entered]);
  useEffect(() => agent?.connect(), [agent]);
  const [omniProgress, setOmniProgress] = useState(() => omniEngine.progress);
  const [smallProgress, setSmallProgress] = useState(() => brainRouter.textProgress);
  const [startingBrain, setStartingBrain] = useState<'omni' | 'liquid-small' | null>(null);
  const [loadNote, setLoadNote] = useState('');
  const [lastReply, setLastReply] = useState('');
  const handheldApple = appleMobile(navigator);
  const omniLoading = startingBrain === 'omni' || omniProgress.status === 'loading';
  const smallLoading = startingBrain === 'liquid-small' || smallProgress.status === 'loading';
  const loadAbort = useRef<AbortController | null>(null);
  const smallDeadline = useRef<ReturnType<typeof setTimeout> | undefined>();
  const [openAIModel, setOpenAIModel] = useState(openAIModels[0].id);
  const selectedLane: BrainLane | undefined =
    brain === 'browser-agent' ? (agent ? { id: brain, textOverride: agent.ask('Village', social.turn, social.describe()) } : undefined) :
    brain === 'story' ? { id: 'story' } :
    brain === 'omni' ? (omniProgress.status === 'ready' ? { id: 'omni', omniVoice } : undefined) :
    brain === 'liquid-small' ? (smallProgress.status === 'ready' ? { id: brain } : undefined) :
    brain === 'openrouter-session' ? (temporaryModel && temporaryAllowed
      ? { id: brain, model: temporaryModel, textOverride: temporaryKey.settings } : undefined) :
    brain === 'hosted-omni' ? (hostedReady && HOSTED_OMNI ? {
      id: brain, model: 'liquid-omni', baseUrl: HOSTED_OMNI, accessCode: hostedCode.current, omniVoice,
    } : undefined) :
    privateBrains.lane(brain);
  if (selectedLane?.id === 'openai') selectedLane.model = openAIModel;
  const [remotePlay, setRemotePlay] = useState(false);
  const remote = !['browser-agent','story','omni','liquid-small','ollama'].includes(brain);
  const villageLane = remote && !remotePlay ? undefined : selectedLane;
  const [casting] = useState(initialCasting);
  const [speakerId, setSpeakerId] = useState(SCRIBE_ID);
  const [pendingSpeaker, setPendingSpeaker] = useState('');
  const [chronicle] = useState(() => new VisitorChronicle(debug?.state?.loom));
  const [story, setStory] = useState<ChronicleLine[]>(() => chronicle.capture(sim.conversations, sim.player.id));
  const welcomeSpoken = useRef(false);
  const names = useMemo(() => new Map([
    [SCRIBE_ID, initial.narratorName], [EVERYONE_ID, 'Everyone'],
    ...cast.map(({ id, name }) => {
      const actor = actorFor(casting, id);
      return [id, actor && actor.name !== name && !debug ? actor.name + ' as ' + name : name] as const;
    }),
  ]), [cast, casting, initial.narratorName, debug]);
  const loomHeads = useMemo(() => {
    const heads = new Map<string, string>();
    if (!entered) return heads;
    for (const { id } of [...cast, sim.player]) {
      const head = stitchedHead(id, casting);
      if (head) heads.set(id, head.toDataURL());
    }
    return heads;
  }, [cast, entered, sim.player, casting]);
  const placeNamesByTag = useMemo(() => new Map(
    (sim.map.pointsOfInterest ?? []).map(({ tag, label }) => [tag.toLowerCase(), label]),
  ), [sim.map]);
  const castIds = useMemo(() => new Set(names.keys()), [names]);
  const speakerName = names.get(speakerId) ?? 'the village';
  const help = useRef<HTMLDialogElement>(null);
  const preferences = useRef<HTMLDialogElement>(null);
  const appFrame = useRef<HTMLDivElement>(null);
  const loomLog = useRef<HTMLElement>(null);
  const composer = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const openComposerButton = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const readingLatest = useRef(true);
  const scrollIntentUntil = useRef(0);
  const submitting = useRef(false);
  const welcomePending = useRef(false);
  const audioChoiceEpoch = useRef(0);
  const [performing, setPerforming] = useState(false);
  const socialBusy = useRef(false);

  useEffect(() => {
    // No other tab or frame should be able to read a pasted credential.
    if (window.opener) window.opener = null;
    const forget = () => {
      hostedCode.current = '';
      setHostedReady(false);
      if (hostedInput.current) hostedInput.current.value = '';
      temporaryKey.clear();
      if (temporaryInput.current) temporaryInput.current.value = '';
    };
    const check = () => {
      const safe = canAcceptTemporaryKey(window, navigator);
      setTemporaryAllowed(safe);
      if (!safe) forget();
    };
    check();
    window.addEventListener('pagehide', forget);
    navigator.serviceWorker?.addEventListener('controllerchange', check);
    return () => {
      window.removeEventListener('pagehide', forget);
      navigator.serviceWorker?.removeEventListener('controllerchange', check);
      forget();
    };
  }, [temporaryKey]);

  useEffect(() => {
    const cancel = () => dictation?.cancel();
    const onVisibility = () => {
      if (document.hidden) cancel();
      else audioHandoff.foreground();
    };
    window.addEventListener('pagehide', cancel);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', cancel);
      document.removeEventListener('visibilitychange', onVisibility);
      cancel();
      audioHandoff.dispose();
    };
  }, [dictation, audioHandoff]);

  useEffect(() => omniEngine.subscribe(setOmniProgress), []);
  useEffect(() => brainRouter.subscribeTextStatus((progress) => {
    setSmallProgress(progress);
    if (progress.status === 'ready' || progress.status === 'error') {
      clearTimeout(smallDeadline.current);
      setStartingBrain((previous) => previous === 'liquid-small' ? null : previous);
    }
  }), []);

  async function loadOmni() {
    if (loadAbort.current || omniLoading || smallLoading || omniEngine.isReady()) return;
    setLoadNote('');
    setStartingBrain('omni');
    const abort = new AbortController();
    loadAbort.current = abort;
    const timeout = setTimeout(() => abort.abort(), 5 * 60_000);
    try {
      brainRouter.terminateTextWorker();
      await omniEngine.load(OMNI_MODEL, undefined, { remember: false, signal: abort.signal });
    } catch { /* the loader emits its error to Settings */ }
    finally { clearTimeout(timeout); loadAbort.current = null; setStartingBrain(null); }
  }

  async function loadSmall() {
    if (omniLoading || smallLoading || smallProgress.status === 'ready') return;
    setLoadNote('');
    setStartingBrain('liquid-small');
    // Only one model should reserve GPU memory at a time.
    if (omniEngine.isReady()) await omniEngine.unload();
    try {
      brainRouter.loadTextModel(LIQUID_SMALL_MODEL, 'q4', { remember: false });
      smallDeadline.current = setTimeout(() => stopSmall('Loading timed out. Try again or use Story Sim.'), 4 * 60_000);
    } catch { stopSmall('This browser couldn’t start the model worker.'); }
  }

  function stopSmall(note = 'Load stopped.') {
    clearTimeout(smallDeadline.current);
    brainRouter.terminateTextWorker();
    setStartingBrain(null);
    setLoadNote(note);
  }

  function changeBrain(id: VisitorBrain) {
    if (temporaryInput.current) temporaryInput.current.value = '';
    if (brain === 'omni' && id !== 'omni') loadAbort.current?.abort();
    setRemotePlay(false);
    setBrain(id);
    setNotice('');
    setLoadNote('');
  }

  useEffect(() => {
    setPhononRoster(cast);
    return phononEngine.subscribe(({ status }) => setLightVoiceStatus(status));
  }, [cast]);

  useEffect(() => {
    const stopDriver = startSimulationDriver(() => sim);
    const stopEar = startMusicEar(() => sim, { autoStart: false });
    const stopThread = sim.subscribe(() => {
      if (activeVisit.current === sim) setStory(chronicle.capture(sim.conversations, sim.player.id));
    });
    return () => { stopThread(); stopEar(); stopDriver(); };
  }, [sim, chronicle]);

  // iOS changes the visual viewport when its keyboard opens, not always the layout viewport.
  useEffect(() => {
    const viewport = window.visualViewport;
    const frame = appFrame.current;
    if (!viewport || !frame) return;
    let restingHeight = viewport.height;
    let restingWidth = viewport.width;
    const fit = () => {
      if (document.activeElement !== inputRef.current || Math.abs(viewport.width - restingWidth) > 32) {
        restingHeight = viewport.height;
        restingWidth = viewport.width;
      }
      if (viewport.scale === 1) {
        frame.style.setProperty('--z-view-height', `${viewport.height}px`);
        frame.style.setProperty('--z-view-top', `${Math.max(0, viewport.offsetTop)}px`);
        frame.toggleAttribute('data-keyboard', document.activeElement === inputRef.current && Math.max(restingHeight, window.innerHeight) - viewport.height > 110);
      } else {
        frame.style.removeProperty('--z-view-height');
        frame.style.removeProperty('--z-view-top');
        frame.removeAttribute('data-keyboard');
      }
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    const onBlur = () => frame.removeAttribute('data-keyboard');
    // Input is mounted after entry; capture blur at the frame instead.
    const onFocusOut = (event: FocusEvent) => { if (event.target === inputRef.current) onBlur(); };
    frame.addEventListener('focusout', onFocusOut);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      frame.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  useLayoutEffect(() => {
    const form = composer.current;
    if (!composerVisible || !form) {
      setComposerCover(0);
      return;
    }
    const measure = () => setComposerCover(loomVisible ? Math.max(0, form.offsetHeight - (dock.current?.offsetHeight ?? 0)) : 0);
    const observer = new ResizeObserver(measure);
    observer.observe(form);
    if (dock.current) observer.observe(dock.current);
    measure();
    return () => observer.disconnect();
  }, [composerVisible, loomVisible]);

  useLayoutEffect(() => {
    const log = loomLog.current;
    if (loomVisible && log && readingLatest.current) log.scrollTop = log.scrollHeight;
  }, [story, composerCover, largeText, loomVisible]);

  useLayoutEffect(() => {
    const log = loomLog.current;
    if (!log || !loomVisible) return;
    const observer = new ResizeObserver(() => {
      if (readingLatest.current && log.clientHeight) log.scrollTop = log.scrollHeight;
    });
    observer.observe(log);
    return () => observer.disconnect();
  }, [loomVisible]);

  const noteScroll = () => {
    scrollIntentUntil.current = performance.now() + 1600;
  };

  const trackLog = (log: HTMLElement) => {
    if (log.hidden || !log.clientHeight) return;
    const nearEnd = log.scrollHeight - log.clientHeight - log.scrollTop < 28;
    // Keyboard resizes and visibility changes aren't an intentional scroll.
    if (!nearEnd && performance.now() > scrollIntentUntil.current) return;
    if (readingLatest.current === nearEnd) return;
    readingLatest.current = nearEnd;
    setAtLatest(nearEnd);
  };

  const jumpToLatest = () => {
    readingLatest.current = true;
    scrollIntentUntil.current = 0;
    setAtLatest(true);
    const log = loomLog.current;
    if (log) log.scrollTop = log.scrollHeight;
    log?.focus({ preventScroll: true });
  };

  const openComposer = () => {
    flushSync(() => { setHistoryOpen(false); setComposerOpen(true); });
    if (!window.matchMedia('(pointer: coarse)').matches) inputRef.current?.focus({ preventScroll: true });
  };

  const closeComposer = () => {
    dictation?.cancel();
    setMicNote('');
    inputRef.current?.blur();
    flushSync(() => setComposerOpen(false));
    openComposerButton.current?.focus({ preventScroll: true });
  };

  const updateSettings = (patch: Partial<ModelSettings>, target = sim) => {
    const next = { ...target.modelSettings, ...patch };
    target.updateSettings(next);
    setSettings(next);
  };

  function setPlayback(on: boolean, welcome = false, visit = sim) {
    const epoch = ++audioChoiceEpoch.current;
    welcomePending.current = false;
    audioHandoff.playback(on);
    setSound(on);
    updateSettings({ enableOmniTts: on && phononEngine.isReady() }, visit);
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
    if (welcome && !welcomeSpoken.current) welcomePending.current = true;
    // Open the village immediately. Do not queue browser speech while the local voice loads.
    void phononEngine.load().then(async () => {
      if (audioChoiceEpoch.current !== epoch) return;
      updateSettings({ enableOmniTts: true }, visit);
      if (!welcome || welcomeSpoken.current) return;
      welcomeSpoken.current = true;
      welcomePending.current = true;
      visit.holdStory = true;
      try {
        // Separate stitched paragraphs give the local voice natural breaths.
        await visit.withVisitorSpeechFloor(async () => {
          for (const paragraph of prologue.split('\n\n')) {
            if (audioChoiceEpoch.current !== epoch) break;
            await brainRouter.speakNarration(paragraph, visit.modelSettings);
          }
        });
      } finally {
        if (activeVisit.current === visit) {
          welcomePending.current = false;
        }
      }
    }).catch(() => {
      if (audioChoiceEpoch.current === epoch) welcomePending.current = false;
      // The voice status below offers a retry; the music and typed story still work.
      if (audioChoiceEpoch.current === epoch) updateSettings({ enableOmniTts: false }, visit);
    });
  }

  async function advance(move?: TravelerMove) {
    if (sim.directorFrozen || socialBusy.current || submitting.current || activeVisit.current !== sim) return;
    socialBusy.current = true;
    setPerforming(true);
    try {
      await sim.withVisitorSpeechFloor(async () => {
        if (activeVisit.current !== sim) return;
        const before = social.lines.length;
        const model = villageLane && replyBrainSettings(sim.modelSettings, villageLane);
        let source: import('../engine/types').ChatMessage['source'];
        const think = async (role: string, task: string) => {
          if (activeVisit.current !== sim || !model) throw new Error('Visit ended');
          const part = role.match(/You play ([^.]+)\./)?.[1] ?? 'Scribe';
          const settings = agent ? { ...model, visitorTextOverride: agent.ask(part, social.turn, social.describe()) } : model;
          const result = await brainRouter.socialText(role + '\n' + sim.socialWalks!.describe(), task, settings);
          if (!result) throw new Error('Brain unavailable');
          source = result.source;
          return result.text;
        };
        const next = !move && pending ? pending.next : social.preview();
        const direct = !!move || !!pending?.direct;
        if (move) {
          if (!next.talk(move)) {
            setNotice('Give them a little time, or ask someone else.');
            return;
          }
          setNotice('');
          if ((move.type === 'send' || move.type === 'ask') && move.text) setDraft('');
          if (composerVisible) { closeComposer(); setLoomOpen(true); }
        } else if (!pending) {
          await next.step(model ? async (person, options) => {
            const prompt = options.map((option,i) => (i+1) + '. ' + option).join('\n');
            const answer = await think(rolePrompt(social, person), 'Choose your next move and whom to seek out. A distant listener costs walking time. Reply with one number only.\n' + prompt);
            return Number(answer.trim().match(/^([1-5])(?:[.)]|$)/)?.[1]) - 1;
          } : undefined);
        }
        if (activeVisit.current !== sim) return;
        const walks = sim.socialWalks!;
        if (move || !pending) walks.plan(next.lines.slice(before), next);
        if (sim.directorFrozen || !walks.ready || (sim.paused && !direct)) {
          setPending({ next, direct });
          return;
        }
        setPending(undefined);
        social.commit(next);
        if (model && move?.type !== 'send') await perform(social, before, think, BRAIN_LABELS[brain], () => source, !remote && !agent);
        if (activeVisit.current !== sim) return;
        setTurn(social.turn);
        try {
          await sim.playSocialTurn(social.lines.slice(before), direct, !!rate);
        } finally {
          walks.release();
        }
      });
    } catch {
      if (activeVisit.current === sim) setNotice('The voice paused. You can keep reading the Loom.');
    } finally {
      if (activeVisit.current === sim) { socialBusy.current = false; setPerforming(false); }
    }
  }

  useEffect(() => {
    if (!entered || paused || composerVisible || waiting || micActive || performing) return;
    // Give each line a reading beat after speech, and the Traveler time to answer.
    const words = social.lines.at(-1)?.text.split(/\s+/).length ?? 0;
    const beat = social.hasRequest ? 450 : (social.waitingForTraveler || social.awaitingChallenge) ? 20000 : !turn || sim.modelSettings.enableOmniTts ? 1250 : Math.min(8500, Math.max(3600, words * 270));
    const delay = pending ? (rate ? 16 : 100) : beat / (rate || 1);
    const timer = window.setInterval(() => {
      if (!pending && !social.hasRequest && sim.socialWalks!.celebrating) return;
      if ((!pending || sim.socialWalks!.ready) && !document.hidden && !document.querySelector('dialog[open]') && !welcomePending.current) void advance();
    }, delay);
    return () => window.clearInterval(timer);
  }, [sim, pending, entered, paused, composerVisible, waiting, micActive, turn, performing, sound, rate, brain, !!villageLane, remotePlay]);

  function enter(on: boolean) {
    setEntered(true);
    sim.openWithAuthoredPrologue(prologue);

    setPlayback(on, true);
  }

  async function testHosted() {
    if (!HOSTED_OMNI || !hostedCode.current || checkingHosted) return;
    const code = hostedCode.current;
    setCheckingHosted(true);
    setHostedCheck('');
    try {
      const reply = await chatWithExternalApi({ baseUrl: HOSTED_OMNI, model: 'liquid-omni',
        apiKey: code, messages: [{ role: 'user', content: 'Reply with one word: ready.' }],
        maxTokens: 12, signal: AbortSignal.timeout(35000) });
      if (hostedCode.current === code) setHostedCheck(reply.text
        ? `Connected · ${(reply.durationMs / 1000).toFixed(1)}s`
        : 'Connected, but no text came back.');
    } catch (error) {
      const message = String(error);
      if (hostedCode.current === code) setHostedCheck(
        message.includes('HTTP 401') ? 'Access code rejected.'
          : message.includes('HTTP 410') ? 'Hosted test ended.'
          : message.includes('HTTP 429') ? 'Omni is busy. Try again shortly.'
          : message.includes('HTTP 503') ? 'Omni is warming up. Try again shortly.'
          : 'Could not reach hosted Omni. Try a normal browser tab.');
    } finally { setCheckingHosted(false); }
  }

  const omniVoiceControl = <label className="z-setting"><span>Omni voice for replies</span><span className="z-setting-check">
    <input type="checkbox" checked={omniVoice} onChange={(event) => setOmniVoice(event.target.checked)} />
    <span className="z-check-stitch" aria-hidden="true"><Check /></span>
  </span></label>;

  function resetVisit() {
    if (!entered || submitting.current) return;
    if (agent) changeBrain('story');
    const nextVisit = newVisit(prologue, debug?.seed);
    const keptSettings = { ...sim.modelSettings };
    // Retire the old simulation so delayed ambient turns cannot reappear in the new Loom.
    sim.holdStory = true;
    sim.updateSettings({ ...keptSettings, enableOmniTts: false });
    audioChoiceEpoch.current++;
    dictation?.cancel();
    brainRouter.flushAudioQueue();
    brainRouter.resetStoryMemory();
    villageMusic.resetStory();
    activeVisit.current = nextVisit.sim;
    nextVisit.sim.updateSettings(keptSettings);
    nextVisit.sim.openWithAuthoredPrologue(prologue);
    setHistoryOpen(false);
    setSpeed(0);
    setPaused(false);
    setResponse('');
    setTurn(0);
    setPerforming(false);
    socialBusy.current = false;
    chronicle.reset();
    setStory(chronicle.capture(nextVisit.sim.conversations, nextVisit.sim.player.id));
    setVisit(nextVisit);
    setVisitNumber((number) => number + 1);
    setSpeakerId(SCRIBE_ID);
    setPendingSpeaker('');
    setDraft('');
    setNotice('');
    setMicNote('');
    setLastReply('');
    setComposerOpen(false);
    setLoomOpen(true);
    setPending(undefined);
    readingLatest.current = true;
    scrollIntentUntil.current = 0;
    setAtLatest(true);
    welcomePending.current = false;
    welcomeSpoken.current = false;
    setConfirmReset(false);
    preferences.current?.close();
    setPlayback(sound, true, nextVisit.sim);
  }

  function send(event: FormEvent) {
    event.preventDefault();
    if (!micActive) void submitMessage(draft, speakerId);
  }

  async function submitMessage(originalDraft: string, recipient: string, dictated = false) {
    if (debug && !dictated && originalDraft.trimStart().startsWith('!')) {
      try {
        const result = debug.director.command(originalDraft);
        setResponse(typeof result === 'string' ? result : JSON.stringify(result,null,2));
        setDraft('');
        setNotice('');
      } catch (error) { setResponse(String(error)); }
      return;
    }
    setResponse('');
    if (sim.directorFrozen) { setNotice('Use !resume before speaking.'); return; }
    const { targetId, question: line } = routeVisitorQuestion(recipient, originalDraft.trim());
    if (!entered || !line || submitting.current) return;
    if (window.matchMedia('(pointer: coarse)').matches) inputRef.current?.blur();
    setMicNote('');
    const directed = targetId === SCRIBE_ID;
    const previous = directed && visitorThread(sim.conversations, sim.player.id, castIds).at(-1);
    const choice = previous && previous.scribeReply && previous.senderId === SCRIBE_ID && chosenMeeting(line, previous?.text);
    const request = requestMeeting(choice || (directed ? line.replace(/^scribe[, ]+/i, '') : originalDraft.trim()),targetId);
    if (request) {
      if (socialBusy.current) setNotice('Let this voice finish, then ask again.');
      else await advance({ type: 'send', request, text: choice || originalDraft.trim() });
      return;
    }
    if (brain === 'story' && isPerson(targetId) && /\b(what (?:do you need|would you need|do you want|would it take)|what are your terms)\b/i.test(line)) {
      if (socialBusy.current) setNotice('Let this voice finish, then ask again.');
      else await advance({ type: 'ask', target: targetId, text: line });
      return;
    }
    const toScribe = targetId === SCRIBE_ID;
    const toEveryone = targetId === EVERYONE_ID;
    const targetName = names.get(targetId) ?? speakerName;
    const record = toScribe && (brain === 'story' || scribeIntent(line) === 'record');
    const authoredAnswer = record ? pledgeRecord(line, social.publicPlans) ?? sim.socialWalks!.whereabouts(line) ?? answerVisitorScribe(line, isWholeMapEavesdrop(sim.modelSettings.proximityRadiusTiles)) : undefined;
    const socialAnswer = record && !authoredAnswer ? social.answer(line) ?? (brain === 'story' ? social.describe() : undefined) : undefined;
    const lane = (authoredAnswer || socialAnswer) && !selectedLane ? { id: 'story' as const } : selectedLane;
    if (!lane) {
      setDraft(originalDraft);
      setNotice('Set up the story brain in Settings. Draft kept.');
      return;
    }
    if (toScribe) setSpeakerId(SCRIBE_ID);
    submitting.current = true;

    villageMusic.holdForVisitor('reply', true);
    // Let the visitor's turn have the floor instead of starting a new ambient narration.
    sim.holdStory = true;
    setDraft('');
    setNotice('');
    setWaiting(true);
    setPendingSpeaker('');
    try {
      await sim.withVisitorSpeechFloor(async () => {
        setPendingSpeaker(targetName);
        const isReply = ({ senderId, villagerId }: VisitorLine) =>
          villagerId === targetId && (toEveryone ? senderId !== sim.player.id : senderId === targetId);
        const replies = () => visitorThread(sim.conversations, sim.player.id, castIds).filter(isReply);
        const previousReplies = new Set(replies().map(({ id }) => id));
        const replySettings = replyBrainSettings(sim.modelSettings, lane);
        if (agent && replySettings) {
          replySettings.visitorTextOverride = agent.ask(toScribe ? 'Scribe' : targetName, social.turn, social.briefing() + '\n' + sim.socialWalks!.describe());
        }
        const started = performance.now();
        try {
          if (toScribe) await sim.sendUserTextToScribe(line, sound, authoredAnswer ?? socialAnswer, authoredAnswer ? undefined : replySettings);
          else if (toEveryone) await sim.sendUserTextToEveryone(line, sound, replySettings);
          else await sim.sendUserTextToVillager(targetId, line, sound, false, replySettings);
          const reply = replies().reverse().find(({ id }) => !previousReplies.has(id));
          if (!reply) {
            setNotice('No reply. Try again or change brains in Settings.');
            setDraft((current) => current || originalDraft);
            return;
          }
          const source = observedBrain(lane.id, reply.source);
          const name = source === 'openrouter-session' && lane.model ? lane.model : source ? BRAIN_LABELS[source] : 'Unverified source';
          const elapsed = Math.max(0, Math.round((performance.now() - started) / 100) / 10);
          setLastReply(`Last reply: ${name} · ${elapsed}s${sound ? ' with audio' : ''}`);
        } catch (error) {
          setNotice(openRouterProblemMessage(error) ?? 'No reply. Try again or change brains in Settings.');
          setDraft((current) => current || originalDraft);
        }
      });
    } finally {

      villageMusic.holdForVisitor('reply', false);

      submitting.current = false;
      setWaiting(false);
    }
  }

  useLayoutEffect(() => {
    deliverDictation.current = (transcript, autoSend) => {
      const recipient = dictationRecipient.current;
      dictationRecipient.current = null;
      const text = appendDictation(draft, transcript);
      if (!autoSend || !composerVisible || document.hidden || recipient !== speakerId || submitting.current) {
        setDraft(text);
        return;
      }
      void submitMessage(text, recipient, true);
    };
  });

  useLayoutEffect(() => {
    if (!debug) return;
    debug.director.stage = {
      story: social,
      transcript: () => {
        if (socialBusy.current || submitting.current) throw new Error('Wait for the current line to finish.');
        return {loom:chronicle.capture(sim.conversations,sim.player.id), conversations:sim.conversations};
      },
      freeze(value) {
        sim.directorFrozen = value;
        sim.paused = value;
        setPaused(value);
        return { frozen: value, turn: social.turn };
      },
      step() {
        if (!entered || !sim.directorFrozen) throw new Error('Enter the village and use !freeze first.');
        if (socialBusy.current || submitting.current) throw new Error('A turn is still finishing.');
        const before = social.lines.length;
        // Consume a pending walk exactly once. A manual tick uses Story Sim,
        // without moving bodies or asking a provider for speech.
        if (pending) {
          social.commit(pending.next);
          sim.socialWalks!.release();
          setPending(undefined);
        } else social.step();
        setTurn(social.turn);
        const lines = social.lines.slice(before);
        void sim.playSocialTurn(lines, false, true);
        return { turn: social.turn, phase: social.phase, lines };
      },
    };
    return () => { debug.director.stage = undefined; };
  }, [debug, social, sim, entered, pending, chronicle]);

  const controlState = useRef<() => {entered: boolean}>(() => ({entered: false}));
  useLayoutEffect(() => {
    controlState.current = () => ({
      entered, paused, brain, waiting, performing, turn: social.turn, phase: social.phase, seed: social.seed,
      scene: social.briefing(), positions: sim.socialWalks?.describe(), speakerId,
      recipients: Object.fromEntries(names), traveler: {x:sim.player.x, y:sim.player.y},
      map: {width:sim.map.width,height:sim.map.height}, proposals: social.publicPlans,
      recent: story.slice(-12).map(line => ({speaker:line.senderName,text:line.text,source:line.source})),
      agentPending: !!agentTurn, notice, agenda: social.agenda,
      actors: cast.map(({id}) => {
        const actor = sim.runtimes.get(id);
        return {id, x: actor?.x, y: actor?.y};
      }),
    });
  });
  useEffect(() => {
    if (!controlsEnabled || !appFrame.current) return;
    return connectVisitor(appFrame.current, {
      director: debug?.director.command,
      state: () => controlState.current(),
      ready: () => controlState.current().entered,
      move(x,y) {
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= sim.map.width || y >= sim.map.height) return false;
        sim.movePlayerTo(x,y);
        return true;
      },
    });
  }, [controlsEnabled, sim, debug]);

  return (
    <div className="zmaiovo" ref={appFrame} data-large-text={largeText || undefined}>
      <div className="z-cloth">
        <header className="z-header">
          {entered ? (
              <button className="z-play" type="button" aria-label={paused ? 'Resume village' : 'Pause village'} title={paused ? 'Resume village' : 'Pause village'} onClick={() => { sim.directorFrozen = false; setPaused(!paused); }}>
                {paused ? <Play /> : <Pause />}
              </button>
          ) : <span className="z-mark" aria-hidden="true">✣</span>}
          <h1 className="sr-only">{debug ? debug.title + ' · ' + debug.subtitle : 'Zmaiovo: A village in drought'}</h1>
          {entered ? <div className="z-story-tools" role="group" aria-label="Story controls">
            <button ref={openComposerButton} type="button" aria-label="Chat" title={composerVisible ? 'Hide chat' : 'Show chat'} aria-controls="z-composer" aria-expanded={composerVisible}
              onClick={composerVisible ? closeComposer : openComposer}><span className="z-control-glyph" aria-hidden="true"><MessageCircle /></span></button>
            <button type="button" aria-label="Loom" title={loomVisible ? 'Hide Loom' : 'Show Loom'} aria-controls="z-loom" aria-expanded={loomVisible} onClick={() => {
              setHistoryOpen(false);
              setLoomOpen(!loomVisible);
            }}><span className="z-control-glyph z-loom-glyph" aria-hidden="true">✣</span></button>
          </div> : <div />}
          <div className="z-tools">
            {debug && <debug.Inspector social={social} />}
            {entered &&
              <button type="button" aria-label="Network" title={historyOpen ? 'Hide Psychohistory' : 'Show Psychohistory'}
                aria-controls={historyOpen ? 'z-history' : undefined} aria-expanded={historyOpen} onClick={() => {
                  if (!historyOpen && composerVisible) closeComposer();
                  setHistoryOpen(!historyOpen);
                }}><span className="z-control-glyph" aria-hidden="true"><Network /></span></button>}
            <button type="button" className="z-audio" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} aria-pressed={sound} onClick={() => entered ? setPlayback(!sound, !welcomeSpoken.current) : enter(true)}>
              {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </button>
            <button type="button" className="z-settings-toggle" aria-label="Settings" aria-haspopup="dialog" onClick={() => { dictation?.cancel(); preferences.current?.showModal(); }}>
              <Settings2 aria-hidden="true" />
            </button>
            <button type="button" className="z-help-toggle" aria-label="Help" aria-haspopup="dialog" onClick={() => { dictation?.cancel(); help.current?.showModal(); }}>
              <CircleHelp aria-hidden="true" />
            </button>
          </div>
        </header>
        <main className="z-world" data-entered={entered} data-loom={loomVisible} aria-label="Zmaiovo village and story">
          <div className="z-map">
            <VillageView key={visitNumber} sim={sim} villagers={cast} settings={settings} aestheticSettings={AESTHETIC}
              sidebarOpen={false} visitorView casting={casting} visitorSpeakerId={speakerId} onVisitorSpeakerChange={setSpeakerId}
              onUpdateSettings={updateSettings} onOpenMonitor={() => undefined} />
            {historyOpen && entered && <SocialHistory key={`history-${visitNumber}`} heads={loomHeads} village={social} rate={rate} setRate={setSpeed} busy={performing}
              brain={villageLane ? BRAIN_LABELS[villageLane.id] : 'Story Sim'} close={() => setHistoryOpen(false)} />}
            {!entered ? (
              <div className="z-entry">
                <div className="z-entry-paper">
                  <span className="z-flower" aria-hidden="true">✣</span>
                  <h2>{debug?.title ?? 'Zmaiovo'}</h2>
                  <p className="z-subtitle">{debug?.subtitle ?? 'A village in drought'}</p>
                  <p className="z-entry-voice">{initial.narratorName}</p>
                  <p className="z-prologue">{prologue}</p>
                  <button type="button" className="z-primary" onClick={() => enter(true)}><Volume2 aria-hidden="true" /> Enter with sound</button>
                  <button type="button" className="z-quiet" onClick={() => enter(false)}>Enter quietly</button>
                </div>
              </div>
            ) : null}
          </div>
          {entered ? (
          <div className="z-panel" hidden={!loomVisible && !composerVisible}>
              <section id="z-loom" className="z-loom" ref={loomLog} hidden={!loomVisible} aria-label="The Loom log" tabIndex={0} onScroll={(event) => trackLog(event.currentTarget)} onWheel={noteScroll} onTouchMove={noteScroll} onPointerDown={noteScroll} onKeyDown={noteScroll}>
              <div className="z-loom-head">
                <span className="z-flower" aria-hidden="true">✣</span>
                <h2>The Loom</h2>
              </div>
              {story.length ? (
                <ol className="z-thread">
                  {story.map((line) => (
                    <li key={line.key} className={line.kind === 'narration' ? 'z-narration' : undefined}>
                      <span className="z-stitch" aria-hidden="true">
                        {line.senderId === SCRIBE_ID ? '✣'
                          : loomHeads.has(line.senderId) ? <img src={loomHeads.get(line.senderId)} width={36} height={36} alt="" />
                          : <UserRound size={16} />}
                      </span>
                      <div>
                        <strong>{line.senderId === sim.player.id ? 'You' : names.get(line.senderId) ?? line.senderName}
                          {line.addresseeId && names.has(line.addresseeId) ? ` → ${names.get(line.addresseeId)}` : ''}:</strong>
                        {' '}<span className="z-utterance">{loomDialogueText(line, sim.player.id, placeNamesByTag)}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="z-empty">The story begins when you enter the village.</p>}
                {social.waitingForTraveler && !sim.directorFrozen && !composerVisible && <div className="z-choice">
                  {debug ? social.agenda.map(proposal => <button key={proposal} disabled={performing || waiting}
                    onClick={() => void advance({ type: 'intervene', proposal })}>{PROPOSALS[proposal]}</button>) : <>
                  <button disabled={performing || waiting} onClick={() => void advance({ type: 'intervene', proposal: 'ration' })}>Ask Rada to count</button>
                  <button disabled={performing || waiting} onClick={() => void advance({ type: 'intervene', proposal: 'trial' })}>Water one row of beans</button>
                  <button disabled={performing || waiting} onClick={() => void advance({ type: 'intervene', proposal: 'dew' })}>Collect dew with Raina</button>
                  <button disabled={performing || waiting} onClick={() => void advance({ type: 'intervene', proposal: 'revolt' })}>Refuse tribute with Marin</button>
                  </>}
                </div>}
                {social.canChallenge && !sim.directorFrozen && !composerVisible && <div className="z-choice">
                  <button disabled={performing || waiting} onClick={() => void advance({ type: 'challenge', response: 'return' })}>{storyText('Tell Rada to send it back')}</button>
                  <button disabled={performing || waiting} onClick={() => void advance({ type: 'challenge', response: 'check' })}>{storyText('Ask Tsveta who sent it')}</button>
                </div>}
                <div aria-hidden="true" style={{ height: composerCover }} />
              </section>
            {loomVisible ? <div className="z-dock" ref={dock}>
              <button type="button" className="z-dock-talk" aria-controls="z-composer" aria-expanded={composerVisible} disabled={composerVisible} onClick={openComposer}>
                <MessageCircle aria-hidden="true" /> {waiting ? 'Waiting for a reply…' : `Talk to ${speakerName}`}
              </button>
              {!atLatest && !composerVisible ? (
                <button type="button" className="z-dock-latest" onClick={jumpToLatest}><ArrowDown aria-hidden="true" /> Latest</button>
              ) : null}
            </div> : null}
            <form id="z-composer" className="z-compose" ref={composer} hidden={!composerVisible} onSubmit={send} onKeyDown={(event) => {
              if (event.key === 'Escape') { event.preventDefault(); closeComposer(); }
            }}>
              <div className="z-recipient">
                <label htmlFor="z-speaker">Talk to</label>
                <div className="z-speaker-picker">
                  <select id="z-speaker" value={speakerId} disabled={waiting} onChange={(event) => setSpeakerId(event.target.value)}>
                    {[...names].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </div>
              </div>
              {isPerson(speakerId) && <SocialActions key={speakerId} target={speakerId} village={social} disabled={sim.directorFrozen || performing || waiting || micActive}
                onMove={move => void advance(move)} />}
              <div className="z-input">
                <input ref={inputRef} id="z-question" aria-label={`Say something to ${speakerName}`} placeholder={`Say something to ${speakerName}…`} value={draft}
                  maxLength={debug ? 8000000 : DRAFT_LIMIT} onFocus={() => { dictation?.cancel(); setMicNote(''); }} onChange={(event) => {
                    const value = event.target.value;
                    setDraft(debug && value.trimStart().startsWith('!') ? value : value.slice(0,DRAFT_LIMIT));
                  }} enterKeyHint="send"
                  onKeyDown={(event) => {
                    // Safari can report 229 on the Enter that commits an IME candidate.
                    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
                    event.preventDefault();
                    if (!micActive) void submitMessage(event.currentTarget.value, speakerId);
                  }} />
                {dictation ? <button type="button" className="z-mic" aria-label={micActive ? 'Stop dictation' : 'Dictate and send message'}
                  title={micActive ? 'Stop and keep draft' : 'Dictate and send on pause'} aria-pressed={micActive}
                  disabled={micStage === 'finishing' || waiting || (!micActive && draft.length >= DRAFT_LIMIT)}
                  onClick={() => {
                    if (micActive) dictation.stop();
                    else { inputRef.current?.blur(); dictationRecipient.current = speakerId; dictation.start(); }
                  }}>
                  {micActive ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />}
                </button> : null}
                <button type="submit" aria-label={`Send to ${speakerName}`} disabled={micActive || waiting || !draft.trim()}>
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              {debug && response && <pre className="z-director-output" role="status">{response}</pre>}
              {micActive || micNote ? <p className="z-notice" role="status">{micStage === 'starting' ? 'Opening browser dictation…' : micStage === 'listening' ? 'Listening… sends when you pause.' : micStage === 'finishing' ? 'Finishing dictation…' : micNote}</p> : null}
              {waiting || notice ? <p className="z-notice" role="status">{notice || (pendingSpeaker ? `${pendingSpeaker} is listening…` : 'Waiting for a pause…')}</p> : null}
              {sound && (lightVoiceStatus === 'error' || lightVoiceStatus === 'unloaded') ? (
                <p className="z-notice" role="status">Light Voice is unavailable. <button type="button" className="underline" onClick={() => setPlayback(true, true)}>Retry voice</button></p>
              ) : null}
            </form>
          </div>
          ) : null}
        </main>
        {agentTurn && <button type="button" key={agentTurn.id} className="z-agent-call" onClick={() => preferences.current?.showModal()}>
          {agentTurn.role} · Awaiting agent
        </button>}
        <dialog ref={preferences} className="z-help z-settings-dialog" aria-labelledby="z-settings-title" onClose={() => {
          setConfirmReset(false);
          if (hostedInput.current) hostedInput.current.value = '';
          if (temporaryInput.current) temporaryInput.current.value = '';
        }} onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
          <section className="z-help-paper">
            <header className="z-settings-heading">
              <span className="z-flower" aria-hidden="true">✣</span>
              <h2 id="z-settings-title">Settings</h2>
            </header>
            <div className="z-brain-settings">
              <div className="z-setting">
                <label htmlFor="z-brain">Story brain</label>
                <div className="z-speaker-picker z-setting-picker">
                  <select id="z-brain" value={brain} disabled={waiting || performing} onChange={(event) => changeBrain(event.target.value as VisitorBrain)}>
                    <option value="story">{BRAIN_LABELS.story}</option>
                    <option value="browser-agent">Browser agent · WebMCP</option>
                    <option value="liquid-small">Liquid 350M</option>
                    {HOSTED_OMNI ? <option value="hosted-omni">Liquid Omni · Hosted</option> : null}
                    <option value="omni">{handheldApple ? 'Liquid Omni · On device (experimental)' : 'Liquid Omni · On device'}</option>
                    <option value="openrouter-session">OpenRouter · Key</option>
                    {privateBrains.choices.map(({ id, label, available }) => <option key={id} value={id}>{label}{available ? '' : ' · Setup'}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </div>
              </div>
              {brain === 'browser-agent' && <div className="z-agent">
                <p className="z-notice">Your browser agent can read scene text and Traveler messages, speak as the Scribe and villagers, and choose moves. Close Settings to let the village advance.</p>
                {agentTurn && <form key={agentTurn.id} onSubmit={e => {
                  e.preventDefault();
                  window.zmaiovoBrain?.answer(agentTurn.id, String(new FormData(e.currentTarget).get('reply') ?? ''));
                }}>
                  <strong>{agentTurn.role} · Turn {agentTurn.turn}</strong>
                  <details><summary>Scene and role</summary>
                    <p>{agentTurn.scene}</p>
                    {agentTurn.messages.slice(0,-1).map((m,i) => <p key={i}>{m.content}</p>)}
                  </details>
                  <p>{agentTurn.messages.at(-1)?.content}</p>
                  <textarea aria-label="Agent reply" name="reply" required maxLength={1200} />
                  <button type="submit" className="z-brain-action">Answer turn</button>
                </form>}
                <button type="button" className="z-brain-action" onClick={() => changeBrain('story')}>Return to Story Sim</button>
              </div>}
              {brain === 'omni' ? <>
                {handheldApple ? <p className="z-notice">Safari may close the tab while loading (1.6 GB).</p> : null}
                {omniProgress.status !== 'ready' && !omniLoading ? <button type="button" className="z-brain-action" disabled={smallLoading} onClick={loadOmni}>
                  {omniProgress.status === 'error' ? 'Retry Liquid Omni' : handheldApple ? 'Try Liquid Omni' : 'Load Liquid Omni'}
                </button> : null}
                {omniLoading ? <>
                  <div className="z-brain-progress" role="status">
                    <span>{omniProgress.phase === 'warmup' ? 'Preparing the GPU…' : omniProgress.phase === 'weights' ? 'Loading weights…' : 'Checking device and model…'}</span>
                    {omniProgress.phase === 'weights' ? <>
                      <progress max={1} value={omniProgress.fraction} aria-label="Omni weights loaded"/>
                      <span>{Math.round(omniProgress.fraction * 100)}%</span>
                    </> : null}
                  </div>
                  <button type="button" className="z-brain-action" onClick={() => loadAbort.current?.abort()}>Stop loading</button>
                </> : null}
                {omniProgress.status === 'ready' ? omniVoiceControl : null}
                {omniProgress.status === 'error' ? <p className="z-notice" role="status">{omniProgress.error || 'This device could not load the model.'} Try Liquid 350M or Story Sim.</p> : null}
              </> : null}
              {brain === 'liquid-small' ? <>
                {smallProgress.status !== 'ready' && !smallLoading ? <button type="button" className="z-brain-action" disabled={omniLoading} onClick={loadSmall}>
                  {smallProgress.status === 'error' || loadNote ? 'Retry Liquid 350M' : 'Load Liquid 350M'}
                </button> : null}
                {smallLoading ? <>
                  <div className="z-brain-progress" role="status">
                    <span>{smallProgress.totalBytes ? 'Downloading model files…' : 'Checking or preparing the GPU…'}</span>
                    {smallProgress.totalBytes ? <span>{Math.round((smallProgress.loadedBytes ?? 0) / 1_000_000)} MB</span> : null}
                  </div>
                  <button type="button" className="z-brain-action" onClick={() => stopSmall()}>Stop loading</button>
                </> : null}
                {smallProgress.status === 'ready' ? <p className="z-notice" role="status">Ready.</p> : null}
                {smallProgress.status === 'error' || loadNote ? <p className="z-notice" role="status">{loadNote || 'This browser could not start Liquid 350M. You can use Story Sim or OpenRouter instead.'}</p> : null}
                {smallProgress.status === 'error' && smallProgress.error ? <p className="z-notice">Browser detail: {smallProgress.error.slice(0, 180)}</p> : null}
              </> : null}
              {brain === 'hosted-omni' ? (!temporaryAllowed
                ? <p className="z-notice">Open a normal browser tab to use the hosted pilot.</p>
                : <>
                  {hostedReady ? <div className="z-router-active">
                    {omniVoiceControl}
                    <button type="button" className="z-brain-action" disabled={waiting || checkingHosted} onClick={() => void testHosted()}>
                      {checkingHosted ? 'Testing…' : 'Test connection'}
                    </button>
                    {hostedCheck ? <p className="z-notice" role="status">{hostedCheck}</p> : null}
                    <button type="button" className="z-brain-action" onClick={() => {
                      hostedCode.current = '';
                      setHostedReady(false);
                      setHostedCheck('');
                    }}>Forget access code</button>
                  </div> : <>
                    <label className="z-temp-field" htmlFor="z-hosted-code">Demo access code
                      <input id="z-hosted-code" ref={hostedInput} type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={140} />
                    </label>
                    <button type="button" className="z-brain-action" onClick={() => {
                      const input = hostedInput.current;
                      const code = input?.value.trim() ?? '';
                      if (input) input.value = '';
                      if (code.length >= 24) { hostedCode.current = code; setHostedReady(true); }
                    }}>Use code</button>
                  </>}
                </>) : null}
              {brain === 'openrouter-session' ? <VisitorOpenRouter model={temporaryModel} allowed={temporaryAllowed} waiting={waiting}
                input={temporaryInput} session={temporaryKey} selected={routerSelection} choose={id => { setRemotePlay(false); setRouterSelection(id); }} /> : null}
              {privateBrains.local && brain === 'chatgpt' ? <>
                {(privateBrains.siwc.connected || privateBrains.siwc.signedIn) ? <button type="button" className="z-brain-action" onClick={privateBrains.disconnect} disabled={waiting}>Disconnect ChatGPT</button> :
                 privateBrains.siwc.enabled ? <button type="button" className="z-brain-action" onClick={privateBrains.connect} disabled={privateBrains.polling}>Sign in with ChatGPT</button> :
                   <p className="z-notice">Enable the private sign-in pilot and open the Mac loopback URL in the handoff.</p>}
                {privateBrains.signInNote ? <p className="z-notice" role="status">{privateBrains.signInNote}</p> : null}
              </> : null}
              {import.meta.env.DEV && privateBrains.local && brain === 'openai' && <>
                <label className="z-setting">Model
                  <select aria-label="OpenAI model" value={openAIModel} disabled={waiting || performing} onChange={e => {
                    setRemotePlay(false);
                    setOpenAIModel(e.target.value);
                  }}>
                    {openAIModels.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                </label>
                <p className="z-notice">{selectedLane ? 'OpenAI receives scene text. Model access and API charges depend on your project.' :
                  'Set ZMAIOVO_OPENAI_API_KEY in .env.local and restart the local server.'}</p>
              </>}
              {privateBrains.local && !selectedLane && (brain === 'ollama' || brain === 'pratt' || brain === 'nim' || brain === 'openrouter') ? (
                <p className="z-notice">Configure on the Mac, then restart the app.</p>
              ) : null}
              {remote && <label className="z-setting">Use for automatic turns (sends scene text, may incur charges)
                <input type="checkbox" checked={remotePlay} disabled={performing} onChange={e => setRemotePlay(e.target.checked)} /></label>}
              {lastReply ? <p className="z-notice" role="status">{lastReply}</p> : null}
            </div>
            <div className="z-setting">
              <label htmlFor="z-listening">Listening range</label>
              <div className="z-speaker-picker z-setting-picker">
                <select id="z-listening" value={settings.proximityRadiusTiles} onChange={(event) => updateSettings({ proximityRadiusTiles: Number(event.target.value) })}>
                  <option value={EAVESDROP_WHOLE_MAP_RADIUS}>Whole village</option>
                  <option value={DEFAULT_MODEL_SETTINGS.proximityRadiusTiles}>Nearby</option>
                </select>
                <ChevronDown aria-hidden="true" />
              </div>
            </div>
            <label className="z-setting"><span>Traveler controls for agents</span><span className="z-setting-check">
              <input type="checkbox" checked={controlsEnabled} onChange={e => setControlsEnabled(e.target.checked)} />
              <span className="z-check-stitch" aria-hidden="true"><Check /></span>
            </span></label>
            {controlsEnabled && <p className="z-notice">Agents can read the Loom, speak as you and operate this visit, including settings and reset. Turn off to disconnect.</p>}
            <label className="z-setting"><span>Village music</span><span className="z-setting-check">
              <input type="checkbox" checked={musicOn} onChange={(event) => {
                setMusicOn(event.target.checked);
                villageMusic.setEnabled(sound && event.target.checked, { remember: false });
              }} /><span className="z-check-stitch" aria-hidden="true"><Check /></span>
            </span></label>
            <label className="z-setting"><span>Villager thread trails</span><span className="z-setting-check">
              <input type="checkbox" checked={trails} onChange={event => setTrails(event.target.checked)} />
              <span className="z-check-stitch" aria-hidden="true"><Check /></span>
            </span></label>
            <label className="z-setting"><span>Larger story text</span><span className="z-setting-check">
              <input type="checkbox" checked={largeText} onChange={(event) => setLargeText(event.target.checked)} />
              <span className="z-check-stitch" aria-hidden="true"><Check /></span>
            </span></label>
            {entered ? <div className="z-reset-story">
              {confirmReset ? <>
                <p id="z-reset-description">Clear this visit’s Loom and unsent draft, and start from the Scribe’s opening? Your settings stay as they are.</p>
                <div className="z-reset-actions">
                  <button type="button" className="z-brain-action" onClick={() => setConfirmReset(false)}>Keep story</button>
                  <button type="button" className="z-brain-action" aria-describedby="z-reset-description" disabled={waiting} onClick={resetVisit}>Reset and restart</button>
                </div>
              </> : <button type="button" className="z-reset-toggle" disabled={waiting} onClick={() => setConfirmReset(true)}><RotateCcw aria-hidden="true" /> Reset story</button>}
            </div> : null}
            <form method="dialog"><button className="z-primary" type="submit">Close</button></form>
            {brain !== 'story' ? <details className="z-settings-guide" key={brain}>
              <summary>About this brain</summary>
              <p>Story Sim keeps the village’s memories and decides which moves are possible. The brain sees each speaker’s character brief, chooses among allowed moves and improvises the words. Story Sim supplies a line if the brain’s version fails its checks.</p>
              {brain === 'omni' ? <p>1.6 GB download over Wi-Fi. Runs on this device.</p> : null}
              {brain === 'liquid-small' ? <p>About 300 MB. Runs on this device.</p> : null}
              {brain === 'ollama' ? <p>The village runs on this Mac.</p> : null}
              {brain === 'hosted-omni' ? <p>No model download. Omni voice applies to direct replies; the welcome and village stay on Light Voice.</p> : null}
              {brain === 'chatgpt' ? <p>OpenAI receives text only, not microphone audio.</p> : null}
              {brain === 'openrouter-session' ? <p>Test sends one sample request, not your story. Use a spend-limited key. Only favorites are saved; the key expires when you leave, after 20 minutes, or after 12 requests.</p> : null}
            </details> : null}
          </section>
        </dialog>
        <dialog ref={help} className="z-help" aria-labelledby="z-help-title" onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
          <section className="z-help-paper">
            <span className="z-flower" aria-hidden="true">✣</span>
            <h2 id="z-help-title">{debug?.title ?? 'Zmaiovo'}</h2>
            <p className="z-subtitle">{debug?.subtitle ?? 'A village in drought'}</p>
            <dl>
              {VISITOR_HELP.map(({ title, text }) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
            </dl>
            {entered ? <button className="z-help-ask" type="button" onClick={() => {
              help.current?.close();
              setSpeakerId(SCRIBE_ID);
              openComposer();
            }}>Ask the Scribe</button> : null}
            <form method="dialog"><button autoFocus className="z-primary" type="submit">Close</button></form>
          </section>
        </dialog>
        {import.meta.env.DEV && entered ? <OpenAILiveDemo sim={sim} onBrainSettings={updateSettings} /> : null}
      </div>
    </div>
  );
}
