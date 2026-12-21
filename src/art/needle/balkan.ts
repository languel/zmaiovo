import { Chart } from './chart.ts';
import type { Character, PartName } from './costumes';
import type { Expression, FigureView } from '../figures';

type Id = Character['id'];
type Parts = Record<PartName, Chart>;
export const balkanLooks: Record<Id, string> = {
  'baba-rada': 'Rhodope apron',
  stoyan: 'Black kalpak',
  'samodiva-raina': 'Spring wreath',
  lamia: 'Jade whisper',
  'kuker-marin': 'Winter bells',
  tsveta: 'Silver pafti',
  'human-visitor': 'Mountain cloak',
};
export const balkanVariant = 3;
const K = '1a1521',
  W = 'fff6d9',
  S = 'b0bbc0',
  A = '57667b',
  R = 'e11a25',
  V = '861529',
  Y = 'ffc121',
  O = 'bb6728',
  B = '0e42ab',
  N = '172454',
  G = '007252',
  J = '20bb80',
  T = '2cbdd1',
  F = 'efac76',
  H = 'aa5936',
  D = '54302a',
  P = 'f63768';
const keeperSkin = 'ebce97',
  keeperShadow = 'a0754d';
const sides = [-1, 1];
const { abs, round } = Math;
function flower(p: Chart, x: number, y: number, c = R) {
  p.diamond(x, y, 2, c);
  p.set(x, y, Y);
}
function wreath(p: Chart, side: boolean, main: string) {
  for (let i = -3; i <= 3; i++) {
    const x = i * (side ? 2 : 3),
      y = 4 + round(abs(i) * 1.4);
    p.line(G, [x, y], [x + Math.sign(i) * 2, y - 3]);
    flower(p, x, y, i % 2 ? main : R);
  }
}

// White shirts carry small bands of red and black at the openings.
function sleeve(p: Chart, s: number, x: number, shape: 'full' | 'rolled' | 'veil', color: string, pose: FigureView | 'raised') {
  for (let j = 0; j < 21; j++) {
    const y = 21 + j,
      flare = shape === 'veil' ? round(j * 0.48) : 0,
      bend = pose === 'back' ? round(j * 0.24) + flare : pose === 'front' ? round(Math.sin(j * 0.15) * 3) + flare : 0,
      u = s * (x + bend);
    const straight = pose === 'side' || pose === 'raised';
    const r =
      straight && j >= 17
        ? j === 20
          ? 1
          : 2
        : shape === 'veil'
          ? 2 + Math.floor(j / 4)
          : shape === 'rolled' && j >= 11
            ? 2
            : j < 3
              ? 2
              : j < 13
                ? 3
                : 2;
    const cuff = shape === 'rolled' ? 9 : shape === 'veil' && !straight ? 18 : 15;
    for (let i = -r; i <= r; i++) {
      const k = abs(i) === r;
      const c =
        j > cuff + 1
          ? k
            ? H
            : F
          : j === cuff || j === cuff - 2
            ? color
            : j === cuff - 1
              ? i % 2
                ? K
                : W
              : k
                ? A
                : i === -2
                  ? S
                  : W;
      p.set(u + i, y, c);
    }
    if (j < 6 && j % 2 === 0) p.set(u + s, y, color);
  }
}
// Raised arms use a straight cuff and empty hands so the wrist follows
// the forearm and handheld props stay out of the dance.
export function danceSleeve(id: Id, variant: number, s: number, x: number) {
  const p = new Chart();
  if (id === 'kuker-marin') {
    if (x !== 0 || s > 0) kukerSleeve(p, s, x, false);
    return p.sew(3);
  }
  const veil = id === 'samodiva-raina';
  const trim = veil ? G : id === 'human-visitor' ? [R, G, V, R, B][variant - balkanVariant] : R;
  sleeve(p, s, x, veil ? 'veil' : id === 'stoyan' ? 'rolled' : 'full', trim, 'raised');
  return p.sew(3);
}
function face(p: Chart, view: FigureView, exp?: Expression, elder = false, spirit = false) {
  if (view === 'back') return;
  const side = view === 'side';
  const colors = {
    k: K,
    f: spirit ? keeperSkin : elder ? 'dc9563' : F,
    h: spirit ? keeperShadow : H,
    l: 'ffdaa2',
    r: V,
    e: spirit ? Y : K,
    w: W,
  };
  p.motif(
    side ? -2 : -5,
    9,
    side
      ? ['hffffff', 'hffffflf', 'hfhkkkkk', 'hffhfewf', 'hffffhflf', 'hhfffhhfll', '.hffffhf', '.hhfffrr', '..hhffff', '...hhhf']
      : [
          'hfffffffffh',
          'hfffffffffh',
          'hkkkfffkkkh',
          'hwewhflwewh',
          'hfffhflfffh',
          'hfffhhffffh',
          '.hfffffffh.',
          '.hffrrrffh.',
          '..hfffffh..',
          '...hhffh...',
        ],
    colors,
  );
  if (!side) {
    if (elder)
      for (const s of sides) {
        p.set(4 * s, 14, H);
        p.set(3 * s, 15, H);
        p.set(2 * s, 16, H);
      }
    if (exp === 'grim' || exp === 'sly') p.set(-1, 12, K);
    if (exp === 'awed') p.set(0, 17, K);
    if (exp === 'glad') p.set(2, 16, V);
  }
}
function pafti(p: Chart, y: number, side: boolean) {
  for (const s of sides) {
    if (side && s < 0) continue;
    const u = side ? 4 : s * 4;
    p.oval(u, y, 3, 2, A);
    p.oval(u, y, 2, 2, S);
    p.diamond(u, y, 1, W);
    p.set(u, y, A);
    p.set(u + s * 3, y - 1, S);
    p.set(u + s * 4, y - 2, W);
  }
  if (!side) p.rect(0, y - 1, 1, 3, W);
}
function boots(parts: Parts, side: boolean, baggy: boolean, trim: string) {
  for (const s of sides) {
    const p = s < 0 ? parts.legLeft : parts.legRight;
    const x = s * (side ? 1 : baggy ? 6 : 4);
    for (let y = 36; y <= 65; y++) {
      const w = baggy && y <= 54 ? Math.min(6, 3 + Math.floor((54 - y) / 3)) : 2;
      const c = y >= 63 ? D : y >= 55 ? trim : baggy ? K : N;
      p.rect(x - w, y, 2 * w + 1, 1, c);
      if (y < 54 && baggy) {
        p.rect(x + s * (w - 2), y, 1, 1, N);
        p.set(x + s * (w - 1), y, O);
      }
      if (y >= 56 && y < 63) {
        const t = (y - 56) % 4;
        for (const d of sides) p.set(x + d * abs(t - 2), y, W);
      }
    }
    const dir = side ? 1 : s;
    p.rect(x + (dir === 1 ? -2 : -5), 65, 8, 2, K);
    p.set(x + 5 * dir, 64, D);
  }
}

