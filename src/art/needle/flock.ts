import { brook } from '../../world/packs/villagePlan';
import { type Animal, animalPattern } from './wildlife';
import { swatch } from './work';

const samples = new Map<Animal, HTMLCanvasElement>();
const { sin, cos } = Math;
const butterflies: [number, number][] = [
  [184, 444],
  [331, 325],
  [508, 624],
  [1016, 580],
  [625, 239],
  [1217, 378],
  [1351, 736],
  [936, 856],
  [212, 840],
  [863, 269],
];
const yards: [Animal, number, number][] = [
  ['rooster', 284, 692],
  ['rooster', 1180, 959],
  ['hare', 1012, 995],
  ['hare', 1360, 435],
  ['hare', 154, 343],
];
const flights = [
  [302, 369],
  [589, 319],
  [911, 331],
  [1026, 692],
  [1252, 770],
];

/** One stamp per species. Vary the motion by habitat and draw beneath the cast. */
export function paintWildlife(ctx: CanvasRenderingContext2D, t: number) {
  function sew(id: Animal, x: number, y: number, size: number, flip = 1, angle = 0) {
    let canvas = samples.get(id);
    if (!canvas) {
      canvas = swatch(animalPattern(id, 7), 210, 210, 1);
      samples.set(id, canvas);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(flip, 1);
    ctx.drawImage(canvas, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.save();
  ctx.imageSmoothingQuality = 'medium';
  // The shoals follow the meanders between bridges.
  for (const [i, base] of [160, 403, 617, 919, 1044].entries()) {
    const phase = t * 0.43 + i * 4;
    const y = base + 23 * sin(phase),
      x = brook(y).x + 7 * sin(phase * 2);
    const slope = (brook(y + 1).x - brook(y - 1).x) / 2;
    sew(i % 2 ? 'carp' : 'trout', x, y, 37, cos(phase) > 0 ? -1 : 1, Math.atan2(1, slope) + 0.15 * sin(phase * 6));
  }
  for (const [i, base] of [241, 494, 810].entries()) {
    const phase = t * 0.27 + i * 4;
    const y = base + 10 * sin(phase),
      x = brook(y).x + 10 * sin(phase * 2);
    const facing = cos(phase * 2) > 0 ? -1 : 1;
    sew('mallard', x, y, 48, facing, 0.045 * sin(t * 3));
    if (i !== 1)
      for (let j = 1; j <= 2; j++) {
        const b = y + j * 22;
        sew('duckling', brook(b).x + 7 * sin(phase * 2 - j * 0.9), b, 30, facing, 0.06 * cos(t * 4 - j));
      }
  }
  sew('carp', 241 + 26 * sin(t * 0.46), 272 + 12 * cos(t * 0.46), 39, cos(t * 0.46) > 0 ? -1 : 1);
  for (const [i, [x, y]] of butterflies.entries()) {
    const a = t * 0.75 + 3 * i;
    sew(i % 2 ? 'tortoiseshell' : 'bluewing', x + 18 * cos(a), y + 13 * sin(2 * a), 31, 0.7 + 0.3 * cos(10 * a), sin(a) * 0.35);
  }
  for (const [i, [x, y]] of flights.entries()) {
    const a = t * 0.3 + i * 5;
    sew('swallow', x + 62 * sin(a), y + 15 * sin(2 * a), 38, cos(a) > 0 ? -1 : 1, 0.24 * cos(2 * a));
  }
  for (const [i, [id, x, y]] of yards.entries()) {
    const a = t * 0.55 + 2 * i;
    const hop = id === 'hare' ? Math.max(0, sin(6 * a)) ** 3 * 8 : 0;
    sew(id, x + 14 * sin(a), y - hop, 45, cos(a) > 0 ? -1 : 1, id === 'rooster' ? -(Math.max(0, sin(4 * a)) ** 6) * 0.32 : 0);
  }
  ctx.restore();
}
