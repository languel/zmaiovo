import { animals, animalPattern, type Animal } from './wildlife.ts';
import {
  Work,
  type Point,
  polar,
  circle,
  points,
  bezier,
  tau,
  sin,
  cos,
  ink,
  navy,
  red,
  cream,
  light,
  gold,
  pink,
  green,
  mint,
  blue,
  brown,
  wine,
} from './work.ts';

export const patterns = [
  ['halo', 'Mirror star', 'Medallions', [1], true],
  ['poppy', 'Satin poppy', 'Flowers', [13], false],
  ['tree', 'Tree of coins', 'Flowers', [7], true],
  ['bird', 'Orchard bird', 'Counted', [11, 12], false],
  ['lace', 'Eyelet fan', 'Borders', [4, 12], true],
  ['plume', 'Beaded plume', 'Flowers', [8], true],
  ['clasp', 'Braided clasp', 'Knots', [9, 10], false],
  ['blossoms', 'Red mirrors', 'Medallions', [6], false],
  ['sprig', 'Branch of six', 'Flowers', [5], false],
  ['wheel', 'Chain wheel', 'Medallions', [16], true],
  ['pair', 'Meeting birds', 'Counted', [12], false],
  ['cuff', 'Looped cuff', 'Borders', [2], false],
  ['vine', 'Winding vine', 'Borders', [14, 15], false],
  ['leaf', 'Paisley leaf', 'Flowers', [16], true],
  ['knot', 'Endless cord', 'Knots', [9, 10], false],
  ['ribbon', 'Festival braid', 'Borders', [3], false],
  ['cross', 'Forked star', 'Counted', [11, 14, 15], false],
  ['tassel', 'Corner tassel', 'Knots', [5], false],
  ...animals,
] as const;
export type Pattern = (typeof patterns)[number];
const sides = [-1, 1];
const { PI } = Math;

function coin(p: Work, x: number, y: number, r: number, c = gold) {
  p.fill(circle(x, y, r), brown, ink);
  p.path(circle(x, y, r * 0.84), c, Math.min(3, r * 0.28), true);
  p.dot(x, y, r * 0.47, ink);
  p.dot(x - r * 0.28, y - r * 0.32, r * 0.21, cream);
}

function braid(p: Work, ps: Point[], c: string, w = 6) {
  p.path(ps, ink, w + 2);
  p.path(ps, c, w);
  for (let i = 2; i < ps.length; i += 2) {
    const [x, y] = ps[i],
      [u, v] = ps[i - 2];
    const d = Math.hypot(x - u, y - v) || 1;
    const dx = ((x - u) * w * 0.35) / d,
      dy = ((y - v) * w * 0.35) / d;
    p.thread([u - dy, v + dx], [x + dy, y - dx], c === red ? 'ff614d' : light, w * 0.26);
  }
}
function wreath(p: Work, x: number, y: number, r: number, n: number, c: string) {
  for (let j = 0; j < n; j++) {
    const a = (tau * j) / n;
    p.thread(polar(x, y, r * 0.87, a), polar(x, y, r * 1.09, a + 0.06), c, (r * 2.9) / n);
  }
}
function counted(p: Work, rows: string[], x: number, y: number, d: number, colors: string[], dir = 1) {
  rows.forEach((row, j) =>
    [...row].forEach((v, i) => {
      if (v === '.') return;
      const X = x + dir * i * d,
        Y = y + j * d;
      p.thread([X - d * 0.4, Y - d * 0.4], [X + d * 0.4, Y + d * 0.4], ink, d * 0.52);
      p.thread([X + d * 0.4, Y - d * 0.4], [X - d * 0.4, Y + d * 0.4], colors[+v], d * 0.71);
    }),
  );
}
const bird = [
  '..000............',
  '.01110...........',
  '221010...........',
  '..0110...........',
  '...010...........',
  '...010...........',
  '...011000........',
  '...01122200......',
  '...0112222200....',
  '....011333322000.',
  '.....011111114440',
  '......00000000444',
  '.......0..0....44',
  '.......0..0......',
  '......00.00......',
];
const flowerGrid = ['..000..', '.01110.', '0122210', '0123210', '0122210', '.01110.', '..000..'];
const stem = (s: number) => bezier([0, 72], [s * 16, -6], [s * 25, 3], [s * 57, -35]);

