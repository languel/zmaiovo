import { captureState, parseWorld, restoreStory, worldFile, type WorldState } from './worldFile';
import { isPerson } from './social/cast';
import { rolePrompt } from './social/brain';
import { SocialVillage } from './social/simulation';
import { installSetup, original, validateSetup, type Setup } from './villageSetup';

const help = [
  '!get [path]  ·  !active [path]  ·  !original [path]',
  '!set people.stoyan.name Nikola',
  '!patch {"seed":42,"people.tsveta.trust.stoyan":0.85}',
  '!export world  ·  !export state  ·  !template  ·  !import <file JSON>',
  '!replace <setup JSON>  ·  !undo  ·  !restore  ·  !apply',
  '!run [1–1000 turns]  ·  !brief <id>  ·  !state',
  '!freeze  ·  !step  ·  !resume',
].join('\n');

export interface Stage {
  story: SocialVillage;
  transcript?(): object;
  freeze(value: boolean): unknown;
  step(): unknown;
}

function field(root: unknown, path: string, write?: { value: unknown }) {
  if (!path && !write) return structuredClone(root);
  const parts = path.split('.');
  let current = root;
  for (const [i,key] of parts.entries()) {
    if (!current || typeof current !== 'object' || !/^[\w-]+$/.test(key) ||
        ['__proto__','constructor','prototype'].includes(key) ||
        (Array.isArray(current) && !/^(0|[1-9]\d*)$/.test(key))) throw new Error('Invalid path ' + path);
    const obj = current as Record<string,unknown>;
    const last = i === parts.length - 1;
    const optional = last && /^people\.[\w-]+\.(trust|modes|hears|arguments)\.[\w-]+$/.test(path);
    if (!Object.hasOwn(obj,key) && !(optional && write)) throw new Error('Unknown path ' + path);
    if (last && write) {
      if (optional && write.value === null) delete obj[key];
      else obj[key] = write.value;
    }
    current = obj[key];
  }
  return structuredClone(current);
}

export class Director {
  private listeners = new Set<() => void>();
  private draft: Setup;
  private active: Setup;
  stage?: Stage;
  pendingState?: WorldState;
  constructor(readonly defaults: Setup, initial: Setup, private restart: (data: Setup, state?: WorldState) => void) {
    this.active = this.draft = initial;
    installSetup(initial);
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  read = () => this.draft;
  get dirty() { return !!this.pendingState || JSON.stringify(this.active) !== JSON.stringify(this.draft); }
  update = (next: Setup, state?: WorldState) => {
    this.pendingState = state;
    this.draft = next;
    this.listeners.forEach(fn => fn());
  };
  command = (input: string): unknown => {
    if (typeof input !== 'string') throw new Error('Expected a ! command');
    const match = input.trim().match(/^!([a-z]+)(?:\s+([\s\S]*))?$/);
    if (!match) throw new Error('Use !help');
    const [,cmd,args = ''] = match;
    if (args && !['get','original','active','set','patch','replace','run','brief','export','import'].includes(cmd)) throw new Error('Unexpected arguments');
    switch (cmd) {
      case 'help': return help;
      case 'template': return worldFile(original);
      case 'export':
        if (!args || args === 'world') return worldFile(this.draft);
        if (args !== 'state' || !this.stage) throw new Error('Use !export world or !export state');
        return worldFile(this.active,captureState(this.stage.story,this.stage.transcript?.()));
      case 'import': {
        const {setup,state} = parseWorld(JSON.parse(args));
        this.update(setup,state);
        return (state ? 'Turn ' + state.social.count : 'World') + ' staged. Use !apply to load.';
      }
      case 'get': return field(this.draft,args);
      case 'active': return field(this.active,args);
      case 'original': return field(this.defaults,args);
      case 'undo': this.update(this.active); return 'Draft discarded.';
      case 'restore': this.update(this.defaults); return 'Original staged. Use !apply to restart.';
      case 'replace': this.update(validateSetup(JSON.parse(args))); break;
      case 'set':
      case 'patch': {
        const next = structuredClone(this.draft);
        if (cmd === 'set') {
          const pair = args.match(/^(\S+)\s+([\s\S]+)$/);
          if (!pair) throw new Error('Use !set path value');
          let value: unknown = pair[2];
          try { value = JSON.parse(pair[2]); } catch { /* unquoted text */ }
          field(next,pair[1],{value});
        } else {
          const patch = JSON.parse(args);
          if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('Use a JSON object of paths');
          for (const [key,value] of Object.entries(patch)) field(next,key,{value});
        }
        this.update(validateSetup(next));
        break;
      }
      case 'apply': {
        const data = validateSetup(this.draft);
        this.restart(data,this.pendingState);
        this.active = data;
        this.update(data);
        return { restarting: true, seed: data.seed };
      }
      case 'run': {
        const turns = args ? Number(args) : 30;
        if (!Number.isInteger(turns) || turns < 1 || turns > 1000) throw new Error('Choose 1–1000 turns');
        installSetup(this.draft);
        try {
          const sim = this.pendingState ? restoreStory(this.pendingState) : new SocialVillage(this.draft.seed);
          for (let i=0; i<turns; i++) sim.step();
          return structuredClone({seed: sim.seed, turn: sim.turn, outcome: sim.outcome, state: sim.trace.at(-1), lines: sim.lines});
        } finally { installSetup(this.active); }
      }
      case 'brief':
        if (!isPerson(args) || !this.stage) throw new Error('Use !brief with an active villager ID');
        return rolePrompt(this.stage.story,args);
      case 'state': {
        const sim = this.stage?.story;
        return sim && { seed: sim.seed, outcome: sim.outcome, ...sim.trace.at(-1), recent: sim.lines.slice(-6) };
      }
      case 'freeze': case 'resume': case 'step':
        if (!this.stage) throw new Error('No active village');
        return cmd === 'step' ? this.stage.step() : this.stage.freeze(cmd === 'freeze');
      default: throw new Error('Unknown command. Use !help');
    }
    return 'Staged. Use !run to test or !apply to restart.';
  };
}

export function headlessDirector() {
  installSetup(original);
  let transcript: object | undefined;
  const stage = {
    transcript: () => transcript ?? {},
    story: new SocialVillage(original.seed),
    freeze() { return 'Headless visits only advance with !step.'; },
    step() { this.story.step(); return this.story.trace.at(-1); },
  };
  const director = new Director(original,original,(data,state) => {
    installSetup(data);
    stage.story = state ? restoreStory(state) : new SocialVillage(data.seed);
    transcript = state && {loom:state.loom,conversations:state.conversations};
  });
  director.stage = stage;
  return director;
}
