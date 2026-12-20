// Shared relief for the baked village and live figures. A stitch is a raised, twisted cylinder with tapered
// ends. Light the finished relief once, including the shadow on neighbouring yarn.
import { createSeededRng } from '../../core/rng.ts';
const { sin, floor, ceil, max, min, sqrt, hypot } = Math;

export function createCloth(width: number, height: number, scale: number, seed: number, cross = false) {
  const random = createSeededRng(seed);
  const W = width * scale,
    H = height * scale;
  const rgb = new Uint8ClampedArray(3 * W * H),
    relief = new Float32Array(W * H);
  const noise = createSeededRng(429);

  function linen([red, green, blue] = [238, 220, 187]) {
    const warp = Array.from({ length: W }, () => (noise() - 0.5) * 11);
    for (let y = 0; y < H; y++) {
      const slub = (noise() - 0.5) * 10;
      for (let x = 0; x < W; x++) {
        const i = x + y * W;
        const u = x / 6.8 + 0.043 * sin(y / 41),
          v = y / 6.4 + 0.04 * sin(x / 53);
        const f = sin(Math.PI * u) ** 2,
          g = sin(Math.PI * v) ** 2;
        const z = (floor(u) + floor(v)) & 1 ? f * (0.5 + g * 0.5) : g * (0.5 + f * 0.5);
        const tone = (noise() - 0.5) * 21 + slub + warp[x] + (z - 0.45) * 22 + 2 * sin(y / 91) * sin(x / 43);
        rgb[3 * i] = red + tone;
        rgb[3 * i + 1] = green + tone;
        rgb[3 * i + 2] = blue + tone;
        relief[i] = z * 0.17;
      }
    }
  }

  function stitch(x: number, y: number, X: number, Y: number, color: string, w = 2) {
    const dx = X - x,
      dy = Y - y,
      len = hypot(dx, dy) || 0.01;

    const r = w * (0.47 + random() * 0.06),
      twist = random() * 2 * Math.PI,
      dye = 0.92 + random() * 0.15;
    const c = parseInt(color, 16);
    const x0 = max(0, floor((min(x, X) - r) * scale)),
      x1 = min(W, ceil((max(x, X) + r) * scale));
    const y0 = max(0, floor((min(y, Y) - r) * scale)),
      y1 = min(H, ceil((max(y, Y) + r) * scale));
    for (let iy = y0; iy < y1; iy++) {
      for (let ix = x0; ix < x1; ix++) {
        const px = ix / scale - x,
          py = iy / scale - y;
        const a = (px * dx + py * dy) / len,
          b = (px * dy - py * dx) / len;
        // Counted legs dive into the same small opening instead of rounding over it.
        const tension = cross ? 1 - 0.74 * ((a - len / 2) / (len / 2)) ** 4 : 1;
        if (tension <= 0) continue;
        const d2 = (b * b + max(-a, a - len, 0) ** 2) / (r * r * tension);
        if (d2 >= 1) continue;
        const i = iy * W + ix;
        const twistPhase = twist + 4.3 * (a + b * 0.8);
        const thread = sin(twistPhase);
        const z = sqrt(1 - d2);
        const shade =
          (cross ? (0.64 + 0.4 * tension) * (dy < 0 ? 0.72 : 1.02) : 1) *
          dye *
          (0.65 + 0.41 * z + 0.075 * thread + 0.05 * noise() + (0.09 * b) / r);
        const sheen = (cross ? 9 : 18) * z ** 6 + thread * 5;
        rgb[3 * i] = (c >> 16) * shade + sheen;
        rgb[3 * i + 1] = ((c >> 8) & 255) * shade + sheen;
        rgb[3 * i + 2] = (c & 255) * shade + sheen;
        relief[i] = (0.32 + r * (0.35 + z * 0.65) + thread * 0.07 + min(0.9, relief[i] * 0.35)) * tension * (cross ? 0.48 : 1);
      }
    }
  }

  function light() {
    for (let y = 12; y < H - 8; y++)
      for (let x = 12; x < W - 8; x++) {
        const i = x + y * W;
        const z = relief[i];
        let occlusion = 0;
        for (let d = 1; d <= 10; d += 2) {
          occlusion = max(occlusion, ((relief[i - W * d - Math.round(d * 0.72)] - z) * 2.4) / (d + 1));
        }
        const nx = relief[i + 1] - relief[i - 1],
          ny = relief[i + W] - relief[i - W];
        const light = 1 + min(0.28, max(-0.36, 0.26 * ny + 0.19 * nx)) - min(0.4, 0.36 * occlusion);
        for (let j = 0; j < 3; j++) rgb[3 * i + j] *= light;
      }
    return rgb;
  }
  return { random, linen, stitch, light, relief, W, H };
}