function womanFace(p: Chart, view: FigureView, exp?: Expression, elder = false) {
  if (view !== 'side') return face(p, view, exp, elder);
  // Leave the bridge, lips and chin against open linen.
  p.motif(-3, 9, [
    '..hffffff',
    '.hffffffl',
    '.hfffdddf',
    'hfhffweff',
    'hfhfffffl',
    '.hfffbbffl',
    '.yhffffff',
    '.y.hfffvr',
    '.w..hfffl',
    '....hhhf',
  ], { f: elder ? 'dc9563' : F, h: H, l: 'ffdaa2', b: elder ? H : 'ef8860',
    d: D, w: W, e: K, r: R, v: V, y: Y });
}

function women(parts: Parts, id: Id, view: FigureView, exp?: Expression) {
  const { head: p, torso: b, skirt: q } = parts;
  const side = view === 'side',
    back = view === 'back',
    elder = id === 'baba-rada',
    spring = id === 'samodiva-raina';
  const dress = elder ? K : spring ? W : N,
    trim = elder ? V : spring ? T : R;
  boots(parts, side, false, trim);
  // Flared dark overdress, striped wool apron or a light, windblown shift.
  for (let y = 35; y <= 62; y++) {
    const w = (side ? 5 : 7) + Math.floor((y - 35) * (spring ? 0.36 : 0.3));
    for (let i = -w; i <= w; i++) {
      const a = abs(i),
        r = w - a;
      let c = r === 0 ? K : r === 1 || y === 60 ? trim : y === 61 ? W : y === 62 ? K : dress;
      if (spring) {
        if (r === 0) c = A;
        else if (i % 5 === 0 && y < 57) c = 'c6e3d6';
        if (y >= 56 && y <= 59) c = (a + y) % 4 === 0 ? G : y === 58 ? R : W;
      } else if (!back && a <= w - 4 && y < 59) {
        if (elder) {
          c = a % 4 === 0 || y % 5 === 0 ? V : R;
          if (y % 8 === 3 || a === w - 5) c = Y;
          if (y >= 55) c = [K, R, G, Y][y - 55];
        } else {
          c = a === w - 4 ? Y : a === w - 5 ? K : a === w - 6 ? G : R;
          if (y > 54) c = [W, V, Y, K][y - 55];
        }
      }
      q.set(i, y, c);
    }
  }
  if (!spring && !back) {
    if (elder) for (const j of [40, 48, 56]) for (let i = -1; i <= 1; i++) q.diamond(i * 4, j, 1, W);
    else {
      // A drawn-thread eight-pointed star between the two narrow green borders.
      for (const s of sides)
        for (const t of sides) {
          for (let i = 1; i <= 4; i++) for (let j = 1; j <= 4; j++) if (i + j < 6 && i !== j) q.set(i * s, 47 + j * t, W);
          q.set(s, 47 + t, Y);
        }
      q.diamond(0, 47, 1, K);
    }
  }
  for (let y = 17; y <= 36; y++) {
    const w = side ? 5 : y < 21 ? y - 12 : y < 26 ? 9 : 7;
    for (let i = -w; i <= w; i++) {
      const a = abs(i);
      const white = !back && a < Math.max(2, 29 - y);
      const c = y >= 32 ? (y === 32 || y === 36 ? V : R) : white ? (i === 0 ? R : W) : a === w ? K : a === w - 1 ? trim : dress;
      b.set(i, y, c);
    }
  }
  if (!back && !spring && !elder) pafti(b, 34, side);
  if (!back && !elder) {
    for (const s of sides) {
      for (let i = 0; i < 6; i++) {
        const u = s * (i + 1),
          v = 28 - i;
        b.set(u, v, Y);
        if (i % 2 === 0) b.set(u, v + 1, W);
      }
    }
  }
  p.oval(side ? -2 : 0, 12, side ? 5 : 6, 8, elder ? S : K);
  for (const s of sides) {
    const arm = s === 1 ? parts.armRight : parts.armLeft;
    if (!side || s === 1) sleeve(arm, s, side ? 0 : 9, spring ? 'veil' : 'full', spring ? G : R, view);
    if (side && s === 1) continue;
    if (elder) {
      // A head kerchief tied under the chin and trailing over the shoulder.
      for (let y = 7; y <= 25; y++) {
        const u = s * (y < 18 ? 7 : Math.max(1, 24 - y)),
          r = y < 19 ? 1 : 2;
        p.rect(u - r, y, 2 * r + 1, 1, W);
        p.set(u + s * r, y, S);
      }
      p.line(V, [s * 6, 16], [s * 6, 19], [0, 23]);
      if (s === -1) for (let y = 22; y < 33; y++) p.rect(-y + 21, y, 4, 1, y === 30 ? R : W);
    } else {
      for (let y = 8; y < (spring ? 43 : 31); y++) {
        const u = s * (7 + round(Math.sin(y * 0.37))) + (spring ? round((y - 8) * 0.15) : 0);
        p.rect(u - 1, y, 3, 1, spring ? O : K);
        p.set(u + (y % 2), y, spring ? Y : y % 4 === 0 ? R : D);
      }
      p.rect(s * 6, 14, 1, 5, Y);
      p.diamond(s * 6, 19, 1, W);
    }
  }
  womanFace(p, view, exp, elder);
  if (elder) {
    p.oval(side ? -1 : 0, back ? 7 : 5, 8, back ? 4 : 3, W);
    p.rect(-6, back ? 9 : 8, side ? 11 : 13, 1, S);
    if (back) p.oval(0, 14, 7, 9, W);
    if (!side)
      for (let i = 0; i < 5; i++) {
        const h = parts.armLeft;
        h.line(G, [-9, 40], [-11 - i * 2, 32 + (i % 3)]);
        flower(h, -11 - i * 2, 31 + (i % 3), i % 2 ? Y : '8e52ae');
      }
  } else if (spring) wreath(p, side, B);
  else {
    p.rect(-6, 7, 13, 2, R);
    p.rect(-5, 6, 11, 1, Y);
    if (!back) for (let i = -4; i <= 4; i += 2) p.set(i, 9, Y);
    p.line(G, [-5, 8], [-10, 3], [-13, 3]);
    flower(p, -8, 6, P);
    flower(p, -5, 4, R);
    if (!side) {
      const arm = parts.armRight;
      arm.line(D, [11, 44], [15, 28]);
      arm.oval(14, 32, 2, 4, W);
      arm.rect(12, 32, 5, 1, R);
      arm.rect(11, 38, 3, 2, F);
    }
  }
}

