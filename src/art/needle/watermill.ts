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
  for (let row = 36 + offset; row < height - 40; row += 36) {
    for (let j = 0; j <= 4; j++) {
      const y = row - 4 * j;
      const { x, r } = brook(y);
      for (let lane = -1; lane <= 1; lane++) {
        for (const side of [-1, 1]) {
          if ((j === 0 && side < 0) || (j === 4 && side > 0)) continue;
          const d = lane * 32 + side * j * 4;
          if (Math.abs(d) > r - 9) continue;
          ctx.globalAlpha = 0.84 * Math.min(1, (r - 9 - Math.abs(d)) / 4);
          ctx.drawImage(foam, x + d - 2, y - 2, 8, 8);
        }
      }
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
