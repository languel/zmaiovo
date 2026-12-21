import { balkanLooks, balkanVariant, lamiaLooks, visitorLooks } from './balkan';
import { wardrobe, type Character } from './costumes';

export type Role = Character['id'];
export type Performer = { name: string; key: string; design: Role; variant: number; look: string };
export type Casting = Readonly<Record<Role, Performer>>;

// A performer owns the visual design. The story owns the role, voice and relationships.
const names: Record<Role, string[]> = {
  lamia: ['Zora', 'Vesna', 'Luna', 'Lamia', 'Iskra', 'Ruzha', 'Vela'],
  'baba-rada': ['Baba Yana', 'Baba Dena', 'Baba Mila', 'Baba Rada'],
  'kuker-marin': ['Kuker Petar', 'Kuker Boril', 'Kuker Vasil', 'Kuker Marin'],
  stoyan: ['Ognyan', 'Todor', 'Zlatan', 'Stoyan'],
  'samodiva-raina': ['Slava', 'Lilia', 'Kalina', 'Samodiva Raina'],
  tsveta: ['Elena', 'Malina', 'Nevena', 'Tsveta Vezachka'],
  'human-visitor': ['Asen', 'Boyan', 'Ivo', 'Nikola', 'Dara', 'Rosa', 'Dimitar', 'Dobrina'],
};

export const performers: Performer[] = wardrobe.flatMap(({ id, looks }) => {
  const extra = id === 'lamia' ? lamiaLooks.map(([label]) => label)
    : id === 'human-visitor' ? visitorLooks.map(([, look]) => look) : [balkanLooks[id]];
  return [...looks, ...extra].map((look, variant) => {
    const name = names[id][variant];
    return { name, key: name.toLowerCase().replaceAll(' ', '-'), design: id, variant, look };
  });
});

export function performerFor(design: Role, variant: number) {
  return performers.find(p => p.design === design && p.variant === variant)!;
}

export function ensemble(variant = balkanVariant): Casting {
  return Object.fromEntries(wardrobe.map(({ id }) => [id, performerFor(id, variant)])) as Casting;
}

export function assign(cast: Casting, role: Role, actor: Performer): Casting {
  const previous = wardrobe.find(({ id }) => cast[id].key === actor.key);
  const next = { ...cast };
  if (previous) next[previous.id] = cast[role];
  next[role] = actor;
  return next;
}

export function readCasting(params: URLSearchParams): Casting {
  let cast = ensemble(params.get('cast') === 'classic' ? 0 : balkanVariant);
  for (const { id } of wardrobe) {
    const value = params.get(id);
    if (!value) continue;
    const actor = performers.find(p => p.key === (value === 'stoyan-yunak' ? 'stoyan' : value) || (p.design === id && String(p.variant) === value));
    if (actor) cast = assign(cast, id, actor);
  }
  return cast;
}

export function writeCasting(params: URLSearchParams, cast: Casting) {
  const classic = wardrobe.every(({ id }) => cast[id].design === id && cast[id].variant === 0);
  params.set('cast', classic ? 'classic' : 'balkan');
  for (const { id } of wardrobe) {
    const actor = cast[id];
    if (classic || (actor.design === id && actor.variant === balkanVariant)) params.delete(id);
    else params.set(id, actor.key);
  }
}

export const initialCasting = readCasting(new URLSearchParams(typeof location === 'undefined' ? '' : location.search));
export function actorFor(cast: Casting, id: string): Performer | undefined {
  return Object.hasOwn(cast, id) ? cast[id as Role] : undefined;
}
