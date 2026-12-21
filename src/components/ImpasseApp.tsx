import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createBrowserSimulation } from '../app/browserSimulation';
import { startSimulationDriver } from '../app/simulationDriver';
import { CAST, CLAIMS, PEOPLE, PROPOSALS, type Claim, type Mode, type Person, type Proposal } from '../app/impasse/cast';
import { ImpasseSim, type TravelerMove } from '../app/impasse/simulation';
import { DEFAULT_MODEL_SETTINGS } from '../data/defaultData';
import { DEFAULT_AESTHETIC_SETTINGS } from '../utils/aestheticThemes';
import { DEFAULT_WORLD_PACK_ID, findWorldPack } from '../world/packs';
import { VillageView } from './VillageView';
import './visitor.css';
import './impasse.css';

const appearance = { ...DEFAULT_AESTHETIC_SETTINGS, characterScale: 1.3, showDecorations: false };
const quietSettings = {
  ...DEFAULT_MODEL_SETTINGS, inferenceMode: 'story-sim' as const, localApiEnabled: false, autoConverse: false,
  narratorEnabled: false, autoLoadCachedModel: false, enableOmniTts: false, eavesdropSpeech: false,
};
const modes: Mode[] = ['reason', 'hope', 'fable', 'omen', 'rumor', 'bargain'];
const plans: Proposal[] = ['ration', 'trial'];
const outcomeLabels = { impasse: 'Impasse', 'shared trickle': 'The trickle is shared', 'river trial': 'A river trial begins', 'two-waters experiment': 'Two waters, for now' };

