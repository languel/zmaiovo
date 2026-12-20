import { chart as p, K, R, B, G, Y, T, cols, rows, sides } from './floss.mjs';

export function bloom(x, y, c = R, r = 2) {
  for (const s of sides) {
    p.diamond(x + s * r, y, r - 1, c);
    p.diamond(x, y + s * r, r - 1, c);
  }
  p.set(x, y, Y);
}

// The four arms of the pinwheel and the small, turned-in leaves between.
export function pinwheel(x, y, r = 1) {
  for (let k = 0; k < 4; k++) {
    const put = (u, v, c) => {
      for (let i = 0; i < r; i++)
        for (let j = 0; j < r; j++) {
          const a = u * r + i,
            b = v * r + j;
          p.set(x + [a, b, -a, -b][k], y + [b, a, -b, -a][k], c);
        }
    };
    for (let j = 2; j <= 6; j++) {
      const w = j === 2 || j === 6 ? 1 : 2;
      for (let i = -w; i <= w; i++) put(i, -j, R);
      if (j < 5) for (let i = 3; i <= 5; i++) if (j + i !== 9) put(i, -j, [G, Y, K, B][k]);
    }
    for (let i = -1; i <= 1; i++) put(i, -1, K);
  }
  p.set(x, y, Y);
}

export function star(x, y, n, c = R) {
  for (const s of sides)
    for (const t of sides) {
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++) {
          if (i + j > n + Math.floor(n / 2) || i + j < Math.ceil(n * 0.38) || (i === j && i + j > n * 0.5)) continue;
          p.set(x + s * i, y + t * j, (i === 2 || j === 2) && i + j >= n * 0.65 && i + j < n ? K : c);
        }
      p.set(x + s, y + t, K);
    }
  p.set(x, y, Y);
}

export function fir(x, y, h = 19) {
  p.line(K, [x, y], [x, y - h + 1]);
  for (let i = 1; i < h - 2; i++) {
    const w = Math.floor(((i - 1) % Math.ceil(h * 0.32)) * 0.76 + i * 0.17);
    for (const s of sides)
      for (let j = 0; j <= w; j++) {
        if (i > 3 && i % 5 === 0 && j % 3 === 1) continue;
        p.set(x + s * j, y - h + i, j === w || j === 0 ? K : G);
      }
  }
  p.set(x, y - h, Y);
}
export function tree(x, y, r, n) {
  const c = n % 3 === 0 ? B : G;
  for (const s of sides) {
    p.line(K, [x + 3 * s, y], [x, y - 3], [x, y - r * 2 + 3]);
    for (let j = 0; j < 3; j++) {
      const a = y - 4 - Math.round(j * r * 0.46),
        w = Math.round(r * (0.8 - j * 0.135));
      p.line(K, [x, a], [x + w * s, a - w], [x + w * s, a - w - 2]);
      for (let i = 1; i < w - 1; i += 3) {
        const u = x + i * s;
        p.line(c, [u, a - i - 1], [u, a - i - 4]);
        p.line(c, [u + s, a - i], [u + 4 * s, a - i]);
        p.set(u + s, a - i - 3, c);
        p.set(u + 3 * s, a - i - 1, c);
      }
      bloom(x + w * s, a - w - 2, j === 1 ? Y : R);
    }
  }
  if (r > 13) pinwheel(x, y - r * 2 + 1);
  else bloom(x, y - r * 2 + 1, R);
}
export function bouquet(x, y, c = R) {
  for (const s of sides) {
    p.line(G, [x, y], [x, y - 12], [x, y - 18]);
    p.line(K, [x, y - 4], [x + s * 7, y - 11], [x + s * 7, y - 13]);
    for (const [i, j] of [
      [2, 7],
      [5, 10],
      [7, 6],
      [3, 16],
    ]) {
      p.line(G, [x + s * i, y - j], [x + s * i, y - j - 3]);
      p.line(G, [x + s * i, y - j], [x + s * (i + 3), y - j]);
      p.set(x + s * (i + 1), y - j - 1, G);
    }
    bloom(x + s * 7, y - 14, B);
    p.diamond(x + 5 * s, y - 3, 1, Y);
  }
  pinwheel(x, y - 20);
  p.diamond(x, y - 1, 2, c);
  p.set(x, y - 1, Y);
}
export function bird(x, y, s = 1, c = K) {
  p.motif(
    x,
    y,
    [
      '..kkk',
      'ykkykk',
      '..kkkk',
      '...kkk',
      '...kkkbb',
      '..ykkkbbbb',
      '..ykkkbbbbb',
      '...ykkybbbbbb',
      '....ykkkybbbbkk',
      '.....kkkkkkkkkkkg',
      '........k......ggg',
      '........k.......g',
      '......kkk',
    ],
    { k: c, b: B, y: Y, g: G },
    s,
  );
}