function men(parts: Parts, id: Id, view: FigureView, exp?: Expression) {
  const { head: p, torso: b, skirt: q } = parts;
  const smith = id === 'stoyan',
    side = view === 'side',
    back = view === 'back';
  boots(parts, side, true, smith ? V : G);
  for (let j = 18; j <= 36; j++) {
    const w = side ? 6 : j <= 21 ? j - 10 : j >= 28 ? 9 : 11;
    b.rect(-w, j, w * 2 + 1, 1, K);
    for (let i = 1 - w; i < w; i++) {
      const a = abs(i);
      b.set(
        i,
        j,
        j >= 31 ? (j === 33 ? V : R) : !back && a < Math.max(3, 28 - j) ? W : a === w - 1 || a === 3 ? Y : smith ? B : G,
      );
    }
  }
  if (!back) for (const s of sides) for (let i = 0; i < 3; i++) b.set(5 * s, 24 + 2 * i, Y);
  for (const s of sides) {
    if (side && s < 0) continue;
    const arm = s > 0 ? parts.armRight : parts.armLeft;
    sleeve(arm, s, side ? 0 : 10, smith ? 'rolled' : 'full', R, view);
    if (!smith) {
      // Open wool cloak with split trailing panels.
      for (let y = 19; y < 55; y++) {
        const w = (side ? 6 : 11) + Math.floor((y - 19) * 0.21);
        const gap = back ? 0 : side ? 3 : Math.min(w - 2, 4 + Math.floor((y - 19) * 0.22));
        for (let j = gap; j <= w; j++) {
          const c =
            j === w || j === gap ? K : j === gap + 1 || y === 51 ? Y : j === gap + 2 || y === 52 ? V : j % 4 === 0 ? '253d5a' : N;
          (y < 37 ? b : q).set(j * s, y, c);
        }
      }
    }
  }
  if (smith) {
    if (!back) {
      q.rect(-6, 37, 13, 10, D);
      q.rect(-5, 37, 11, 8, '964623');
      q.rect(-7, 37, 2, 11, R);
      q.set(-6, 48, Y);
    }
  } else {
    for (let j = 0; j < 20; j++) b.rect(j - 9, j + 19, 2, 1, D);
    q.rect(2, 37, 10, 9, D);
    q.rect(3, 38, 8, 6, O);
    q.rect(2, 40, 10, 1, D);
    q.set(7, 40, Y);
  }
  p.oval(smith && side ? -1 : 0, 12, 6, 8, D);
  face(p, view, exp);
  if (smith && side) {
    // One visible moustache, joined to the sideburn along the jaw.
    p.set(7, 14, '');
    p.motif(-2, 12, [
      'k..fwkff',
      'kd.fffffl',
      'kkdffffhl',
      'kdkkfkkk',
      'dkkkdkkr',
      '.kdkkkkk',
      '..kkdkkk',
      '...kkkd',
      '....kk',
    ], { k: K, d: D, f: F, h: H, l: 'ffdaa2', w: W, r: V });
  } else if (!back) {
    const x = side ? 4 : 0;
    if (smith) for (let j = 0; j <= 5; j++) p.rect(x - 5 + j, 17 + j, 11 - j * 2, 1, K);
    for (const s of sides) p.line(K, [x, 15], [x + 3 * s, 15], [x + 5 * s, 17]);
    p.rect(x - 1, 16, 3, 1, V);
  }
  if (smith) {
    p.rect(-7, 4, 15, 6, K);
    p.rect(-6, 2, 13, 3, K);
    p.rect(-5, 1, 11, 1, K);
    for (let i = -6; i <= 6; i += 2) p.line(N, [i, 4], [i - 1, 7]);
    p.line(G, [-6, 7], [-10, 1]);
    flower(p, -7, 5, R);
  } else {
    p.oval(0, 6, 7, 4, D);
    p.rect(-7, 6, 15, 3, N);
    p.rect(-7, 8, 15, 1, R);
    p.line(G, [-6, 6], [-11, 2]);
    p.diamond(-10, 3, 1, Y);
  }
}
function kukerSleeve(arm: Chart, s: number, offset: number, relaxed: boolean) {
  // Long locks follow the sleeve and finish at staggered lengths over the cuff.
  const fur = [D, '96623e', K, O, D, 'ddaf79', K];
  for (let i = 0; i <= 20; i++) {
    const x = s * (offset + (relaxed ? round(4 * Math.sin(i * 0.145)) : 0));
    const half = 3 + Math.floor(i / 5);
    if (i >= 17) arm.rect(x - 2, 23 + i, 5, 1, i === 20 ? K : R);
    for (let j = -half; j <= half; j++) {
      const end = 16 + ((j + 6) * 5) % 4;
      if (i > end) continue;
      const lock = (j + 7 + round(Math.sin(i * 0.55))) % fur.length;
      arm.set(x + s * j, 23 + i, abs(j) === half || i === end ? K : fur[lock]);
    }
  }
}

