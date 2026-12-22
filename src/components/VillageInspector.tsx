import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, X } from 'lucide-react';
import { PEOPLE, storyText, type Person } from '../app/social/cast';
import { extraPlans } from '../app/social/agenda';
import { type SocialVillage } from '../app/social/simulation';
import { claims, modes, original, plans, storageKey, type Setup } from '../app/villageSetup';
import { parseWorld, restoreStory, worldFile, type WorldState } from '../app/worldFile';
import { Director } from '../app/director';
import { stitchedHead } from '../art/needle/rig';
import './villageInspector.css';

export function loadInspector() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed'));
  const defaults = { ...original, seed: Number.isInteger(seed) && seed > 0 && seed <= 0xffffffff ? seed : original.seed };
  let setup = defaults;
  let warning = '';
  let state: WorldState | undefined;
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) {
      ({setup,state} = parseWorld(JSON.parse(saved)));
      // Consume a checkpoint once. Reloading later starts a fresh experiment.
      if (state) sessionStorage.setItem(storageKey,JSON.stringify(worldFile(setup)));
    }
  } catch {
    warning = 'Could not read this tab’s changes. Showing the original village.';
  }
  document.title = setup.title + ' · ' + setup.subtitle;
  const director = new Director(defaults,setup,(data,checkpoint) => {
    if (!checkpoint && JSON.stringify(data) === JSON.stringify(defaults)) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, JSON.stringify(worldFile(data,checkpoint)));
    // Allow the caller to acknowledge the command before unloading.
    window.setTimeout(() => location.reload(), 250);
  });
  return {
    director, state, restoreStory, title:setup.title, subtitle:setup.subtitle, seed: setup.seed, prologue: storyText(setup.prologue),
    Inspector: ({ social }: { social: SocialVillage }) =>
      <VillageInspector social={social} director={director} warning={warning} />,
  };
}

