import { balkanCostume, balkanVariant, isBalkan, type SnakeLock } from './balkan.ts';
import { Work, wine, gold, red, navy, light } from './work.ts';
import { Chart } from './chart.ts';
import type { FigureView, Expression } from '../figures';
const emerald = '009754',
  jade = '18d88b',
  sapphire = '0646ba',
  scarlet = 'ed142d',
  violet = '812398',
  fuchsia = 'fa3681';
export const wardrobe = [
  {
    id: 'lamia',
    name: 'Lamia',
    looks: ['Emerald sovereign', 'Twin vipers', 'Moon eclipse'],
    refs: [1, 7, 8, 16],
    colors: [emerald, jade, scarlet],
  },
  {
    id: 'baba-rada',
    name: 'Baba Rada',
    looks: ['Rose hip', 'Elderflower', 'Wild thyme'],
    refs: [2, 5, 6],
    colors: [scarlet, emerald, violet],
  },
  {
    id: 'kuker-marin',
    name: 'Kuker Marin',
    looks: ['Copper bells', 'Longhorn', 'Fire mask'],
    refs: [1, 7, 9, 10],
    colors: [wine, gold, jade],
  },
  {
    id: 'stoyan',
    name: 'Stoyan',
    looks: ['Forge fire', 'Indigo waistcoat', 'Sun hammer'],
    refs: [3, 9, 10, 11],
    colors: [sapphire, scarlet, gold],
  },
  {
    id: 'samodiva-raina',
    name: 'Samodiva Raina',
    looks: ['Kingfisher', 'Water lily', 'Hawthorn'],
    refs: [4, 8, 13],
    colors: ['0764db', '17cdb4', fuchsia],
  },
  {
    id: 'tsveta',
    name: 'Tsveta Vezachka',
    looks: ['Festival silk', 'Berry dance', 'Garden sash'],
    refs: [3, 12, 14, 15],
    colors: [fuchsia, scarlet, '24b860'],
  },
  {
    id: 'human-visitor',
    name: 'Traveler',
    looks: ['Saffron road', 'Night caravan', 'Spring fair'],
    refs: [11, 12, 16],
    colors: ['ff9217', sapphire, red],
  },
] as const;
export type Character = (typeof wardrobe)[number];
const sides = [-1, 1];
const bodyParts = ['legLeft', 'legRight', 'skirt', 'torso', 'head', 'armLeft', 'armRight'] as const;
export type PartName = (typeof bodyParts)[number];
export type Costume = Record<PartName, Work>;
const abs = Math.abs;
const K = '150f22',
  C = 'fff0cc',
  Y = 'ffbf16',
  V = 'aa1634',
  F = 'f1ae72',
  H = 'a65a39',
  L = 'ffe4aa';
type Parts = Record<PartName, Chart>;