function kuker(parts: Parts, view: FigureView) {
  const { head: p, torso: b, skirt: q } = parts;
  const side = view === 'side';
  for (const s of sides) {
    const boot = s < 0 ? parts.legLeft : parts.legRight;
    const x = s * (side ? 2 : 7),
      toe = side ? 1 : s;
    boot.rect(x - 4, 38, 9, 27, D);
    boot.rect(x - 5 + toe, 65, 11, 2, K);
    for (let i = -4; i <= 6; i++) {
      const start = i > 4 ? 63 : 56 + ((abs(i) * 3) % 4);
      boot.rect(x + i * toe, start, 1, 66 - start, i % 3 === 0 ? S : W);
      boot.set(x + i * toe, 65 - (abs(i) % 2), S);
    }
  }
  for (const s of sides) {
    // Widen the fur gradually from the shoulders to the shaggy hem.
    for (let j = 0; j <= 18; j++) {
      const x = j * s;
      const end = 59 + ((j * 5) % 4);
      for (let y = 20 + round(j * 0.35); y < end; y++) {
        if (j > 13 + round((y - 25) / 7)) continue;
        const a = (j + round(Math.sin(y * 0.52)) + 8) % 7;
        (y < 37 ? b : q).set(x, y, [D, K, O, D, '96623e', K, 'ddaf79'][a]);
      }
    }
    if (!side || s > 0) {
      const arm = s > 0 ? parts.armRight : parts.armLeft;
      kukerSleeve(arm, s, side ? 0 : 13, view === 'front');
    }
    // Paired curved ram horns above a carved, elongated wooden mask.
    const w = side ? 12 : 17;
    for (let i = 0; i < 4; i++) {
      p.line(i === 1 ? W : i === 2 ? O : K, [s * 6, 14 + i], [s * (w - 3), 8 + i], [s * w, 4 + i], [s * (w - 1), 1]);
    }
  }
  q.rect(-14, 37, 29, 3, R);
  q.rect(-14, 40, 29, 1, K);
  for (let i = -2; i <= 2; i++) {
    const x = i * 6,
      y = 39 + (abs(i) % 2);
    q.rect(x - 1, y - 1, 3, 4, K);
    q.rect(x - 2, y + 2, 5, 7, O);
    q.rect(x - 1, y + 2, 2, 6, Y);
    q.rect(x - 2, y + 7, 5, 1, Y);
    q.rect(x - 2, y + 8, 5, 1, K);
    q.set(x, y + 9, O);
  }
  p.oval(0, 16, 10, 12, K);
  for (let i = -8; i <= 8; i++) p.rect(i, 15, 1, 14 + (((i + 8) * 7) % 5), i % 2 ? S : W);
  if (view === 'back') {
    p.diamond(0, 14, 6, V);
    p.diamond(0, 14, 4, Y);
    p.diamond(0, 14, 2, K);
    return;
  }
  p.motif(
    side ? -5 : -8,
    8,
    [
      '...kkkkkkkkkkk...',
      '..krrryyyyyrrrk..',
      '.krkyyyrrryyykrk.',
      'kkkyrrrkykrrrykkk',
      'krrrrrkyyykrrrrrk',
      'kkkkrrrkykrrrkkkk',
      'kwwkkkrryrrkkkwwk',
      'kkwwwkkryrkkwwwkk',
      'krkkkkryyyrkkkkrk',
      'krrryrryyyrryrrrk',
      '.kyrrryyyyyrrryk.',
      '.krrkkkkkkkkkrrk.',
      '..kkwwkwkwkwwkk..',
      '..kkrkkkkkkkrkk..',
      '...kkrrrrrrrkk...',
    ],
    { k: K, r: R, y: Y, w: W },
  );
  p.diamond(0, 5, 5, R);
  p.diamond(0, 5, 3, W);
  p.diamond(0, 5, 2, K);
  p.set(0, 5, Y);
}
function keeperFace(p: Chart, view: FigureView, exp?: Expression) {
  face(p, view, exp, false, true);
  if (view === 'front')
    for (const s of sides) {
      p.line(K, [s * 5, 10], [s, 12]);
      p.set(s * 3, 12, Y);
    }
}

