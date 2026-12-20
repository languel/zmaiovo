import type { FigureRig } from '../gameLook';
import type { Expression, FigureView } from '../figures';
import { assembled, costume, wardrobe, type PartName } from './costumes';
import { swatch, Work } from './work';

const cache = new Map<string, FigureRig>();
const picks = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const variantFor = (id: string) => (Number(picks.get(id)) === 1 ? 1 : Number(picks.get(id)) === 2 ? 2 : 0);
export const stature = (id: string) => (id === 'lamia' ? 1.76 : id === 'kuker-marin' ? 1.15 : 1);

export function stitchedHead(id: string) {
  const person = wardrobe.find((p) => p.id === id);
  if (!person) return;
  const size = id === 'lamia' ? 198 : id === 'kuker-marin' ? 128 : 106;
  return swatch(assembled(costume(person, variantFor(id)), true), size, size, 1);
}

/** Attach the catalog patterns to the village's existing walk, gesture and dance pivots.
 * Crop each layer to its stitches to keep the cache and draw calls small. */
export function stitchedRig(id: string, height: number, view: FigureView, exp?: Expression) {
  const person = wardrobe.find((p) => p.id === id);
  if (!person) return;
  const variant = variantFor(id);
  const key = [id, variant, height, view, exp].join('/');
  const hit = cache.get(key);
  if (hit) return hit;
  const parts = costume(person, variant, view, exp);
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
  const shoulder = (view === 'side' && id !== 'lamia' ? 0 : id === 'stoyan' || id === 'kuker-marin' ? 30 : 24) * unit;
  const jointY = id === 'lamia' ? 69 : 63;
  const arm = (s: number) => {
    const raised = new Work();
    const x = (s * shoulder) / unit;
    raised.stamp(parts[s === 1 ? 'armRight' : 'armLeft'], -x, -jointY);
    const pose = new Work();
    pose.stamp(raised, x, jointY, 1, -s * 2.48);
    return sprite(pose);
  };
  const rig: FigureRig = {
    parts: rigParts,
    height,
    density: density / unit,
    view,
    lean: 0,
    kind: id === 'lamia' ? 'serpent' : id === 'kuker-marin' ? 'kuker' : id === 'samodiva-raina' ? 'samodiva' : 'human',
    build: id === 'stoyan' || id === 'kuker-marin' ? 'trousered' : 'skirted',
    pivots: {
      neck: [0, -145 * unit],
      waist: [0, -90 * unit],
      shoulderLeft: [-shoulder, (jointY - 200) * unit],
      shoulderRight: [shoulder, (jointY - 200) * unit],
      hipLeft: [-15 * unit, -85 * unit],
      hipRight: [15 * unit, -85 * unit],
    },
    danceArms: { left: arm(-1), right: arm(1) },
  };
  if (cache.size >= 64) cache.delete(cache.keys().next().value!);
  cache.set(key, rig);
  return rig;
}