// Each row is a count from the centre seam. Use a long narrow mask and a
// broken brow, with one line of flax down the bridge of the nose.
function face(p: Chart, view: FigureView, expression?: Expression, lamia = false, elder = false) {
  const k = K,
    f = lamia ? 'd9bf85' : elder ? 'd7965e' : F,
    h = lamia ? '91704d' : H,
    l = lamia ? C : L,
    r = V;
  const e = lamia ? 'ffe424' : k;
  if (view === 'back') return;
  const profile = view === 'side';
  p.motif(
    profile ? -2 : -5,
    9,
    profile
      ? [
          'fffffffh',
          'ffffflff',
          'ffhkkkkkk',
          'ffhflekf',
          'ffhffflfl',
          'ffffflffll',
          'fffffhff',
          'hfffffrr',
          'hhfffffh',
          '.hhffff',
        ]
      : [
          'hfffffffffh',
          'hfffflffffh',
          'kkkkflfkkkk',
          'hfhkkfkkhfh',
          'hfehflfhefh',
          'hfffhlffffh',
          '.hffhhfffh.',
          '.hfffffffh.',
          '..hfffffh..',
          '...hhffh...',
        ],
    { k, h, l, e, f, r },
  );
  if (!profile) {
    if (lamia) {
      for (const s of sides) {
        p.line(K, [s * 6, 10], [s * 4, 12], [s, 13]);
        p.line(e, [s * 4, 12], [s * 2, 13]);
        p.set(s * 3, 13, K);
        p.set(s * 4, 14, K);
      }
    }
    p.line(r, [-1, 16], [1, 16]);
    if (elder) {
      p.set(-3, 15, h);
      p.set(3, 15, h);
      p.set(2, 16, h);
    }
    if (expression === 'grim' || expression === 'sly') p.set(-1, 12, k);
    if (expression === 'awed') p.set(0, 17, k);
    if (expression === 'glad') p.set(2, 16, r);
  }
}
export function coilCharts(variant: number) {
  const v = isBalkan('lamia', variant) ? balkanVariant : variant;
  const tip = new Chart(),
    rear = new Chart(),
    front = new Chart();
  const palette = v === balkanVariant ? 0 : v;
  const c = [emerald, 'b30e56', sapphire][palette],
    d = [jade, fuchsia, '44c9ef'][palette],
    trim = [scarlet, Y, 'f94b88'][palette];
  // A continuous serpent climbing out of a single long loop. Separate the
  // forward and returning runs with a saw-tooth line of belly scales.
  function snake(q: Chart, path: [number, number][], radius: number, start = 23) {
    const axis = new Chart();
    axis.line(K, ...path);
    for (let y = start; y <= 66; y++)
      for (let x = -33; x <= 33; x++) {
        let dist = 1000,
          along = 0,
          t = 0;
        for (const cell of axis.cells.keys()) {
          const j = Math.floor(cell / 2048),
            i = cell - 2048 * j - 1024;
          const r = (x - i) ** 2 + (y - j) ** 2;
          if (r < dist) {
            dist = r;
            along = t;
          }
          t++;
        }
        if (dist > (radius + 0.45) ** 2) continue;
        const band = Math.round(Math.sqrt(dist)),
          offset = Math.abs(((along + 2) % 8) - 4);
        q.set(x, y, band === radius ? K : band === radius - 1 ? d : offset + band === 2 ? Y : offset + band === 0 ? trim : c);
      }
  }
  snake(
    tip,
    [
      [18, 55],
      [24, 53],
      [28, 48],
      [28, 42],
      [26, 40],
    ],
    2,
  );
  tip.line(Y, [25, 42], [25, 39], [30, 34], [30, 32]);
  tip.set(31, 33, trim);
  snake(
    rear,
    [
      [17, 59],
      [3, 58],
      [-15, 58],
      [-22, 54],
      [-22, 50],
      [-16, 47],
      [9, 47],
      [17, 50],
      [21, 55],
      [20, 59],
      [15, 62],
      [-12, 62],
    ],
    4,
  );
  snake(
    front,
    [
      [-12, 62],
      [-20, 61],
      [-24, 57],
      [-23, 54],
      [-19, 51],
      [3, 51],
      [10, 49],
      [11, 45],
      [9, 40],
      [1, 36],
      [-1, 32],
    ],
    4,
    v === balkanVariant ? 43 : 23,
  );
  // This run continues into the bottom course of the rear loop. Remove
  // the round end cap where the two sections meet.
  front.rect(-11, 58, 5, 9, '');
  if (v === balkanVariant) {
    // Left and right contours turn independently, so the inside bend closes
    // gradually while the longer outside edge wraps around it.
    const bend = [
      [-6, 6],
      [-6, 7],
      [-5, 7],
      [-5, 8],
      [-4, 9],
      [-3, 10],
      [-2, 11],
      [0, 12],
      [2, 13],
      [4, 14],
      [5, 14],
    ];
    for (const [i, [left, right]] of bend.entries()) {
      const y = i + 32,
        mid = Math.round((left + right) / 2);
      for (let x = left; x <= right; x++) {
        const inset = Math.min(x - left, right - x),
          diamond = abs(x - mid) + abs(y - (y < 37 ? 33 : 41));
        front.set(x, y, inset === 0 ? K : inset === 1 ? d : diamond === 2 ? Y : diamond === 0 ? trim : c);
      }
    }
  }
  return { tip, rear, front };
}
function lamia(parts: Parts, v: number, view: FigureView, exp?: Expression, coils?: ReturnType<typeof coilCharts>) {
  const { head: p, skirt: q, torso: b } = parts;
  const palette = v === balkanVariant ? 0 : v;
  const c = [emerald, 'b30e56', sapphire][palette],
    d = [jade, fuchsia, '44c9ef'][palette],
    trim = [scarlet, Y, 'f94b88'][palette];
  const side = view === 'side',
    back = view === 'back';
  if (coils) parts.skirt = coils.front;
  else for (const layer of Object.values(coilCharts(v))) for (const [key, color] of layer.cells) q.cells.set(key, color);
  if (v === balkanVariant) return;
  for (const s of sides) {
    // Needle-point mantle, slashed with air between each ray.
    for (let i = 0; i < 4; i++) {
      const u = side && s === 1 ? 12 : 20 + i;
      const a = 3 + i * 6;
      for (let j = 6; j <= u; j++) {
        const y = Math.round(24 + i * 2 + ((a - 24 - i * 2) * (j - 6)) / (u - 6));
        const h = Math.round((4 * (u - j)) / (u - 6));
        b.rect(s * j, y - h, 1, 2 * h + 1, K);
        if (h) b.rect(s * j, y - h + 1, 1, 2 * h - 1, i % 2 ? c : d);
        if (j % 4 === 0) b.set(s * j, y, Y);
      }
      b.diamond(s * u, a, 1, trim);
    }
    const arm = s === 1 ? parts.armRight : parts.armLeft;
    if (!side || s === 1) {
      arm.line(K, [s * 8, 24], [s * 14, 35], [s * 21, 29]);
      for (let j = 0; j <= 12; j++) {
        const x = s * (7 + Math.round(j * 0.6)),
          y = 23 + j;
        arm.rect(x - 2, y, 5, 1, K);
        arm.rect(x - 1, y, 3, 1, j % 5 === 0 ? Y : c);
      }
      for (let i = 0; i < 10; i++) {
        const x = s * (15 + i),
          y = 35 - i;
        arm.rect(x - 1, y - 1, 3, 3, K);
        arm.set(x, y, i < 6 ? d : L);
        if (i > 5) arm.set(x - s, y, L);
      }
      arm.line(Y, [19 * s, 29], [22 * s, 32]);
      for (let i = 0; i < 3; i++) arm.line(L, [(23 + i) * s, 27], [(24 + i) * s, 23 + i]);
    }
  }
  for (let y = 18; y <= 36; y++) {
    const w = 10 - Math.round(Math.abs(y - 23) * 0.43);
    b.rect(-w, y, w * 2 + 1, 1, K);
    for (let j = -w + 1; j < w; j++) {
      const a = y - Math.round(4 - Math.abs(j) / 2);
      b.set(j, y, a % 4 === 0 ? Y : a % 4 === 1 ? K : c);
    }
  }
  b.diamond(0, 27, 4, K);
  b.diamond(0, 27, 3, Y);
  b.diamond(0, 27, 2, trim);
  p.oval(0, 13, 8, 10, K);
  face(p, view, exp, true);
  for (const s of sides) {
    if (side && s === 1) continue;
    for (let y = 12; y < 29; y++) {
      const x = s * (7 + Math.round((y - 12) * 0.15));
      p.rect(x - 1, y, 3, 1, K);
      p.set(x, y, y % 4 === 0 ? Y : c);
    }
    p.line(Y, [s * 6, 14], [s * 6, 20]);
    p.diamond(6 * s, 21, 1, trim);
    if (v === 1) {
      p.line(c, [s * 7, 10], [s * 12, 6], [s * 12, 2], [s * 16, 1]);
      p.motif(10 * s, 0, ['.kkkkk', 'kddkykk', 'kdckkkk', 'kck....'], { k: K, d, c, y: Y }, s);
      p.line(trim, [s * 17, 2], [s * 18, 3], [s * 19, 3]);
    } else {
      for (let j = 0; j < 10; j++) {
        const x = s * (6 + j),
          y = 10 - Math.round((j / 3) ** 2);
        p.rect(x, y - 1, 1, 3, K);
        p.set(x, y, v === 2 ? C : Y);
      }
    }
    for (let i = 0; i <= 8; i++) {
      const y = 1 + (i % 4) * 2;
      p.rect(i * s, y, 1, 10 - y, K);
      p.set(i * s, y, Y);
      p.set(i * s, 8, Y);
      p.set(i * s, y + 1, trim);
    }
  }
  p.diamond(0, 5, 3, Y);
  p.diamond(0, 5, 2, back ? c : trim);
  p.set(0, 5, light);
}
function mask(p: Chart, v: number, c: string, d: string, view: FigureView) {
  for (const s of sides) {
    const w = [13, 17, 12][v];
    p.line(K, [s * 5, 13], [s * w, 7], [s * (w - 1), 1]);
    for (let i = 0; i < 8; i++) {
      const x = s * (w - i),
        y = 7 + Math.round(0.73 * i);
      p.rect(x - 1, y - 1, 3, 4, K);
      p.set(x, y, i % 2 ? c : Y);
    }
    p.line(Y, [s * (w - 1), 1], [s * (w - 1), 6]);
    if (v === 1) p.line(K, [s * (w - 1), 4], [s * (w + 2), 0]);
    for (let y = 5; y < 26; y++) {
      const u = 10 - Math.round(Math.abs(y - 12) * 0.36);
      for (let j = 0; j <= u; j++) p.set(s * j, y, j === u || y >= 21 ? K : (j + y) % 4 === 0 ? d : c);
    }
    if (view !== 'back') {
      p.diamond(s * 4, 14, 4, K);
      p.diamond(s * 4, 14, 2, Y);
      p.set(s * 4, 14, K);
      p.line(K, [s, 13], [s * 9, 9]);
      p.line(c, [s * 2, 16], [s * 7, 18]);
      p.line(C, [s * 4, 19], [s * 3, 22]);
      p.line(K, [s * 4, 23], [s * 2, 28]);
    }
    for (let i = 0; i < 5; i++) p.rect(s * (5 + i), 19 + i, 1, 8 - i, i % 2 ? K : d);
  }
  p.diamond(0, 6, 4, K);
  p.diamond(0, 6, 3, Y);
  p.diamond(0, 6, 2, d);
  p.rect(-1, 12, 3, 7, K);
  p.rect(0, 12, 1, 5, Y);
  if (view !== 'back') p.line(V, [-2, 20], [2, 20]);
}
function villager(parts: Parts, person: Character, v: number, view: FigureView, exp?: Expression) {
  const { head: p, skirt: q, torso: b } = parts;
  const { id, colors } = person;
  const side = view === 'side',
    back = view === 'back';
  const smith = id === 'stoyan',
    elder = id === 'baba-rada',
    kuker = id === 'kuker-marin',
    nymph = id === 'samodiva-raina',
    traveler = id === 'human-visitor';
  const c = colors[v],
    d = colors[(v + 1) % 3],
    trim = colors[(v + 2) % 3],
    dark = elder ? navy : K;
  const wide = smith || kuker,
    w = side ? 5 : wide ? 10 : 8;
  for (const s of sides) {
    const leg = s === 1 ? parts.legRight : parts.legLeft;
    const x = s * (side ? 1 : wide ? 5 : 4);
    leg.rect(x - 2, 34, 5, 32, K);
    leg.rect(x - 1, 39, 3, 20, wide ? navy : V);
    leg.rect(x - 2, 57, 5, 2, c);
    leg.rect(x - 2, 60, 5, 1, Y);
    leg.rect(x + (side ? -1 : s === 1 ? -1 : -4), 64, 6, 3, K);
    const arm = s === 1 ? parts.armRight : parts.armLeft;
    if (!side || s === 1) {
      const u = side ? 0 : w;
      for (let j = 0; j < 20; j++) {
        const a = s * (u + Math.round(back ? j * 0.2 : 3 * Math.sin(j * 0.15))),
          y = 21 + j;
        const tone = j < 4 ? d : j === 5 || j === 14 ? Y : j > 12 ? c : j % 4 === 0 ? trim : wide ? dark : C;
        arm.rect(a - 2, y, 5, 1, dark);
        arm.rect(a - 1, y, 3, 1, tone);
        if (j > 16) arm.rect(a - 1, y, 3, 1, F);
      }
      if (s === 1 && (smith || elder)) {
        const a = u + 3;
        arm.line(K, [a + 2, smith ? 25 : 19], [a, smith ? 45 : 65]);
        arm.line(Y, [a + 3, smith ? 25 : 21], [a + 1, smith ? 45 : 64]);
        arm.rect(a - 1, 37, 3, 2, F);
        if (smith) {
          arm.rect(a - 2, 24, 10, 5, K);
          arm.rect(a - 2, 24, 10, 1, '6885bc');
          arm.rect(a - 1, 25, 3, 3, navy);
        } else arm.line(K, [a + 2, 20], [a + 3, 17], [a + 5, 17], [a + 6, 18]);
      }
    }
  }
  // Bodice, belt, and counted folds. A different woven centre panel for each look.
  for (let j = 18; j <= 37; j++) {
    const u = Math.round(w * (j <= 21 ? 0.45 + 0.18 * (j - 18) : 1 - (j - 21) * 0.018));
    b.rect(-u, j, 2 * u + 1, 1, dark);
    for (let i = 1 - u; i < u; i++) {
      const a = j + Math.abs(i);
      b.set(i, j, j >= 33 ? (j === 35 ? Y : V) : a === 29 ? Y : a < 29 ? (back ? d : C) : i % 4 === 0 ? trim : c);
    }
  }
  b.diamond(0, 34, 2, K);
  b.diamond(0, 34, 1, Y);
  const hem = wide ? (kuker ? 49 : 46) : elder ? 63 : 60;
  for (let j = 37; j <= hem; j++) {
    const u = Math.round(w * 0.75 + (j - 37) * (wide ? 0.32 : side ? 0.15 : 0.31));
    for (let i = -u; i <= u; i++) {
      const edge = Math.abs(i),
        k = hem - j;
      const fold =
        edge === u || k === 0
          ? dark
          : k === 1 || k === 5
            ? Y
            : k < 5
              ? (k + edge) % 3 === 0
                ? trim
                : d
              : edge >= u - 2
                ? dark
                : edge % 4 === 0
                  ? d
                  : c;
      q.set(i, j, fold);
    }
  }
  if (!back) {
    q.rect(-4, 37, 9, hem - 40, dark);
    q.rect(-3, 37, 7, hem - 41, v === 1 ? C : d);
    for (let j = 40; j < hem - 5; j += 6) {
      q.diamond(0, j, 3, v === 1 ? trim : K);
      q.diamond(0, j, 2, v === 2 ? Y : c);
      q.set(0, j, C);
    }
  }
  if (kuker) {
    for (let i = -2; i <= 2; i++) {
      q.rect(i * 5 - 1, 40, 3, 7, Y);
      q.set(i * 5, 46, K);
      q.rect(i * 5 - 2, 46, 5, 1, Y);
      for (let j = 0; j < 4; j++) q.rect(i * 5 + j - 2, 48, 1, 6 - j, j % 2 ? K : C);
    }
    mask(p, v, c, d, view);
    return;
  }
  if (traveler) {
    for (let i = 0; i < 16; i++) b.rect(-8 + i, 21 + i, 2, 3, K);
    q.rect(3, 36, 8, 8, K);
    q.rect(4, 37, 6, 5, 'b44420');
    q.set(7, 39, Y);
  }
  p.oval(0, 12, 6, 8, K);
  if (!smith) {
    for (const s of sides) {
      if (side && s === 1) continue;
      const n = nymph ? 37 : elder ? 25 : 29;
      for (let j = 6; j < n; j++) {
        const a = s * (6 + Math.round((j - 5) * 0.11) + Math.round(Math.sin(j * 0.42)));
        p.rect(a - 1, j, 3, 1, K);
        p.set(a, j, j % 4 === 1 ? Y : nymph ? C : elder ? '9289a3' : c);
        if (nymph) p.set(a + s * 2, j + 1, trim);
      }
    }
  }
  face(p, view, exp, false, elder);
  if (smith) {
    if (!back)
      for (let j = 0; j < 9; j++) {
        const t = Math.round(5 - j * 0.5),
          x = side ? 4 : 0;
        p.rect(x - t, j + 15, 2 * t + 1, 1, K);
        p.set(x - t + 1, j + 15, '693735');
        if (j === 1) p.rect(x - 1, j + 15, 3, 1, H);
      }
    p.rect(-6, 3, 13, 7, K);
    p.rect(-6, 8, 13, 1, c);
    p.rect(-5, 6, 11, 1, navy);
    p.diamond(4, 6, 2, d);
    p.set(4, 6, Y);
  } else {
    const hood = traveler || elder;
    for (let j = 2; j <= 10; j++) {
      const u = Math.min(7, j + 1);
      p.rect(-u, j, u * 2 + 1, 1, K);
      p.rect(-u + 1, j, u * 2 - 1, 1, j === 9 ? Y : hood && j < 7 ? dark : c);
    }
    for (const s of sides) {
      if (side && s === 1) continue;
      p.line(c, [s * 7, 7], [s * 7, 16], [s * 4, 21]);
      p.diamond(s * 6, 16, 1, Y);
      if (nymph || v === 2) {
        p.line(K, [s * 3, 7], [s * 11, 1]);
        for (let j = 0; j < 5; j++) p.rect(s * (6 + j), 5 - j, 1, 3, j % 2 ? Y : trim);
      }
    }
    if (hood) {
      p.line(d, [-6, 18], [0, 23], [6, 18]);
      p.line(c, [-7, 19], [0, 24], [7, 19]);
      p.diamond(-5, 7, 2, trim);
      p.set(-5, 7, Y);
    } else
      for (let i = -1; i <= 1; i++) {
        p.diamond(i * 5, 4 + abs(i), 2, i === 0 ? trim : d);
        p.set(i * 5, 4 + abs(i), Y);
      }
    if (back) p.rect(-4, 10, 9, 11, c);
  }
}

export function costume(
  person: Character,
  variant: number,
  view: FigureView = 'front',
  exp?: Expression,
  coils?: ReturnType<typeof coilCharts>,
  locks?: SnakeLock[] | 'portrait',
): Costume {
  const parts = Object.fromEntries(bodyParts.map((k) => [k, new Chart()])) as Parts;
  if (isBalkan(person.id, variant)) {
    if (person.id === 'lamia') lamia(parts, balkanVariant, view, exp, coils);
    balkanCostume(parts, person.id, variant, view, exp, locks);
  } else if (person.id === 'lamia') lamia(parts, variant, view, exp, coils);
  else villager(parts, person, variant, view, exp);
  return Object.fromEntries(bodyParts.map((k) => [k, parts[k].sew(3)])) as Costume;
}

export function assembled(parts: Costume, onlyHead = false) {
  const result = new Work();
  for (const key of bodyParts) if (!onlyHead || key === 'head') result.stamp(parts[key], 0, onlyHead ? -42 : -100);
  return result;
}