function Definition({ director, path }: {director: Director; path: string}) {
  const draft = useSyncExternalStore(director.subscribe, director.read);
  const value = JSON.stringify(path ? draft[path as keyof Setup] : draft,null,2);
  const [buffer, setBuffer] = useState<string>();
  const [error, setError] = useState('');
  return <details>
    <summary>{path || 'Full setup · JSON'}</summary>
    <textarea aria-label={path || 'Full setup'} className="vi-json" rows={12} value={buffer ?? value}
      onChange={e => setBuffer(e.target.value)} />
    {buffer !== undefined && <>
      <button onClick={() => {
        try {
          director.command(path ? '!set ' + path + ' ' + buffer : '!replace ' + buffer);
          setBuffer(undefined);
          setError('');
        } catch (e) { setError(String(e)); }
      }}>Stage JSON</button>
      <button onClick={() => { setBuffer(undefined); setError(''); }}>Discard JSON</button>
    </>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

function Weight({ label, value, change, min = 0, max = 1 }: {
  label: string; value: number; change: (n: number) => void; min?: number; max?: number;
}) {
  return <label className="vi-weight">
    <span>{label}</span>
    <input type="range" min={min} max={max} step=".01" value={value} aria-label={label}
      onChange={e => change(e.target.valueAsNumber)} />
    <output>{value.toFixed(2)}</output>
  </label>;
}

function VillageInspector({ social, director, warning }: { social: SocialVillage; director: Director; warning: string }) {
  const file = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [page, select] = useState<'village' | 'opening' | 'definitions' | Person>('village');
  const draft = useSyncExternalStore(director.subscribe, director.read);
  const setDraft = director.update;
  const { village, initiatives, claims: CLAIMS, people: CAST, proposals: PROPOSALS } = draft;
  const stanceName = (value: number) => value < draft.stanceLimits.oppose ? 'oppose' : value > draft.stanceLimits.favor ? 'favor' : 'consider';
  const [error, setError] = useState(warning);
  const heads = useMemo(() => open ? PEOPLE.map(id => stitchedHead(id)?.toDataURL()) : [], [open]);
  const dirty = director.dirty;
  const edit = (update: (copy: Setup) => void) => {
    const next = structuredClone(draft);
    update(next);
    setDraft(next);
    setError('');
  };
  function save(kind: 'world' | 'state' | 'template') {
    try {
      const result = director.command(kind === 'template' ? '!template' : '!export ' + kind);
      const url = URL.createObjectURL(new Blob([JSON.stringify(result,null,2) + '\n'], {type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'zmaiovo-' + kind + (kind === 'state' ? '-turn-' + social.turn : '') + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setError('');
    } catch (e) { setError(String(e)); }
  }
  function apply() {
    try {
      director.command('!apply');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save this setup.');
    }
  }
  function choosePerson(label: string, value: Person, assign: (data: Setup, id: Person) => void) {
    return <label>{label}<select value={value} onChange={e => edit(d => assign(d,e.target.value as Person))}>
      {PEOPLE.map(id => <option key={id} value={id}>{CAST[id].name}</option>)}
    </select></label>;
  }
  function group(label: string, ids: Person[], assign: (data: Setup, ids: Person[]) => void) {
    return <fieldset className="vi-group"><legend>{label}</legend>{PEOPLE.map(id =>
      <label className="vi-check" key={id}>
        <input type="checkbox" checked={ids.includes(id)} onChange={e =>
          edit(d => assign(d,e.target.checked ? [...ids,id] : ids.filter(other => other !== id)))} />
        {CAST[id].name}
      </label>)}</fieldset>;
  }
  function character(id: Person) {
    const p = draft.people[id];
    const view = social.viewFor(id);
    const change = (update: (copy: typeof p) => void) => edit(d => update(d.people[id]));
    return <>
      <label>Name · {id}<input type="text" maxLength={48} value={p.name} onChange={e => change(c => { c.name = e.target.value; })} /></label>
      <details><summary>Active brain brief · turn {social.turn}</summary>
        <pre>{String(director.command('!brief ' + id))}</pre>
      </details>
      {social.turn > 0 && <details>
        <summary>Now · turn {social.turn}</summary>
        <p>{view.objective}</p>
        {[...view.witnessed, ...view.remembered].map((line,i) => <p key={i}>{line}</p>)}
        {plans.map(plan => <p key={plan}>{PROPOSALS[plan]} · {view.stance[plan]}</p>)}
      </details>}
      {([['motive','Motive'], ['history','History'], ['voice','Voice'], ['need','Reply to the Traveler']] as const).map(([key,label]) =>
        <label key={key}>{label}<textarea rows={2} value={p[key]} onChange={e => change(c => { c[key] = e.target.value; })} /></label>)}
      <details open>
        <summary>Opening opinions</summary>
        {plans.map(plan => <Weight key={plan} min={-1} label={PROPOSALS[plan] + ' · ' + stanceName(p.opening[plan])}
          value={p.opening[plan]} change={n => change(c => { c.opening[plan] = n; })} />)}
      </details>
      <details>
        <summary>Trust in others</summary>
        {PEOPLE.filter(other => other !== id).map(other => <Weight key={other} label={CAST[other].name}
          value={p.trust[other] ?? .76} change={n => change(c => { c.trust[other] = n; })} />)}
      </details>
      <details>
        <summary>Already heard</summary>
        {claims.map(key => <label key={key} className="vi-check">
          <input type="checkbox" checked={p.known.includes(key)} disabled={CLAIMS[key].source === id}
            onChange={e => change(c => { c.known = e.target.checked ? [...c.known, key] : c.known.filter(k => k !== key); })} />
          {CLAIMS[key].account}
        </label>)}
      </details>
      {(['modes','hears'] as const).map(key => <details key={key}>
        <summary>{key === 'modes' ? 'How they argue' : 'What persuades them'}</summary>
        {modes.map(mode => <Weight key={mode} label={mode} max={2} value={p[key][mode] ?? (key === 'modes' ? 0 : .88)}
          change={n => change(c => { c[key][mode] = n; })} />)}
      </details>)}
    </>;
  }
  return <>
    <button type="button" title="Initial state" aria-label="Initial state" aria-haspopup="dialog"
      onClick={() => { setOpen(true); dialog.current?.showModal(); }}><BookOpen /></button>
    <dialog ref={dialog} className="z-help vi" aria-label="Initial state" onClose={() => setOpen(false)}
      onKeyDown={e => e.stopPropagation()}>
      {open && <>
        <header><h2>Initial state</h2><span>Seed {social.seed} · This tab only</span>
          <button aria-label="Close" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </header>
        <nav aria-label="Story and characters">
          <button aria-pressed={page === 'village'} onClick={() => select('village')}>Village</button>
          <button aria-pressed={page === 'opening'} onClick={() => select('opening')}>Opening</button>
          {PEOPLE.map((id,i) => <button key={id} title={CAST[id].name} aria-label={CAST[id].name}
            aria-pressed={page === id} onClick={() => select(id)}><img src={heads[i]} alt="" /></button>)}
          <button aria-pressed={page === 'definitions'} title="Definitions" onClick={() => select('definitions')}>Data</button>
        </nav>
        <div className="vi-files">
          <button onClick={() => file.current?.click()}>Import JSON</button>
          <input hidden type="file" ref={file} accept=".json,application/json" onChange={async e => {
            const selected = e.target.files?.[0];
            e.target.value = '';
            if (!selected) return;
            try {
              director.command('!import ' + await selected.text());
              select('village');
              setError('');
            } catch (err) { setError(String(err)); }
          }} />
          <button title="Save the draft definitions" onClick={() => save('world')}>Export world</button>
          <button title="Save the active visit, including Traveler dialogue" onClick={() => save('state')}>Export state</button>
          <button title="Download the original world" onClick={() => save('template')}>Template</button>
        </div>
        {director.pendingState && <p className="vi-pending">Turn {director.pendingState.social.count} staged. Editing the definitions starts a fresh story.</p>}
        <section key={page}>
          {page === 'village' ? <>
            <div className="vi-beat">
              <label>World<input type="text" value={draft.title} onChange={e => edit(d => { d.title = e.target.value; })} /></label>
              <label>Seed<input type="number" min={1} max={4294967295} value={draft.seed || ''} onChange={e => edit(d => { d.seed = Number(e.target.value); })} /></label>
            </div>
            <label>Subtitle<input type="text" value={draft.subtitle} onChange={e => edit(d => { d.subtitle = e.target.value; })} /></label>
            <h3>What everyone knows</h3>
            <p>The well gives a {village.well.supply}. {CAST[village.well.keeper].name} keeps it. The sacrifice is {village.well.sacrifice}.</p>
            <p>{CAST[village.mill.operator].name} runs the mill. {CAST[village.garden.keeper].name} tends the garden. Whether the river is safe to drink is {village.river.drinkingSafety}.</p>
            <details>
              <summary>Edit facts and roles</summary>
              <label>Well supply<input type="text" value={village.well.supply} onChange={e => edit(d => {d.village.well.supply = e.target.value;})} /></label>
              <label>Sacrifice<input type="text" value={village.well.sacrifice} onChange={e => edit(d => {d.village.well.sacrifice = e.target.value;})} /></label>
              <label>River drinking safety<input type="text" value={village.river.drinkingSafety} onChange={e => edit(d => {d.village.river.drinkingSafety = e.target.value;})} /></label>
              <label>Garden limit<input type="text" value={village.garden.limit} onChange={e => edit(d => {d.village.garden.limit = e.target.value;})} /></label>
              {choosePerson('Well keeper',village.well.keeper,(d,id) => {d.village.well.keeper=id;})}
              {choosePerson('River speaker',village.river.speaker,(d,id) => {d.village.river.speaker=id;})}
              {choosePerson('Miller',village.mill.operator,(d,id) => {d.village.mill.operator=id;})}
              {choosePerson('Gardener',village.garden.keeper,(d,id) => {d.village.garden.keeper=id;})}
              {group('Tally keepers',village.tallyKeepers,(d,ids) => {d.village.tallyKeepers=ids;})}
              {extraPlans.map(key => <details key={key}>
                <summary>{PROPOSALS[key]}</summary>
                {choosePerson('Lead',initiatives[key].lead,(d,id) => {d.initiatives[key].lead=id;})}
                {group('Possible allies',initiatives[key].allies,(d,ids) => {d.initiatives[key].allies=ids;})}
              </details>)}
            </details>
            <details open>
              <summary>Who can act</summary>
              <p><b>{PROPOSALS.ration}</b> · {CAST[village.well.keeper].name} and either {village.tallyKeepers.map(id => CAST[id].name).join(' or ')}</p>
              <p><b>{PROPOSALS.trial}</b> · {CAST[village.mill.operator].name} and {CAST[village.garden.keeper].name}, with a promise to water only {village.garden.limit}</p>
              {extraPlans.map(plan => <p key={plan}><b>{PROPOSALS[plan]}</b> · {CAST[initiatives[plan].lead].name} with {initiatives[plan].allies.map(id => CAST[id].name).join(' or ')}</p>)}
            </details>
            <details>
              <summary>How a decision forms</summary>
              <p>Everyone begins with opinions and no promises. A listener weighs an appeal by how much they trust the speaker and how strongly they respond to that kind of argument.</p>
              <p>At {draft.rules.threshold} or above, a villager who can act on a proposal may pledge support. The village acts when the required people have made their promises.</p>
              <p>Hearing a claim can open a choice. Once {CAST[village.mill.operator].name} knows the limit set by {CAST[village.garden.keeper].name}, a trial can be offered.</p>
              {(['threshold','withdrawal','persuasion','variation','travelerTrust','rainChance','offerStrength','disclosure'] as const).map(key =>
                <Weight key={key} label={key.replace(/([A-Z])/g,' $1').toLowerCase()} value={draft.rules[key]}
                  min={['threshold','withdrawal','disclosure'].includes(key) ? -1 : 0}
                  max={['persuasion','variation','offerStrength'].includes(key) ? 2 : 1}
                  change={n => edit(d => { d.rules[key] = n; })} />)}
            </details>
            <details>
              <summary>Starting proposals</summary>
              {plans.map(plan => <div className="vi-beat" key={plan}>
                <label className="vi-check"><input type="checkbox" checked={draft.rules.agenda.includes(plan)}
                  onChange={e => edit(d => {d.rules.agenda = e.target.checked ? [...d.rules.agenda,plan] : d.rules.agenda.filter(p => p !== plan);})} />
                  {plan}</label>
                <input type="text" aria-label={plan + ' proposal'} value={PROPOSALS[plan]} onChange={e => edit(d => { d.proposals[plan]=e.target.value; })} />
              </div>)}
            </details>
            <h3>Claims people can pass on</h3>
            {claims.map(key => <details key={key}>
              <summary>{CLAIMS[key].title} · {CAST[CLAIMS[key].source].name}</summary>
              <label>Source<select value={CLAIMS[key].source} onChange={e => edit(d => {
                const id = e.target.value as Person;
                d.claims[key].source = id;
                if (!d.people[id].known.includes(key)) d.people[id].known.push(key);
              })}>{PEOPLE.map(id => <option key={id} value={id}>{CAST[id].name}</option>)}</select></label>
              <label className="vi-check"><input type="checkbox" checked={draft.rules.travelerKnows.includes(key)}
                onChange={e => edit(d => {d.rules.travelerKnows = e.target.checked ? [...d.rules.travelerKnows,key] : d.rules.travelerKnows.filter(k => k !== key);})} />
                Traveler has heard this</label>
              {(['title','account','firsthand'] as const).map(field => <label key={field}>{field}
                <textarea rows={2} value={CLAIMS[key][field]} onChange={e => edit(d => { d.claims[key][field] = e.target.value; })} />
              </label>)}
            </details>)}
          </> : page === 'definitions' ? <>
            <h3>Definitions</h3>
            <label>Village brain instructions<textarea rows={6} value={draft.brainRules} onChange={e => edit(d => { d.brainRules = e.target.value; })} /></label>
            {['village','rules','stanceLimits','proposals','titles','initiatives','claims','opening','people',''].map(path =>
              <Definition key={path} director={director} path={path} />)}
            <details><summary>Director commands</summary><pre>{String(director.command('!help'))}</pre></details>
          </> : page === 'opening' ? <>
            <div className="vi-beat">
              <label>Scribe<input type="text" value={draft.visitorNames.scribe} onChange={e => edit(d => { d.visitorNames.scribe = e.target.value; })} /></label>
              <label>Traveler<input type="text" value={draft.visitorNames.traveler} onChange={e => edit(d => { d.visitorNames.traveler = e.target.value; })} /></label>
            </div>
            <h3>Prologue</h3>
            <textarea aria-label="Prologue" rows={7} value={draft.prologue} onChange={e => edit(d => { d.prologue = e.target.value; })} />
            <h3>First exchanges · Story Sim</h3>
            {draft.opening.map((row,i) => <div key={i}>
              <div className="vi-beat">
                {(['from','to','proposal','mode','direction'] as const).map(field => <select key={field} aria-label={field + ' ' + (i+1)} value={row[field]}
                  onChange={e => edit(d => Object.assign(d.opening[i],{[field]: field === 'direction' ? Number(e.target.value) : e.target.value}))}>
                  {(field === 'direction' ? ['1','-1'] : field === 'proposal' ? plans : field === 'mode' ? modes : PEOPLE).map(option =>
                    <option key={option} value={option}>{field === 'from' || field === 'to' ? CAST[option as Person].name : field === 'direction' ? option === '1' ? 'for' : 'against' : option}</option>)}
                </select>)}
                <button aria-label={'Remove exchange ' + (i+1)} onClick={() => edit(d => d.opening.splice(i,1))}>×</button>
              </div>
              <textarea rows={3} aria-label={'Exchange ' + (i+1)} value={row.text} onChange={e => edit(d => { d.opening[i].text = e.target.value; })} />
            </div>)}
            <button onClick={() => edit(d => d.opening.push({...original.opening[0],text:''}))}>+ Add exchange</button>
          </> : character(page)}
        </section>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button disabled={draft === director.defaults} onClick={() => { setDraft(director.defaults); setError(''); }}>Restore original</button>
          {dirty && <button onClick={() => director.command('!undo')}>Undo edits</button>}
          <button className="z-primary" disabled={!dirty} title="Reload this tab and start a fresh visit" onClick={apply}>{director.pendingState ? 'Load state' : 'Apply & restart'}</button>
        </footer>
      </>}
    </dialog>
  </>;
}
