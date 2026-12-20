import { createSeededRng } from '../../core/rng.ts';
import { createCloth } from './relief.ts';

export type Point = [number, number];
export type Strand = [number, number, number, number, string, number];
export const tau = 2 * Math.PI;
export const { sin, cos } = Math;
export const polar = (x: number, y: number, r: number, a: number): Point => [x + r * cos(a), y + r * sin(a)];
export const ink = '241829',
  navy = '13264b',
  red = 'cc1930',
  wine = '7c112c',
  pink = 'f37393',
  gold = 'f2ad21',
  light = 'ffdf68',
  cream = 'fff4d9',
  green = '0f7850',
  mint = '71cb97',
  teal = '00645f',
  blue = '297cb4',
  black = '151622',
  brown = '71321d';
export function points(n: number, at: (i: number) => Point) {
  return Array.from({ length: n }, (_, i) => at(i));
}
export function circle(x: number, y: number, rx: number, ry = rx) {
  return points(36, (i) => [x + rx * cos((i * tau) / 36), y + ry * sin((i * tau) / 36)]);
}
export function bezier(a: Point, b: Point, c: Point, d: Point) {
  return points(29, (i) => {
    const t = i / 28,
      s = 1 - t;
    const p = (k: number) => a[k] * s ** 3 + 3 * b[k] * s * s * t + 3 * c[k] * t * t * s + d[k] * t ** 3;
    return [p(0), p(1)];
  });
}

/** Paths and satin fills resolve to portable stitch coordinates. All generators
 * use this format, including the individual parts of moving figures. */
export class Work {
  strands: Strand[] = [];
  counted = false;
  rng: () => number;
  constructor(seed = 7) {
    this.rng = createSeededRng(seed);
  }
  thread(a: Point, b: Point, c: string, w = 2.4) {
    this.strands.push([...a, ...b, c, w]);
  }
  path(ps: Point[], c: string, w = 2.5, closed = false) {
    for (let i = 1; i < ps.length + Number(closed); i++) {
      const [x, y] = ps[i - 1],
        [u, v] = ps[i % ps.length];
      const n = Math.ceil(Math.hypot(u - x, v - y) / 9);
      for (let j = 0; j < n; j++)
        this.thread(
          [x + ((u - x) * j) / n, y + ((v - y) * j) / n],
          [x + ((u - x) * (j + 1)) / n, y + ((v - y) * (j + 1)) / n],
          c,
          w,
        );
    }
  }
  fill(ps: Point[], c: string, edge: string | null = ink, angle = 0.4, w = 2.3) {
    const u = cos(angle),
      v = sin(angle);
    const rows = ps.map(([x, y]) => [x * u + y * v, y * u - x * v]);
    const ys = rows.map((p) => p[1]),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const n = Math.max(1, Math.ceil((bottom - top) / (w * 0.76)));
    for (let i = 0; i < n; i++) {
      const y = top + ((i + 0.5) * (bottom - top)) / n;
      const xs: number[] = [];
      let [a, b] = rows[rows.length - 1];
      for (const [x, z] of rows) {
        if (b > y !== z > y) xs.push(a + ((x - a) * (y - b)) / (z - b));
        a = x;
        b = z;
      }
      xs.sort((a, b) => a - b);
      const p = (x: number): Point => [x * u - y * v, x * v + y * u];
      for (let j = 1; j < xs.length; j += 2) {
        let x = xs[j - 1];
        while (x < xs[j]) {
          const end = xs[j] - x > 26 ? x + 11 + this.rng() * 11 : xs[j];
          this.thread(p(x), p(end), c, w);
          x = end;
        }
      }
    }
    if (edge) this.path(ps, edge, 2.4, true);
  }
  dot(x: number, y: number, r: number, c: string) {
    this.thread([x - r * 0.24, y + r * 0.25], [x + r * 0.24, y - r * 0.25], c, r * 1.62);
  }
  gem(x: number, y: number, r: number, c: string, edge = gold) {
    this.fill(
      [
        [x, y - r],
        [x + r * 0.74, y],
        [x, y + r],
        [x - r * 0.74, y],
      ],
      c,
      edge,
    );
    this.dot(x - 1, y - 1, r * 0.24, cream);
  }
  petal(x: number, y: number, a: number, r: number, w: number, c: string, edge: string | null = null) {
    const p = (u: number, v: number): Point => [x + cos(a) * u * r - sin(a) * v * w, y + sin(a) * u * r + cos(a) * v * w];
    this.fill(
      [...bezier(p(0, 0), p(0.48, -1.4), p(0.92, -1.15), p(1, 0)), ...bezier(p(1, 0), p(0.92, 1.15), p(0.48, 1.4), p(0, 0))],
      c,
      edge,
      a + 0.28,
      1.9,
    );
  }
  blossom(x: number, y: number, r: number, c: string, n = 6, heart = gold) {
    for (let j = 0; j < n; j++) this.petal(x, y, (tau * j) / n - 1.57, r, (r * 2.18) / n, c);
    this.dot(x, y, r * 0.35, heart);
  }
  stamp(source: Work, x: number, y: number, scale = 1, angle = 0) {
    this.counted ||= source.counted;
    const u = cos(angle) * scale,
      v = sin(angle) * scale;
    for (const [a, b, d, e, c, w] of source.strands)
      this.strands.push([x + a * u - b * v, y + b * u + a * v, x + d * u - e * v, y + e * u + d * v, c, w * scale]);
  }
}

export function swatch(work: Work, w: number, h: number, density: number, ground?: [number, number, number]) {
  const canvas = document.createElement('canvas');
  const cloth = createCloth(w, h, density, 571, work.counted);
  if (ground) cloth.linen(ground);
  for (const [x, y, a, b, c, r] of work.strands) cloth.stitch(x + w / 2, y + h / 2, a + w / 2, b + h / 2, c, r);
  const rgb = cloth.light();
  canvas.width = cloth.W;
  canvas.height = cloth.H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < cloth.relief.length; i++) {
    img.data[4 * i] = rgb[3 * i];
    img.data[4 * i + 1] = rgb[3 * i + 1];
    img.data[4 * i + 2] = rgb[3 * i + 2];
    img.data[4 * i + 3] = ground || cloth.relief[i] > 0 ? 255 : 0;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
