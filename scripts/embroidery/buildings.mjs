import { chart as p, K, R, B, G, Y, T, sides, pitch } from './floss.mjs';
import { bloom } from './motifs.mjs';
import { well } from '../../src/world/packs/villagePlan.ts';

function roof(x, y, w, h, color, hip) {
  for (let i = 0; i < h; i++) {
    const d = Math.round(w - ((w - hip) * i) / (h - 1));
    for (let j = -d; j <= d; j++) {
      const diamond = Math.abs(j) % 8;
      const t = Math.min(diamond, 8 - diamond) + Math.abs((i % 6) - 3);
      const edge = Math.abs(j) === d || i === 0 || i === h - 1;
      p.set(x + j, y - i, edge ? K : t === 2 ? T : t === 0 ? K : color);
    }
  }
  for (let j = -w; j <= w; j++) if ((j + w) % 3 !== 0) p.set(x + j, y + 1, color);
}
export function house({ x, y, w, h, kind }) {
  x = Math.round(x / pitch);
  y = Math.round(y / pitch);
  w = Math.round(w / 8);
  h = Math.round(h / 4);
  const e = y - Math.round(h * 0.56),
    d = w - 4;
  const a = kind === 'smithy' ? B : R;
  const b = ['mill', 'weaver'].includes(kind) ? B : kind === 'herbs' ? G : a;
  p.rect(x - d, e, d * 2 + 1, y - e + 1, '');
  p.rect(x - w + 7, y - h, 4, 10, K);
  p.rect(x - w + 8, y - h, 2, 9, T);
  p.rect(x - w + 6, y - h - 1, 6, 2, R);
  roof(x, e, w, Math.round(h * 0.44), a, kind === 'cottage' ? 0 : Math.round(w * 0.48));
  const len = Math.max(6, Math.round(h * 0.32));
  for (const s of sides) {
    const u = x + s * d,
      v = x + s * Math.round(d * 0.62);
    p.line(K, [u, e], [u, y], [x, y]);
    p.line(K, [u, e + 6], [u - s * 5, e + 1]);
    p.line(b, [u - s, e + 5], [u - s, y - 1]);
    p.rect(v - 2, e + 4, 5, 6, K);
    for (const t of sides) {
      p.rect(v + t, e + 5, 1, 2, Y);
      p.set(v + t, e + 8, Y);
      p.rect(v + 3 * t, e + 4, 1, 6, b);
    }
    if (h >= 26) {
      p.rect(v - 3, e + 10, 7, 1, K);
      for (let i = -2; i <= 2; i += 2) p.set(v + i, e + 11, R);
      if (kind === 'inn' || kind === 'weaver') {
        p.rect(v - 4, y - 7, 9, 7, K);
        p.rect(v - 3, y - 6, 7, 5, b);
        p.diamond(v, y - 4, 2, Y);
        p.set(v, y - 4, K);
      }
    }
  }
  p.rect(x - 3, y - len, 7, len + 1, K);
  p.rect(x - 2, y - len + 1, 5, len - 1, b);
  p.line(K, [x, y - len + 1], [x, y - 1]);
  p.set(x + 2, y - 3, Y);
  p.rect(x - 4, y + 1, 9, 1, b);
  for (let j = -3; j <= 3; j += 3) p.set(x + j, y + 2, R);
  p.diamond(x, e - 3, 4, K);
  p.diamond(x, e - 3, 3, '');
  bloom(x, e - 3, a);
  if (kind === 'mill') {
    const u = x + d + 3,
      v = y - 5;
    p.oval(u, v, 10, 10, K);
    p.oval(u, v, 9, 9, Y);
    p.oval(u, v, 8, 8, '');
    for (let t = 0; t < 8; t++) p.line(K, [u, v], [u + 9 * Math.sin((t * Math.PI) / 4), v + 9 * Math.cos((t * Math.PI) / 4)]);
    p.diamond(u, v, 2, R);
  }
}
export function shrine() {
  const x = well.x / pitch,
    y = well.y / pitch;
  for (const s of sides) {
    const u = x + s * 13;
    p.rect(u - 1, y - 32, 3, 20, K);
    p.rect(u, y - 32, 1, 20, Y);
    p.line(K, [u, y - 25], [u - s * 7, y - 32]);
  }
  p.rect(x - 14, y - 25, 29, 2, K);
  p.rect(x - 3, y - 26, 7, 4, Y);
  p.line(K, [x, y - 24], [x, y - 18]);
  p.rect(x - 2, y - 20, 5, 4, R);
  for (let j = 0; j < 13; j++) {
    const d = j === 0 ? 15 : j < 4 ? 16 : 14;
    for (let i = -d; i <= d; i++) {
      const t = (i + 48) % 8;
      const k = Math.min(t, 8 - t) + Math.abs(j - 7);
      p.set(
        x + i,
        y - 13 + j,
        j === 0 || j === 12 || Math.abs(i) === d ? K : k === 3 ? '' : k < 3 ? R : j < 4 || j === 11 ? Y : B,
      );
    }
  }
  p.oval(x, y - 13, 16, 3, K);
  p.oval(x, y - 13, 15, 2, T);
  p.oval(x, y - 13, 13, 1, K);
  roof(x, y - 32, 20, 11, R, 3);
  p.diamond(x, y - 36, 5, K);
  p.diamond(x, y - 36, 4, '');
  bloom(x, y - 36, R);
  for (const s of sides) {
    const v = x + s * 21;
    p.oval(v, y - 2, 3, 3, R);
    p.rect(v - 1, y - 7, 3, 4, R);
    p.rect(v - 2, y - 7, 5, 1, K);
    p.rect(v - 2, y - 2, 5, 1, Y);
    p.set(v, y - 2, K);
  }
}