export function frame() {
  // Work the four borders as repeated charts so the corner joints also share holes.
  for (let a = 0; a < 4; a++) {
    const w = a % 2 ? rows : cols;
    const put = (x, y, c) => p.set([x, cols - y - 1, cols - x - 1, y][a], [y, x, rows - y - 1, rows - x - 1][a], c);
    for (let x = 3; x < w - 3; x++) {
      for (const j of [3, 4, 14]) if (x >= j && x < w - j) put(x, j, j === 4 ? R : K);
      if (x < 15 || x >= w - 15) continue;
      const i = (x - 16 + 12) % 12,
        j = 10 + Math.abs(i - 6) * 0.56;
      const c = [R, Y, R, G, B, R][Math.floor((x - 4) / 12) % 6];
      put(x, j, K);
      put(x, j + 1, B);
      if (i >= 4 && i <= 8) {
        put(x, 9, c);
        put(x, 8, c);
        if (i !== 4 && i !== 8) put(x, 7, c);
        if (i === 6) put(x, 6, c);
      }
      if (i === 2 || i === 10) put(x, 10, G);
    }
  }
  for (const x of [9, cols - 10]) for (const y of [9, rows - 10]) star(x, y, 5);
}

// A spreading Martenitsa oak. The boughs repeat in mirrored ranks, with red
// and white ties, paired birds in the lower forks and a sun in the crown.
export function greatOak(x, y) {
  const a = y - 11;
  for (let j = 0; j <= 37; j++) {
    const r = j < 5 ? 8 - j : Math.max(1, 4 - Math.floor(j / 9));
    for (let i = -r; i <= r; i++) p.set(x + i, y - j, Math.abs(i) === r ? K : (j + i) % 5 === 1 ? Y : K);
  }
  for (const s of sides) {
    const branch = (c, ...pts) => p.line(c, ...pts.map(([u, v]) => [x + u * s, a - v]));
    branch(K, [1, -5], [12, -11], [15, -11]);
    branch(K, [2, -8], [6, -12], [10, -12]);
    for (const [h, w] of [
      [0, 38],
      [8, 32],
      [16, 22],
      [23, 11],
    ]) {
      const d = Math.round(w * 0.4),
        top = h + d;
      branch(K, [1, h - 2], [d, top - 2], [w - 5, top - 2], [w, top + 3]);
      branch(K, [1, h - 1], [d, top - 1], [w - 5, top - 1], [w, top + 4]);
      branch(G, [d, top], [w - 6, top], [w - 1, top + 5]);
      for (let i = d; i <= w - 5; i += 6) {
        branch(G, [i, top], [i + 4, top + 4], [i + 4, top + 6]);
        branch(G, [i + 1, top + 2], [i + 1, top + 5], [i + 4, top + 5]);
        branch(G, [i + 2, top + 1], [i + 5, top + 4]);
        p.diamond(x + s * (i + 1), a - top + 5, 1, i % 4 ? R : Y);
        p.set(x + s * (i + 1), a - top + 3, K);
      }
      if (w > 30) {
        const u = x + s * (w - 9);
        p.rect(u, a - top + 2, 1, 10, R);
        p.rect(u + s, a - top + 2, 1, 9, T);
        p.diamond(u, a - top + 12, 2, R);
        p.set(u, a - top + 12, Y);
      }
      bloom(x + w * s, a - top - 5, R);
      for (let j = 0; j < 3; j++) {
        const u = x + s * (w + j * 2 - 3);
        p.diamond(u, a - top + 2 + j, 1, G);
      }
    }
    branch(K, [2, -1], [11, -5], [25, -5], [28, -3]);
    bird(x + s * 10, y - 18, s);
  }
  pinwheel(x, y - 39);
  for (let j = 0; j < 4; j++) p.line(j % 2 ? R : T, [x - 3, y - 7 - j], [x + 3, y - 10 - j]);
}
