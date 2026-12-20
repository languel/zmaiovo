import { spawnSync } from 'node:child_process';
import { createCloth } from '../../src/art/needle/relief.ts';
import { Chart } from '../../src/art/needle/chart.ts';
import { width, height } from '../../src/world/packs/villagePlan.ts';

export const pitch = 4,
  cols = width / pitch,
  rows = height / pitch;
export const chart = new Chart();
export const K = '262530',
  R = 'c03835',
  B = '5684a6',
  G = '56826a',
  Y = 'c89038',
  T = 'ceb787';
export const pathThread = 'f5e8cd';
export const sides = [-1, 1];

export function save(target) {
  const cloth = createCloth(width, height, 2.5, 29231, true);
  cloth.linen([249, 244, 228]);
  for (const [x, y, u, v, c, w] of chart.sew(pitch).strands) cloth.stitch(x + 2, y + 2, u + 2, v + 2, c, c === pathThread ? w * 0.68 : w);
  const { W, H } = cloth,
    rgb = cloth.light();
  const input = Buffer.concat([Buffer.from('P6\n' + W + ' ' + H + '\n255\n'), Buffer.from(rgb.buffer)]);
  for (const [file, args] of [
    [target, ['-q', '86']],
    [target.replace('.webp', '-overview.webp'), ['-resize', String(width), String(height), '-q', '90']],
  ]) {
    const result = spawnSync('cwebp', ['-quiet', ...args, '-sharp_yuv', '-mt', '-o', file, '--', '-'], { input });
    if (result.status !== 0) throw result.error ?? new Error(result.stderr.toString());
  }
}
