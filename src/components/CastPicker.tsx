import { useRef, useState } from 'react';
import { Check, Link2, UsersRound, X } from 'lucide-react';
import { assign, ensemble, performers, writeCasting, type Casting, type Performer, type Role } from '../art/needle/casting';
import { balkanVariant } from '../art/needle/balkan';
import { assembled, costume, wardrobe } from '../art/needle/costumes';
import { swatch } from '../art/needle/work';
import './castPicker.css';

const roles = [...wardrobe.slice(-1), ...wardrobe.slice(0, -1)];
const images = new Map<string, string>();
function portrait(actor: Performer, head = false) {
  const key = actor.key + (head ? '-head' : '');
  if (!images.has(key)) {
    const person = wardrobe.find(p => p.id === actor.design)!;
    const work = assembled(costume(person, actor.variant), head);
    const size = head ? (actor.design === 'lamia' ? 164 : 116) : 224;
    images.set(key, swatch(work, size, size, 1.5).toDataURL());
  }
  return images.get(key);
}

export function CastPicker({ cast, onChange, onOpen }: {
  cast: Casting;
  onChange: (cast: Casting) => void;
  onOpen: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role>('human-visitor');
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState('');
  const selected = cast[role];
  const roleName = wardrobe.find(p => p.id === role)!.name;
  const choices = performers.filter(p => all || p.design === role || p === selected);
  const preset = (variant: number) => roles.every(({ id }) => cast[id].design === id && cast[id].variant === variant);
  function change(next: Casting) {
    const url = new URL(location.href);
    writeCasting(url.searchParams, next);
    history.replaceState(history.state, '', url);
    onChange(next);
    setCopied(false);
    setLink('');
  }
  async function copy() {
    const url = new URL(location.pathname, location.origin);
    const query = new URLSearchParams(location.search);
    for (const key of ['story', 'seed']) if (query.has(key)) url.searchParams.set(key, query.get(key)!);
    writeCasting(url.searchParams, cast);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
    } catch {
      setLink(url.href);
    }
  }
  return <>
    <button type="button" aria-label="Cast" title="Cast" aria-haspopup="dialog" onClick={() => {
      onOpen();
      setOpen(true);
      dialog.current?.showModal();
    }}><UsersRound aria-hidden="true" /></button>
    <dialog className="z-help z-casting" ref={dialog} aria-label="Cast" onClose={() => {
      setOpen(false); setCopied(false); setLink('');
    }} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {open && <div className="zc-paper">
        <header>
          <h2>Cast</h2>
          <button aria-pressed={preset(balkanVariant)} onClick={() => change(ensemble())}>Balkan</button>
          <button aria-pressed={preset(0)} onClick={() => change(ensemble(0))}>Classic</button>
          <button aria-label="Close cast" className="zc-close" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        <div className="zc-roles" role="group" aria-label="Story roles">
          {roles.map(({ id, name }) => <button key={id} title={name} aria-pressed={role === id} aria-label={name + ' played by ' + cast[id].name}
            onClick={() => setRole(id)}>
            <img alt="" src={portrait(cast[id], true)} />
            <span>{name}</span>
          </button>)}
        </div>
        <div className="zc-line">
          <strong aria-live="polite">{selected.name}{selected.name !== roleName && <> <em>as</em> {roleName}</>}</strong>
          <button aria-pressed={all} onClick={() => setAll(!all)}>All performers</button>
        </div>
        <div className="zc-gallery" key={role + all} role="group" aria-label="Performers">
          {choices.map(actor => {
            const other = wardrobe.find(p => p.id !== role && cast[p.id] === actor);
            return <button key={actor.key} aria-pressed={actor === selected}
              onClick={() => change(assign(cast, role, actor))}>
              <img src={portrait(actor)} alt="" />
              <strong>{actor.name}</strong>
              <small>{other ? 'Swap with ' + other.name : actor.look}</small>
            </button>;
          })}
        </div>
        <footer>
          <button onClick={copy}>{copied ? <Check /> : <Link2 />}{copied ? 'Copied' : 'Copy cast link'}</button>
          {link && <input readOnly aria-label="Cast link" value={link} onFocus={e => e.target.select()} />}
          <button className="zc-done" onClick={() => dialog.current?.close()}>Done</button>
        </footer>
      </div>}
    </dialog>
  </>;
}