// Continue the coil's eight-stitch diamond repeat through the waist.
function scales(x: number, y: number, w: number, base: string, rim: string) {
  const inset = w - abs(x);
  if (inset === 0) return K;
  if (inset === 1) return rim;
  const d = abs(((y + 3) % 8) - 4) + abs(x);
  return d === 2 ? 'ffbf16' : d === 0 ? 'ed142d' : base;
}

function blackWings(b: Chart, view: FigureView) {
  for (const s of sides) {
    // A charcoal thread catches the light along the black wing ribs.
    if (view === 'side' && s > 0) continue;
    const span = 32;
    for (let i = 7; i <= span; i++) {
      const a = (i - 7) / (span - 7);
      const top = round(21 - 18 * Math.sin(a * 2.25)),
        bottom = round(29 - 15 * a - 4 * Math.sin(a * 3 * Math.PI) ** 2);
      for (let j = top; j <= bottom; j++) {
        const v = (j - top) / (bottom - top);
        const vein = Math.abs(Math.sin((a * (2.6 + v * 0.85) + v * 0.14) * Math.PI)) < 0.19;
        b.set(
          i * s,
          j,
          j === top || j === bottom ? '090910' : j === top + 1 ? '494451' : vein ? '393442' : v < 0.6 ? '181721' : '0e0d14',
        );
      }
    }
    b.line(K, [s * 22, 4], [s * 22, 0], [s * 25, 3]);
  }
}
function keeperCrown(p: Chart, view: FigureView) {
  for (const s of sides) {
    if (view === 'side' && s === 1) continue;
    for (let j = 0; j < 19; j++) {
      const u = s * (7 + round(Math.sin(j * 0.6) * 1.4) + round(j * 0.35));
      p.rect(u - 1, j + 10, 3, 1, K);
      p.set(u, j + 10, j % 3 ? G : Y);
    }
    p.line(K, [s * 5, 6], [s * 10, 4], [s * 12, -1]);
    p.line(Y, [s * 5, 7], [s * 11, 4], [s * 12, 0]);
  }
  wreath(p, view === 'side', V);
}
export const lamiaLooks = [
  [balkanLooks.lamia, 'Wingless'],
  ['Kingfisher', 'Feather wings'],
  ['Wild rose', 'Wingless'],
  ['Keeper of the well', 'Black wings'],
] as const;
export const visitorLooks = [
  ['Male traveler', balkanLooks['human-visitor']],
  ['Female traveler', 'Saffron hood'],
  ['Rose picker', 'Wicker basket'],
  ['Shepherd', 'Sheepskin vest'],
  ['Potter', 'Glazed pitcher'],
] as const;
export function isBalkan(id: string, v: number) {
  const count = id === 'lamia' ? lamiaLooks.length : id === 'human-visitor' ? visitorLooks.length : 1;
  return Number.isInteger(v) && v >= balkanVariant && v < balkanVariant + count;
}