export function makePattern(id: Pattern[0], seed = 7) {
  if (animals.some(([name]) => name === id)) return animalPattern(id as Animal, seed);
  const p = new Work(seed);
  const alt = Math.abs(Math.trunc(seed)) % 3;
  const n = 6 + 2 * alt;
  const tone = [red, pink, blue][alt];
  switch (id) {
    case 'halo':
    case 'wheel': {
      const count = id === 'halo' ? n + 2 : 8;
      for (let i = 0; i < count; i++) {
        const a = (i * tau) / count;
        if (id === 'halo') {
          for (let k = 0; k < 3; k++) {
            const r = 80 - k * 14;
            p.path(
              [polar(0, 0, r * 0.67, a - PI / count), polar(0, 0, r, a), polar(0, 0, r * 0.67, a + PI / count)],
              [pink, light, red][k],
              5.2,
            );
          }
          p.petal(...polar(0, 0, 61, a + PI / count), a + PI / count, 16, 5, green);
        } else {
          for (let k = 0; k < 3; k++) {
            const r = 69 - k * 8;
            const ps = points(31, (j) =>
              polar(0, 0, 26 + (r - 26) * sin((PI * j) / 30) ** 0.48, a + (j / 30 - 0.5) * 0.77 * (1 - 0.18 * k)),
            );
            braid(p, ps, k === 2 ? green : i % 2 ? pink : gold, 4.4);
          }
          p.path([polar(0, 0, 75, a - PI / count), polar(0, 0, 89, a), polar(0, 0, 75, a + PI / count)], cream, 2.7);
          p.thread(polar(0, 0, 29, a), polar(0, 0, 48, a), i % 2 ? light : blue, 6);
        }
      }
      for (let i = 0; i < 3; i++) braid(p, circle(0, 0, 12 + i * 6), [gold, tone, green][i], 4);
      coin(p, 0, 0, 10, cream);
      break;
    }
    case 'blossoms':
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          [x, y] = polar(0, 0, 60, a);
        p.blossom(x, y, 21, red, 8, ink);
        coin(p, x, y, 7);
        coin(p, ...polar(0, 0, 48, a + PI / n), 5);
      }
      p.blossom(0, 0, 38, red, n + 4, ink);
      for (let i = 0; i < 8; i++) coin(p, ...polar(0, 0, 16, (i * tau) / 8), 5);
      coin(p, 0, 0, 8);
      break;
    case 'poppy':
      for (const s of sides) {
        braid(p, bezier([0, 25], [s * 16, 82], [s * 70, 65], [s * 70, -38]), green, 4);
        for (let j = 0; j < 4; j++) p.petal(s * (13 + j * 12), 52 - j * 4, 1.6 - s * 0.92, 32, 9, j % 2 ? green : mint, navy);
        p.petal(s * 64, -29, -1.57 + s * 0.56, 36, 13, red, wine);
      }
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < n - k * 2; i++) {
          const a = (i * tau) / (n - k * 2) + k * 0.6;
          const r = 61 - 14 * k;
          p.petal(0, -10, a, r, (2.65 * r) / (n - k * 2), [red, tone, pink][k], wine);
          p.thread(polar(0, -10, r * 0.45, a), polar(0, -10, r * 0.88, a + 0.09), cream, 2.8);
        }
      coin(p, 0, -10, 12);
      break;
    case 'sprig':
    case 'tree':
    case 'plume': {
      const tree = id === 'tree',
        plume = id === 'plume';
      for (const s of sides) {
        const branch = stem(s);
        if (!plume) braid(p, branch, tree ? red : ink, 4);
        if (!tree && !plume) {
          p.blossom(s * 57, -35, 21, red, n, ink);
          for (const j of [6, 12, 18, 24]) {
            const [x, y] = branch[j];
            p.petal(x, y, -PI / 2 + s * (j % 4 ? 1.45 : -0.56), 21, 5, j % 4 ? ink : red);
            p.dot(x + s * 12, y + 5, 2.7, red);
          }
        } else {
          for (let j = 0; j < 4; j++) {
            const path = bezier([0, 60 - j * 15], [s * 34, 5 - j * 18], [s * 59, 69 - j * 17], [s * (76 - j * 6), -7 - j * 12]);
            path.forEach(([x, y], i) => {
              if (i % 2 === 0) p.thread([x - 1, y + 2], [x + 2, y - 2], [gold, cream, tone, green][j], 3.9);
            });
          }
          if (tree) {
            coin(p, s * 53, -33, 17, red);
            wreath(p, s * 53, -33, 22, 22, gold);
            for (let j = 0; j < 5; j++) coin(p, s * (21 + j * 11), 60 - j * 8, 4.8);
          } else for (let j = 0; j < 6; j++) p.dot(s * 11, 38 - j * 9, 3.7, pink);
        }
      }
      braid(
        p,
        points(27, (i) => [0, 78 - 4.55 * i]),
        plume ? blue : red,
        7,
      );
      if (id === 'sprig') p.blossom(0, -56, 26, red, n, ink);
      else {
        for (let i = 0; i < 3; i++) wreath(p, 0, -55, 18 + 6 * i, 22 + 6 * i, [red, green, gold][i]);
        coin(p, 0, -55, 13, tone);
      }
      break;
    }
    case 'leaf':
      for (let i = 0; i < 3; i++) {
        const size = 1 - i * 0.24;
        const ps = points(70, (j) => {
          const a = (j * tau) / 69;
          return [size * (51 * sin(a) * (1 - 0.46 * cos(a)) + 24 * cos(a)), size * (-77 * cos(a) + 9)];
        });
        braid(p, ps, [green, gold, pink][i], 6);
      }
      p.blossom(-5, 20, 23, tone, n, light);
      break;
    case 'bird':
    case 'pair': {
      const pair = id === 'pair',
        d = pair ? 4.55 : 8.9;
      for (const s of pair ? sides : [1]) {
        counted(p, bird, s * (pair ? 24 : -74), pair ? -19 : -50, d, [ink, alt === 1 ? gold : pink, blue, red, green], s);
        counted(p, flowerGrid, s * (pair ? 47 : 23), pair ? -60 : -71, d * 0.79, [ink, green, red, light]);
      }
      if (pair) {
        p.path(
          [
            [0, 44],
            [0, -36],
          ],
          green,
          5,
        );
        p.blossom(0, -39, 17, tone);
        for (const s of sides) p.petal(0, 12, -1.57 + s * 0.85, 24, 6, green);
      }
      p.path(
        [
          [-87, 73],
          [87, 73],
        ],
        ink,
        4,
      );
      for (let j = -7; j <= 7; j++) p.gem(j * 11, 82, 5, j % 2 ? red : blue, ink);
      break;
    }
    case 'cross':
      for (let i = 0; i < 4; i++) {
        const arm = new Work();
        counted(
          arm,
          [
            '00.......00',
            '010.....010',
            '01100000110',
            '01111111110',
            '01112221110',
            '01112221110',
            '01111111110',
            '.000111000.',
            '....010....',
            '....010....',
          ],
          -35,
          -82,
          7,
          [ink, tone, navy],
        );
        p.stamp(arm, 0, 0, 1, (i * PI) / 2);
        p.petal(...polar(0, 0, 58, (i * PI) / 2 + 0.785), (i * PI) / 2 + 0.785, 22, 9, green);
      }
      p.gem(0, 0, 17, red, light);
      break;
    case 'clasp':
    case 'knot': {
      for (const s of sides) {
        const loop = bezier([0, -20], [s * 103, -85], [s * 103, 75], [0, 20]);
        braid(p, loop, red, 8);
        for (const dir of sides) {
          if (id === 'clasp') braid(p, bezier([0, dir * 22], [s * 24, dir * 29], [s * 49, dir * 85], [s * 16, dir * 63]), red, 6);
          else braid(p, bezier([s * 20, 0], [s * 79, dir * 102], [-s * 79, dir * 102], [-s * 20, 0]), red, 6);
        }
      }
      braid(
        p,
        [
          [0, -26],
          [25, 0],
          [0, 26],
          [-25, 0],
          [0, -26],
        ],
        red,
        7,
      );
      if (id === 'clasp')
        braid(
          p,
          [
            [0, 24],
            [-24, 55],
            [0, 91],
            [24, 55],
            [0, 24],
          ],
          red,
          6,
        );
      break;
    }
    case 'tassel':
      for (let j = 0; j < 39; j++) {
        const x = (p.rng() - 0.5) * 84;
        p.path(bezier([0, -37], [x * 0.42, -21], [x * 0.32, 45], [x, 67 + p.rng() * 21]), [red, ink, wine][j % 3], 2.8);
      }
      braid(p, bezier([0, -41], [-48, -98], [48, -98], [0, -41]), red, 7);
      for (let i = 0; i < 4; i++) p.thread([-14, -38 + i * 4], [14, -38 + i * 4], i % 2 ? gold : ink, 4.7);
      break;
    case 'cuff':
    case 'lace':
    case 'vine':
    case 'ribbon': {
      const lace = id === 'lace',
        vine = id === 'vine',
        cuff = id === 'cuff';
      const c = lace ? cream : cuff ? red : ink;
      const count = 5 + alt;
      const d = 336 / count;
      for (const s of sides) {
        for (const y of [44, 51])
          p.path(
            [
              [-169, y * s],
              [169, y * s],
            ],
            c,
            3,
          );
        for (let j = -165; j < 168; j += 7) p.thread([j, 45 * s], [j + 2, 51 * s], lace ? blue : gold, 2.5);
      }
      for (let j = 0; j < count; j++) {
        const x = -168 + (j + 0.5) * d;
        if (lace) {
          for (let k = 1; k <= 4; k++)
            p.path(
              points(24, (i) => [x - d * 0.48 * cos((PI * i) / 23), 16 - (k * 6 + 14) * sin((PI * i) / 23)]),
              k === 4 ? blue : cream,
              3,
            );
          for (let i = -1; i <= 1; i++) p.path(circle(x + i * 14, 28, 6), cream, 3, true);
          for (let i = -3; i <= 3; i++)
            p.path(
              [
                [x, 14],
                [x + i * 7, -7],
              ],
              cream,
              2,
            );
        } else if (cuff) {
          p.path(circle(x, 6, 14), red, 5, true);
          p.path(
            points(40, (i) => polar(x, -12, i * 0.37, i * 0.34)),
            ink,
            2,
          );
          for (const s of sides) p.petal(x, 20, -1.57 + s * 1.1, 24, 8, red);
          for (let i = -2; i <= 2; i++) p.thread([x + i * 8, 26], [x + i * 8 + 4, 37], red, 3.8);
        } else if (vine) {
          counted(p, flowerGrid, x - 16, -15, 5.4, [red, red, green, gold]);
          p.path(
            points(35, (i) => [x - d / 2 + (i * d) / 34, 31 * sin((i * PI) / 34) * (j % 2 ? 1 : -1)]),
            blue,
            4,
          );
          for (const s of sides) p.petal(x - d / 2, 0, 1.57 * s + 0.37, 23, 5, s > 0 ? green : pink);
        } else {
          for (const s of sides) {
            braid(
              p,
              points(21, (i) => [x - d / 2 + (i * d) / 20, s * (8 + 8 * sin((i * PI) / 20))]),
              red,
              5,
            );
            p.path(
              [
                [x - d / 2, s * 26],
                [x + d / 2, s * 26],
              ],
              blue,
              6,
            );
            for (let i = -2; i <= 2; i++) p.thread([x + i * 9 - 3, s * 34], [x + i * 9 + 3, s * 39], i % 2 ? green : gold, 4);
          }
          p.blossom(x, 0, 10, tone);
        }
      }
      break;
    }
  }
  // Small dye and tension variations keep repeated charts reproducible.
  const variation = p.rng();
  for (const strand of p.strands) {
    strand[5] *= 0.94 + 0.08 * variation + 0.05 * p.rng();
  }
  return p;
}