export default function ImpasseApp() {
  const [seedDraft, setSeedDraft] = useState(() => String(Number(new URLSearchParams(location.search).get('seed')) || 27));
  const [story, setStory] = useState(() => new ImpasseSim(Number(seedDraft)));
  const [, setRevision] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [talking, setTalking] = useState(false);
  const [started, setStarted] = useState(false);
  const [target, setTarget] = useState<Person>('tsveta');
  const [move, setMove] = useState<TravelerMove['type']>('ask');
  const [proposal, setProposal] = useState<Proposal>('trial');
  const [mode, setMode] = useState<Mode>('reason');
  const [claim, setClaim] = useState<Claim>();
  const [words, setWords] = useState('');
  const [notice, setNotice] = useState('');
  const log = useRef<HTMLOListElement>(null);
  const autoScroll = useRef(true);
  const [{ mapSim, cast }] = useState(() => {
    const pack = findWorldPack(DEFAULT_WORLD_PACK_ID)!.build();
    const cast = pack.cast ?? [];
    const mapSim = createBrowserSimulation(pack.map, cast, [], quietSettings, pack.context, { timers: 'sim' });
    // Use the same village and animation, with its old scripted/ambient story held.
    mapSim.holdStory = true;
    return { mapSim, cast };
  });
  const known = story.knownClaims;
  const relayClaim = claim && known.includes(claim) ? claim : known[0];
  const people = useMemo(() => new Set<string>(PEOPLE), []);
  const refresh = () => setRevision((n) => n + 1);

  useEffect(() => startSimulationDriver(() => mapSim), [mapSim]);
  useEffect(() => {
    if (!playing || talking) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      story.step();
      setRevision((n) => n + 1);
    }, 2350);
    return () => window.clearInterval(timer);
  }, [playing, story, talking]);
  useEffect(() => {
    const element = log.current;
    if (element && autoScroll.current) element.scrollTop = element.scrollHeight;
  }, [story, story.lines.length, started]);

  function begin(participate: boolean) {
    setStarted(true);
    setTalking(participate);
    setPlaying(!participate);
  }
  function restart(event: FormEvent) {
    event.preventDefault();
    const parsed = Number(seedDraft);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4294967295) {
      setNotice('Choose a seed from 1 to 4294967295.');
      return;
    }
    setStory(new ImpasseSim(parsed));
    setPlaying(false);
    setTalking(false);
    setNotice('');
    setClaim(undefined);
    setMove('ask');
    setWords('');
    autoScroll.current = true;
  }
  function send(event: FormEvent) {
    event.preventDefault();
    const selected: TravelerMove | undefined =
      move === 'ask' ? { type: 'ask', target } :
      move === 'appeal' ? { type: 'appeal', target, proposal, mode, text: words } :
      relayClaim ? { type: 'relay', target, claim: relayClaim } : undefined;
    if (!selected || !story.talk(selected)) {
      setNotice(move === 'relay' ? 'They already know this, or you haven’t heard it yet.'
        : 'That ground has already been covered. Let the village take a few turns, or try someone else.');
      return;
    }
    autoScroll.current = true;
    refresh();
    setNotice('');
    setWords('');
  }

  return <div className="zmaiovo z-impasse">
    <div className="z-cloth">
      <header className="zi-head">
        <div><span aria-hidden="true">✣</span> <strong>Zmaiovo</strong> <small>Story Sim · The Impasse</small></div>
        <a href={location.pathname}>Original visit</a>
      </header>
      <main className="zi-world" aria-label="Zmaiovo story simulation">
        <div className="z-map">
          <VillageView sim={mapSim} villagers={cast} settings={quietSettings} aestheticSettings={appearance} sidebarOpen={false}
            visitorView visitorSpeakerId={talking ? target : undefined}
            onVisitorSpeakerChange={(id) => { if (started && people.has(id)) { setTarget(id as Person); setTalking(true); setNotice(''); } }}
            onUpdateSettings={() => undefined} onOpenMonitor={() => undefined} />
          {!started && <div className="z-entry"><div className="z-entry-paper">
            <span className="z-flower" aria-hidden="true">✣</span>
            <h1>The Impasse</h1>
            <p className="z-prologue">The well is down to a trickle. Lamia asks for a sacrifice. No one agrees what to give, or whether to give anything at all.</p>
            <button type="button" className="z-primary" onClick={() => begin(false)}>Watch the village</button>
            <button type="button" className="z-quiet" onClick={() => begin(true)}>Enter as the Traveler</button>
          </div></div>}
        </div>
        <section className="zi-story" aria-label="The Loom">
          <div className="zi-status">
            <div><h2>The Loom</h2><p><strong>{outcomeLabels[story.outcome]}</strong> · Turn {story.turn}</p></div>
            <div className="zi-controls">
              <button type="button" disabled={!started} onClick={() => { setTalking(false); setPlaying(!playing); setNotice(''); }}>
                {playing && !talking ? 'Pause' : 'Watch'}
              </button>
              <button type="button" disabled={!started} onClick={() => { setPlaying(false); setTalking(false); setNotice(''); story.step(); refresh(); }}>Step</button>
              <button type="button" aria-expanded={talking} disabled={!started} onClick={() => { setTalking(!talking); setPlaying(false); setNotice(''); }}>Talk</button>
            </div>
          </div>
          <ol className="z-thread zi-log" ref={log} tabIndex={0} aria-label="Conversations and events" onScroll={(event) => {
            const node = event.currentTarget;
            autoScroll.current = node.scrollHeight - node.scrollTop - node.clientHeight < 40;
          }}>
            {story.lines.map((line) => <li key={line.id} className={line.kind === 'event' ? 'z-narration' : undefined}>
              <div>{line.kind === 'speech' && <strong>{line.speaker}{line.listener ? ' → ' + line.listener : ''}: </strong>}
                <span className="z-utterance">{line.text}</span></div>
            </li>)}
          </ol>
          {talking && <form className="zi-talk" onSubmit={send}>
            <div className="zi-fields">
              <label>Talk to<select value={target} onChange={(event) => { setTarget(event.target.value as Person); setNotice(''); }}>
                {PEOPLE.map((person) => <option key={person} value={person}>{CAST[person].name}</option>)}
              </select></label>
              <label>What to say<select value={move} onChange={(event) => { setMove(event.target.value as TravelerMove['type']); setNotice(''); }}>
                <option value="ask">Ask what they need</option>
                <option value="relay" disabled={!known.length}>Pass on what you heard</option>
                <option value="appeal">Make a case</option>
              </select></label>
            </div>
            {move === 'relay' && <label>Pass on<select value={relayClaim ?? ''} onChange={(event) => setClaim(event.target.value as Claim)}>
              {known.map((id) => <option key={id} value={id}>{CLAIMS[id].title}</option>)}
            </select></label>}
            {move === 'appeal' && <>
              <div className="zi-fields"><label>Proposal<select value={proposal} onChange={(event) => setProposal(event.target.value as Proposal)}>
                {plans.map((plan) => <option key={plan} value={plan}>{PROPOSALS[plan]}</option>)}
              </select></label><label>Approach<select value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
                {modes.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
              </select></label></div>
              <label>Your wording (optional)<input value={words} placeholder="The choice above decides the move" maxLength={280} onChange={(event) => setWords(event.target.value)} /></label>
            </>}
            <div className="zi-send"><button type="submit">Say it</button><span role="status">{notice}</span></div>
          </form>}
          {!talking && notice && <p className="zi-note" role="status">{notice}</p>}
          <details className="zi-ledger">
            <summary>Public commitments &amp; replay</summary>
            {plans.map((plan) => {
              const { enacted, names } = story.publicPlans[plan];
              return <p key={plan}><strong>{PROPOSALS[plan]}:</strong> {names.join(', ') || 'No one has given their word'}{enacted ? ' · underway' : ''}</p>;
            })}
            <form className="zi-replay" onSubmit={restart}>
              <label>Seed <input type="number" value={seedDraft} min="1" max="4294967295" onChange={(event) => setSeedDraft(event.target.value)} /></label>
              <button type="submit">Restart</button>
            </form>
          </details>
        </section>
      </main>
    </div>
  </div>;
}
