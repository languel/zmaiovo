import { brook, crossings, height, wheel, width } from '../../world/packs/villagePlan';
import { Chart } from './chart';
import { swatch, tau } from './work';

function makeWheel() {
  const p = new Chart();
  const oak = '292334',
    honey = 'd09532';
  for (let x = -10; x <= 10; x++)
    for (let y = -10; y <= 10; y++) {
      const radius = Math.hypot(x, y);
      if (radius >= 8.3 && radius < 10.6) p.set(x, y, radius >= 9.65 ? oak : honey);
    }
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    const x = Math.cos(a),
      y = Math.sin(a);
    p.line(oak, [0, 0], [9 * x, 9 * y]);
    p.line(oak, [10 * x - y, 10 * y + x], [10 * x + y, 10 * y - x]);
    p.set(9 * x, 9 * y, 'f5d385');
  }
  p.diamond(0, 0, 2, 'b72e2b');
  p.set(0, 0, honey);
  return swatch(p.sew(4), 96, 96, 3);
}

function makeFoam() {
  const p = new Chart();
  p.set(0, 0, 'fff7db');
  return swatch(p.sew(4), 8, 8, 3);
}

let foam: HTMLCanvasElement | undefined;
let rotor: HTMLCanvasElement | undefined;

// Repeat one course every six seconds. Each stitch follows the bank at
// its own height so the chevrons stay inside even the sharpest bend.
export function paintCurrent(ctx: CanvasRenderingContext2D, t: number) {
  foam ??= makeFoam();
  const offset = (t % 6) * 6;
  ctx.save();
  ctx.beginPath();
  let start = 60;
  for (const end of [...crossings.map((y) => y - 20), height - 60]) {
    ctx.rect(0, start, width, end - start);
    start = end + 40;
  }
  ctx.clip();
  // Vary the broken ends by position, so they fade in and out without
  // changing the shape abruptly when the next repeat enters the frame.
  for (let row = offset; row < height; row += 36) {
    for (let lane = -1; lane <= 1; lane++) {
      const crest = row + lane * 11;
      const drift = 7 * Math.sin(crest / 44 + lane) + 3 * Math.cos(crest / 19);
      const tilt = Math.sin(crest / 25 + lane * 3);
      const spread = 0.7 + 0.3 * Math.cos(crest / 18 - lane);
      for (let j = 0; j <= 3; j++) {
        const y = crest - 4 * j;
        const { x, r } = brook(y);
        for (const side of [-1, 1]) {
          if (j === 0 && side < 0) continue;
          const d = lane * 26 + drift + side * j * 4 * spread;
          const edge = (r - 9 - Math.abs(d)) / 4;
          if (edge <= 0) continue;
          const strength = j === 0 ? 0.9 : 1.2 - j * 0.22 + side * tilt - 0.45 * Math.abs(tilt);
          ctx.globalAlpha = 0.84 * Math.max(0, Math.min(1, edge, strength));
          ctx.drawImage(foam, x + d - 2, y - 2, 8, 8);
        }
      }
    }
  }

  // Fainter flecks on either side drift half as fast, one 18px repeat per loop.
  for (const side of [-1, 1]) {
    for (let y = 36 + offset / 2 + side * 5; y < height - 54; y += 18) {
      const { x, r } = brook(y);
      const glint = Math.sin(y / 17 + side * 2) + 0.5 * Math.cos(y / 9);
      if (glint <= 0) continue;
      ctx.globalAlpha = 0.38 * glint;
      ctx.drawImage(foam, x + side * (r * 0.48 + 2 * Math.sin(y / 13)) - 2, y - 2, 8, 8);
    }
  }
  ctx.restore();
}

export function paintWheel(ctx: CanvasRenderingContext2D, t: number) {
  rotor ??= makeWheel();
  ctx.save();
  ctx.translate(wheel.x + 2, wheel.y + 2);
  ctx.rotate((tau * (t % 32)) / 32);
  const size = (wheel.radius * 96) / 42;
  ctx.drawImage(rotor, -size / 2, -size / 2, size, size);
  ctx.restore();
}