export type SnakeLock = { chart: Chart; side: number; rootY: number; headX: number };
function enchantress(parts: Parts, look: number, view: FigureView, exp?: Expression, locks?: SnakeLock[] | 'portrait') {
  const { head: p, torso: b } = parts;
  const side = view === 'side',
    back = view === 'back',
    wing = look === 1,
    rose = look === 2;
  const keeper = look === 3,
    jade = !wing && !rose;
  const skin = keeperSkin,
    shadow = keeperShadow;
  if (keeper) blackWings(b, view);
  const [shade, silk, light] = wing ? [N, B, T] : rose ? [V, R, 'ff8153'] : [K, G, J];
  for (const s of sides) {
    if (wing && !(side && s > 0)) {
      // Short overlapping flight feathers.
      for (let j = 4; j >= 0; j--) {
        const x = 22 - j,
          y = 16 + j * 4;
        for (let i = 0; i < 4; i++) {
          b.line([N, B, T, N][i], [s * 6, 27 + j + i], [s * (x - 5), y + 4 + i], [s * x, y + round(i / 3)]);
        }
        b.set(s * (x - 3), y + 4, Y);
      }
    }
  }
  b.rect(-3, 15, 7, 9, shadow);
  b.rect(-2, 16, 5, 9, skin);
  // The last row overlaps the matching first course of the moving tail.
  const widths = side ? [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6] : [6, 7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6];
  for (const [row, w] of widths.entries()) {
    const y = 20 + row;
    for (let x = -w; x <= w; x++) {
      const edge = 28 - y - abs(x);
      const pattern = scales(x, y, w, jade || y >= 31 ? '009754' : silk, jade || y >= 31 ? '18d88b' : light);
      b.set(x, y, back || edge < 0 ? pattern : edge === 0 ? Y : skin);
    }
  }
  if (!back) {
    b.line(Y, [-4, 20], [0, 23], [4, 20]);
    b.diamond(0, 24, 1, R);
  }
  for (const s of sides) {
    if (side && s < 0) continue;
    const arm = s < 0 ? parts.armLeft : parts.armRight;
    const lifted = wing ? s < 0 : rose ? s > 0 : true;
    const origin = side ? 1 : 7;
    // Lay the entire shadow first so neighbouring stitches never stripe the skin.
    const path = (i: number): [number, number] => [
      s * (origin + round(i * (lifted ? 0.68 : 0.45))),
      21 + round(10 * Math.sin(i * 0.12) + (lifted ? -0.025 : 0.023) * i * i),
    ];
    for (const under of [true, false])
      for (let i = 0; i <= 19; i++) {
        const [x, y] = path(i);
        const radius = i < 3 ? 3 : 2;
        arm.diamond(x, y, radius - (under ? 0 : 1), under ? shadow : skin);
      }
    const [x, y] = path(19);
    arm.line(shadow, [x, y + 1], [x + s * 3, y + (lifted ? 0 : 2)]);
    arm.line(skin, [x, y], [x + s * 3, y + (lifted ? -1 : 1)]);
    arm.set(x + s * 2, y, skin);
    arm.set(x + s, y - 1, skin);
    const [u, v] = path(15);
    arm.line(Y, [u - s, v - 1], [u + s, v + 1]);
    if (rose && lifted) {
      arm.line(G, [x + s * 2, y - 1], [x + s * 3, y - 4]);
      flower(arm, x + 3 * s, y - 4, P);
    }
  }
  p.oval(0, 11, 8, 10, shade);
  if (!back) p.rect(-3, 17, 7, 5, skin);
  if (keeper) {
    keeperCrown(p, view);
    keeperFace(p, view, exp);
    return;
  }
  for (const s of sides) {
    if (side && s > 0) continue;
    // Loose locks continue below the jaw. Each serpent has a separate spine.
    for (let j = 0; j < 3; j++) {
      for (let y = 5 + j * 2; y <= (rose ? 30 : wing ? 17 : 23) - j * 2; y++) {
        const x = s * (6 + j * 2 + round(1.6 * Math.sin(y * 0.48 + j)));
        p.rect(x - 1, y, 3, 1, shade);
        p.set(x, y, (y + j) % 6 === 0 ? light : silk);
      }
    }
    const curl = (path: [number, number][]) => {
      // Keep the inner stitches sewn to the scalp. Only the free lengths
      // need separate sprites in the animated rig.
      const lock = Array.isArray(locks) ? new Chart() : p;
      const axis = new Chart();
      axis.line(silk, ...path);
      for (const r of [2, 1, 0]) {
        let n = 0;
        for (const cell of axis.cells.keys()) {
          const y = Math.floor(cell / 2048),
            x = cell - 2048 * y - 1024;
          (x < 8 ? p : lock).diamond(s * x, y, r, r === 2 ? shade : r === 1 ? silk : n++ % 5 === 0 ? Y : light);
        }
      }
      const [x, y] = path[path.length - 1];
      lock.motif(s * x, y - 2, ['.kkkk.', 'klllyk', 'ksskkk', '.kkkrr', '......r'], { k: K, l: light, y: Y, s: silk, r: R }, s);
      if (Array.isArray(locks)) locks.push({ chart: lock, side: s, rootY: path[0][1], headX: x });
    };
    if (locks === 'portrait' && jade) {
      // Turn both pairs around the cheeks to fit the round portrait.
      curl([[5, 8], [10, 10], [12, 7], [10, 5], [5, 5], [2, 3], [4, 2]]);
      curl([[7, 13], [12, 14], [13, 18], [11, 21], [7, 21], [4, 23], [5, 26]]);
    } else if (wing) {
      curl([
        [3, 8],
        [9, 6],
        [8, 2],
        [5, 2],
        [5, 5],
        [10, 9],
        [13, 8],
        [14, 4],
      ]);
    } else if (rose) {
      curl([
        [6, 7],
        [12, 9],
        [15, 14],
        [13, 18],
        [10, 16],
        [12, 13],
        [16, 13],
      ]);
      flower(p, s * 7, 6, P);
    } else {
      curl([
        [3, 8],
        [9, 6],
        [11, 2],
        [8, 1],
        [6, 3],
        [9, 6],
        [14, 5],
        [16, 2],
      ]);
      curl([
        [6, 14],
        [10, 18],
        [15, 18],
        [17, 15],
        [16, 12],
        [19, 11],
      ]);
    }
    if (!back) {
      p.line(Y, [0, 8], [s * 4, 6], [s * 7, 6]);
      p.rect(6 * s, 14, 1, 4, Y);
      p.diamond(6 * s, 18, 1, Y);
      p.set(6 * s, 18, W);
    }
  }
  if (back) return;
  keeperFace(p, view, exp);
  p.diamond(side ? 3 : 0, 8, 1, Y);
  p.set(side ? 3 : 0, 8, R);
}

