// pnpm assets:village writes both sizes from the same counted chart.
import { brook, crossings, homes, trees, lanes, curve, square, oak } from '../../src/world/packs/villagePlan.ts';
import { chart as p, pitch, cols, rows, sides, pathThread, K, R, G, Y, B, T, save } from './floss.mjs';
import { bloom, pinwheel, greatOak, tree, fir, bouquet, frame } from './motifs.mjs';
import { house, shrine } from './buildings.mjs';
const { round, abs, hypot } = Math;
const at = (n) => round(n / pitch);
const pick = (x, y) => Math.abs(Math.sin(134 * x + 71 * y) * 317) % 1;

function ridge() {
  for (const [x, y, w] of [
    [39, 23, 20],
    [64, 18, 29],
    [93, 24, 21],
    [239, 25, 14],
    [319, 20, 25],
  ]) {
    for (let j = 0; j < w; j++)
      for (const s of sides) {
        const u = x + s * j;
        p.set(u, y + j, K);
        for (let i = j + 1; i < w; i++) {
          if (i < 7 + abs((j % 6) - 3) || i < j + 2) continue;
          p.set(u, y + i, s === 1 ? B : (i - j) % 4 === 0 ? B : '');
        }
      }
  }
  for (let x = 20; x < 365; x += 10) {
    if (x >= 110 && x < 150) continue;
    if (abs(x - 188) < 46 || abs(x - 279) < 29) continue;
    fir(x, 45 + round(7 * pick(x, 1)), 12 + round(9 * pick(x, 2)));
  }
  for (const x of [20, cols - 21]) for (let y = 60; y < rows - 14; y += 17) fir(x, y, 12 + round(pick(x, y) * 6));
  for (let x = 29; x < 365; x += 13) {
    if (abs(x - 101) < 13) continue;
    if (x % 3 === 2) fir(x, 270, 14);
    else bloom(x, 265, x % 2 ? R : B);
  }
}
const roadRadius = 4.1;
function paths() {
  const points = lanes.flatMap((lane) => curve(lane).map(([x, y]) => [x / pitch, y / pitch]));
  const dist = new Float32Array(cols * rows).fill(99);
  for (const [x, y] of points)
    for (let i = round(x) - 5; i <= round(x) + 5; i++)
      for (let j = round(y) - 5; j <= round(y) + 5; j++) {
        const k = j * cols + i;
        dist[k] = Math.min(dist[k], hypot(i - x, j - y));
      }
  for (let y = 16; y < rows - 16; y++)
    for (let x = 16; x < cols - 16; x++) {
      const d = dist[x + y * cols];
      if (d < roadRadius) p.set(x, y, d > 3.05 || (d > 1.9 && (x + y) % 3 === 0) ? pathThread : '');
    }
  return dist;
}
function river() {
  for (let j = 15; j < rows - 15; j++) {
    const { x, r } = brook(j * pitch),
      u = at(x),
      w = at(r);
    for (let i = -w; i <= w; i++) {
      const edge = w - abs(i);
      p.set(u + i, j, edge === 0 ? K : edge === 1 ? '' : B);
    }
    if (j % 7 === 0) {
      const s = j % 2 === 0 ? 1 : -1;
      const a = u + s * (w + 3);
      p.line(G, [a - s, j + 2], [a - s, j], [a + 2 * s, j - 3]);
      p.line(G, [a - s, j], [a + 2 * s, j]);
      p.set(a + 2 * s, j - 4, j % 3 ? Y : R);
    }
  }
  for (const yy of crossings) {
    const { x, r } = brook(yy),
      u = at(x),
      w = at(r) + 5,
      j = at(yy);
    p.rect(u - w, j - 4, 2 * w + 1, 9, T);
    for (let i = -w; i <= w; i += 3) p.rect(u + i, j - 4, 1, 9, Y);
    for (const s of sides) {
      p.rect(u - w, j + s * 4, 2 * w + 1, 1, K);
      for (let i = -w; i <= w; i += 4) {
        p.rect(u + i, j + s * 4 - 2, 1, 4, K);
        p.set(u + i, j + s * 4 - 2, R);
      }
    }
  }
}
function field(x, y, w, h) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = x + i * 5 + (j % 2) * 2,
        v = y + j * 7;
      p.rect(u, v - 6, 1, 7, T);
      for (const s of sides) for (let k = 0; k < 3; k++) p.line(Y, [u, v - k * 2 - 1], [u + 2 * s, v - k * 2 - 3]);
    }
}
function gardens(roadDistance) {
  p.oval(59, 67, 17, 10, G);
  p.oval(59, 67, 16, 9, '');
  p.oval(59, 67, 14, 8, B);
  for (let i = -12; i <= 12; i++) for (const d of [-4, 0, 4]) p.set(59 + i, 67 + d + abs(i % 4) * 0.45, '');
  for (let i = 0; i < 3; i++) bloom(50 + 9 * i, 60, i === 1 ? R : Y);
  field(236, 206, 7, 4);
  field(331, 123, 3, 5);
  for (let x = 218; x < 233; x += 7) {
    p.rect(x, 215, 1, 10, G);
    for (const s of sides) p.line(G, [x, 222], [x + 3 * s, 219]);
    bloom(x, 214, Y);
    p.set(x, 214, K);
  }
  for (const [x, y, n] of [
    [31, 165, 5],
    [72, 169, 3],
    [289, 103, 6],
    [126, 162, 3],
    [235, 238, 5],
    [300, 255, 6],
    [125, 202, 3],
  ]) {
    p.rect(x, y - 4, n * 5, 1, T);
    for (let i = 0; i <= n; i++) p.rect(x + i * 5, y - 6, 1, 7, K);
  }
  // Short beds follow the verges. Steps are in stitches, with the stems
  // kept upright even on the bends approaching the mill and smithy.
  for (const [x, base, n, dx = 7, dy = 0] of [
    [29, 84, 3],
    [30, 94, 1],
    [38, 138, 2, 3, 11],
    [38, 193, 3, 7, -1],
    [30, 203, 3],
    [47, 210, 1],
    [66, 212, 2, -2, 10],
    [162, 228, 3, 7, 1],
    [160, 242, 3, 7, -1],
    [194, 233, 1],
    [236, 149, 3, 7, 1],
    [239, 161, 2],
    [270, 147, 2],
    [268, 158, 3],
    [293, 115, 4],
    [322, 77, 1],
    [319, 168, 1],
    [341, 182, 2, 7, 2],
    [298, 197, 3],
  ]) {
    for (let i = 0; i < n; i++) {
      const u = x + i * dx,
        y = base + i * dy;
      // Leave the whole flower, including its leaves, outside the path edging.
      for (let j = -7; j <= 0; j++) {
        const reach = j < -3 ? 1 : 3;
        for (let k = -reach; k <= reach; k++) {
          if (roadDistance[(y + j) * cols + u + k] < roadRadius) throw new Error(`Flower on road at ${u},${y}`);
        }
      }
      p.rect(u, y - 4, 1, 5, K);
      bloom(u, y - 6, [R, Y, B][i % 3], 1);
      for (const s of sides) p.line(G, [u, y], [u + s * 3, y - 3]);
    }
  }
  for (const [x, y] of [
    [264, 82],
    [40, 123],
    [89, 124],
  ])
    bouquet(x, y);
  // One small loom with a row of red diamonds beside the weaver.
  p.rect(305, 64, 13, 14, K);
  p.rect(306, 65, 11, 12, '');
  for (let j = 307; j < 317; j += 2) p.rect(j, 65, 1, 10, T);
  for (const x of [309, 313]) p.diamond(x, 73, 2, R);
  p.rect(306, 76, 11, 1, B);
  // The hearth
  p.oval(289, 174, 9, 4, K);
  p.oval(289, 173, 8, 3, T);
  for (let i = -6; i <= 6; i++) {
    const h = 10 - abs(i) + abs(i % 4);
    p.rect(289 + i, 174 - h, 1, h, R);
    p.rect(289 + i, 174 - round(h * 0.5), 1, round(h * 0.5), Y);
  }
}
function dance() {
  const x = at(square.x),
    y = at(square.y);
  const rx = at(square.rx),
    ry = at(square.ry);
  p.oval(x, y, rx, ry, '');
  // A broad stretch of bare linen with gaps in the edging at the four roads.
  for (let t = 0; t < 360; t += 2) {
    const c = Math.cos((t * Math.PI) / 180),
      s = Math.sin((t * Math.PI) / 180);
    if (abs(c) < 0.16 || abs(s) < 0.19) continue;
    p.set(x + rx * c, y + ry * s, T);
    if (t % 30 === 0) bloom(x + (rx + 2) * c, y + (ry + 2) * s, t % 60 ? R : B, 1);
  }
  for (const s of sides)
    for (const d of sides) {
      p.line(T, [x + s, y + d * 4], [x + s * 4, y + d * 7], [x + s * 4, y + d * 4], [x + s * 7, y + d * 4], [x + s * 4, y + d]);
      p.set(x + 2 * s, y + 2 * d, Y);
    }
}
ridge();
const roadDistance = paths();
river();
gardens(roadDistance);
trees.forEach(([x, y, r], i) => {
  if (i === 0) {
    fir(at(x) - 9, at(y) - 8, 11);
    fir(at(x), at(y), at(r));
    fir(at(x) + 10, at(y) - 7, 11);
  } else tree(at(x), at(y), at(r), i);
});
homes.forEach(house);
greatOak(at(oak.x), at(oak.y));
shrine();
dance();
pinwheel(283, 24);
frame();
save('public/assets/zmaiovo.webp');
