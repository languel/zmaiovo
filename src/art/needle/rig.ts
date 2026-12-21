import { actorFor, initialCasting } from './casting';
import { danceSleeve, balkanVariant, isBalkan, type SnakeLock } from './balkan';
import type { FigureRig } from '../gameLook';
import type { Expression, FigureView } from '../figures';
import { assembled, costume, coilCharts, wardrobe, type PartName } from './costumes';
import { swatch, Work } from './work';

const cache = new Map<string, FigureRig>();
export const stature = (role: string, cast = initialCasting) => {
  const id = actorFor(cast, role)?.design ?? role;
  return id === 'lamia' ? 1.76 : id === 'kuker-marin' ? 1.15 : 1;
};

export function stitchedHead(role: string, cast = initialCasting) {
  const actor = actorFor(cast, role);
  if (!actor) return;
  const { design: id, variant } = actor;
  const person = wardrobe.find((p) => p.id === id);
  if (!person) return;
  if (id === 'lamia' && variant === balkanVariant) {
    const portrait = costume(person, variant, 'front', undefined, undefined, 'portrait');
    return swatch(assembled(portrait, true), 100, 100, 2);
  }
  const size = id === 'lamia' ? 164 : id === 'kuker-marin' ? 116 : 96;
  return swatch(assembled(costume(person, variant), true), size, size, 1);
}

/** Attach the catalog patterns to the village's existing walk, gesture and dance pivots.
 * Crop each layer to its stitches to keep the cache and draw calls small. */
export function stitchedRig(role: string, height: number, view: FigureView, exp?: Expression, cast = initialCasting) {
  const actor = actorFor(cast, role);
  if (!actor) return;
  const { design: id, variant } = actor;
  const person = wardrobe.find((p) => p.id === id);
  if (!person) return;
  if (id === 'lamia') view = 'front';
  const key = [id, variant, height, view, exp].join('/');
  const hit = cache.get(key);
  if (hit) return hit;
  const coils = id === 'lamia' ? coilCharts(variant) : undefined;
  const locks: SnakeLock[] = [];
  const parts = costume(person, variant, view, exp, coils, locks);
  const unit = height / 200;
  const density = 2;
  function sprite(work: Work) {
    const xs = work.strands.flatMap(([x, , u, , , w]) => [x - w, u - w, x + w, u + w]);
    const ys = work.strands.flatMap(([, y, , v, , w]) => [y - w, v - w, y + w, v + w]);
    if (!xs.length) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      return { canvas, ox: 0, oy: 0 };
    }
    const x = Math.floor(Math.min(...xs)) - 6,
      y = Math.floor(Math.min(...ys)) - 6;
    const w = Math.ceil(Math.max(...xs)) - x + 6,
      h = Math.ceil(Math.max(...ys)) - y + 6;
    const centered = new Work();
    centered.stamp(work, -x - w / 2, -y - h / 2);
    return { canvas: swatch(centered, w, h, density), ox: -x * density, oy: (200 - y) * density };
  }
  const rigParts = {} as FigureRig['parts'];
  for (const k of Object.keys(parts) as PartName[]) rigParts[k] = sprite(parts[k]);
  const humanLamia = id === 'lamia' && isBalkan(id, variant);
  const trousers = id === 'human-visitor' && (variant === balkanVariant || variant === balkanVariant + 3);
  const masked = id === 'kuker-marin' && isBalkan(id, variant);
  const profile = view === 'side' && (id !== 'lamia' || humanLamia);
  const broad = trousers || id === 'stoyan' || id === 'kuker-marin';
  const shoulder = (profile ? 0 : masked ? 39 : broad ? 30 : 24) * unit;
  const raiseAngle = masked ? (profile ? 1.68 : 2.17) : 2.48;
  const jointY = masked ? 72 : id === 'lamia' && !humanLamia ? 69 : 63;
  const arm = (s: number) => {
    const raised = new Work();
    const x = (s * shoulder) / unit;
    const sleeve = isBalkan(id, variant)
      ? danceSleeve(person.id, variant, s, Math.round(Math.abs(x) / 3))
      : parts[s === 1 ? 'armRight' : 'armLeft'];
    raised.stamp(sleeve, -x, -jointY);
    const pose = new Work();
    pose.stamp(raised, x, jointY, 1, -s * raiseAngle);
    return sprite(pose);
  };
  const rig: FigureRig = {
    parts: rigParts,
    height,
    density: density / unit,
    view,
    lean: 0,
    kind: id === 'lamia' ? 'serpent' : id === 'kuker-marin' ? 'kuker' : id === 'samodiva-raina' ? 'samodiva' : 'human',
    build: trousers || id === 'stoyan' || id === 'kuker-marin' ? 'trousered' : 'skirted',
    pivots: {
      neck: [0, -145 * unit],
      waist: [0, -90 * unit],
      shoulderLeft: [-shoulder, (jointY - 200) * unit],
      shoulderRight: [shoulder, (jointY - 200) * unit],
      hipLeft: [-15 * unit, -85 * unit],
      hipRight: [15 * unit, -85 * unit],
    },
    locks: locks.map(({ chart, side, rootY, headX }) => ({
      sprite: sprite(chart.sew(3)),
      root: [side * 7 * 3 * unit, (rootY * 3 - 200) * unit],
      length: (headX - 7) * 3 * unit,
    })),
    coils: coils ? { tip: sprite(coils.tip.sew(3)), rear: sprite(coils.rear.sew(3)) } : undefined,
    danceArms: coils ? undefined : { left: arm(-1), right: arm(1) },
  };
  if (cache.size >= 64) cache.delete(cache.keys().next().value!);
  cache.set(key, rig);
  return rig;
}