function visitor(parts: Parts, look: number, view: FigureView, exp?: Expression) {
  const { head: p, skirt: q, torso: b, armRight: h } = parts;
  const side = view === 'side',
    back = view === 'back';
  if (!look) return men(parts, 'human-visitor', view, exp);
  if (look === 3) {
    men(parts, 'human-visitor', view, exp);
    p.cells.clear();
    p.oval(0, 12, 6, 8, A);
    face(p, view, exp, true);
    if (!back) p.rect(side ? 0 : -4, 15, 9, 1, S);
    p.oval(0, 6, 8, 4, K);
    p.rect(-8, 6, 17, 3, K);
    for (let i = -7; i <= 7; i++) p.rect(i, 2 + abs(i % 3), 1, 4, i % 2 ? D : K);
    if (!back)
      for (let i = -5; i <= 5; i++) {
        p.rect((side ? 3 : 0) + i, 17, 1, 9 - abs(i) + abs(i % 2), i % 2 ? A : S);
      }
    for (const s of sides)
      for (let y = 19; y <= 54; y++) {
        const width = (side ? 6 : 10) + Math.floor((y - 19) / 7);
        const gap = back ? 0 : side ? 2 : 5;
        for (let j = gap; j <= width; j++) {
          const edge = j === gap || j === width || y === 54;
          (y < 37 ? b : q).set(j * s, y, edge ? D : j === gap + 1 || y === 51 ? R : (j + y) % 5 === 0 ? 'dba76d' : W);
        }
      }
    if (!back) {
      b.rect(-4, 22, 9, 9, V);
      b.rect(-4, 31, 9, 6, G);
      for (let j = 0; j < 4; j++) b.rect(-3, 23 + j * 2, 7, 1, Y);
    }
    return;
  }
  const hood = look === 1,
    picker = look === 2;
  women(parts, 'tsveta', view, exp);
  const main = hood ? G : picker ? V : B,
    trim = hood ? Y : picker ? P : T;
  for (const chart of [q, b]) {
    for (const [key, c] of chart.cells) {
      if (c === N) chart.cells.set(key, main);
      if (c === R) chart.cells.set(key, hood ? N : picker ? P : O);
    }
  }
  for (let y = 38; y <= 57; y++) {
    const w = 4 + Math.floor((y - 38) / 4);
    for (let x = -w; x <= w; x++) {
      if (back) continue;
      const lattice = (abs(x) + abs(y - 47)) % 6;
      q.set(x, y, abs(x) === w ? W : lattice === 0 ? trim : lattice === 1 ? K : hood ? N : picker ? R : V);
    }
  }
  h.cells.clear();
  sleeve(h, 1, side ? 0 : 9, 'full', main, view);
  p.cells.clear();
  p.oval(side ? -2 : 0, 12, side ? 5 : 7, 9, hood ? O : K);
  for (const s of sides) {
    if (side && s > 0) continue;
    for (let y = 6; y <= 29; y++) {
      const u = s * (7 + round(Math.sin(y * 0.4)));
      p.rect(u - 1, y, 3, 1, hood ? Y : picker ? D : B);
      p.set(u, y, hood ? O : picker ? (y % 3 ? K : P) : T);
    }
  }
  womanFace(p, view, exp);
  if (hood) {
    p.oval(0, 6, 7, 4, Y);
    p.line(O, [-7, 10], [0, 7], [7, 10]);
    for (let i = 0; i < 20; i++) b.rect(8 - i, 19 + i, 2, 1, D);
    q.rect(-12, 37, 10, 10, D);
    q.rect(-11, 38, 8, 7, O);
    q.rect(-11, 40, 8, 2, V);
    q.diamond(-7, 41, 1, Y);
    for (const s of sides) p.line(Y, [7 * s, 17], [6 * s, 20], [0, 24]);
  } else if (picker) {
    wreath(p, side, P);
    const x = side ? 4 : 14;
    h.line(D, [x - 7, 46], [x - 4, 39], [x + 3, 39], [x + 7, 46]);
    h.rect(x - 3, 38, 3, 2, F);
    for (let j = -2; j <= 2; j++) flower(h, x + j * 3, 45 - abs(j % 2) * 2, j % 2 ? P : R);
    for (let j = 0; j < 7; j++) {
      const w = 8 - Math.floor(j / 2);
      for (let i = -w; i <= w; i++) h.set(x + i, 46 + j, abs(i) === w || j === 6 ? D : (i + j) % 3 ? O : Y);
    }
  } else {
    p.oval(-3, 6, 8, 4, B);
    p.rect(-8, 8, 15, 2, T);
    p.line(B, [-8, 7], [-12, 19], [-9, 25]);
    for (let i = -7; i <= 5; i += 3) p.set(i, 9, Y);
    const x = side ? 5 : 15;
    h.oval(x + 5, 39, 4, 4, N);
    h.oval(x + 5, 39, 2, 2, '');
    h.oval(x, 42, 6, 7, D);
    h.oval(x, 42, 5, 6, O);
    h.rect(x - 2, 34, 5, 6, O);
    h.rect(x - 3, 33, 7, 2, G);
    h.rect(x - 5, 41, 11, 4, G);
    for (let i = -4; i <= 4; i++) h.set(x + i, 42 + abs(i % 2), W);
    h.rect(x - 5, 38, 4, 2, F);
  }
}

export function balkanCostume(parts: Parts, id: Id, variant: number, view: FigureView, exp?: Expression, locks?: SnakeLock[] | 'portrait') {
  const look = variant - balkanVariant;
  if (id === 'lamia') enchantress(parts, look, view, exp, locks);
  else if (id === 'kuker-marin') kuker(parts, view);
  else if (id === 'human-visitor') visitor(parts, look, view, exp);
  else if (id === 'stoyan') men(parts, id, view, exp);
  else women(parts, id, view, exp);
}
