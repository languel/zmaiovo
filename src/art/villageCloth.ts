import { Chart } from './needle/chart';
import { swatch } from './needle/work';
import { paintCurrent, paintWheel } from './needle/watermill';
import { paintWildlife } from './needle/flock';
import { getCachedImage } from '../engine/renderer';
import { height, well, width } from '../world/packs/villagePlan';

/** Keep the overview light, then bring in the full stitch relief on retina displays and zoom. */
export function villageCloth(scale: number) {
  const overview = getCachedImage('/assets/zmaiovo-overview.webp');
  const detail = scale > 1.1 ? getCachedImage('/assets/zmaiovo.webp') : null;
  return detail ?? overview;
}

export function paintCloth(ctx: CanvasRenderingContext2D, cloth: HTMLImageElement, flowing: boolean, t: number) {
  ctx.drawImage(cloth, 0, 0, width, height);
  paintCurrent(ctx, t);
  paintWildlife(ctx, t);
  paintWheel(ctx, t);
  if (!flowing) return;

  ctx.save();
  ctx.translate(well.x + 2, well.y - 50);
  ctx.beginPath();
  ctx.ellipse(0, 0, 51, 6, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineCap = 'round';
  const colors = ['#135773', '#2a8191', '#208482', '#195977'];
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = colors[i % 4];
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const y = i * 1.6 - 10;
    ctx.moveTo(-50, y);
    ctx.lineTo(50, y);
    ctx.stroke();
    ctx.strokeStyle = '#c0ebd6';
    ctx.lineWidth = 1.25;
    const a = 34 * Math.sin(i * 7.4 + 0.72 * t);
    ctx.beginPath();
    ctx.moveTo(a, y);
    ctx.lineTo(a + 5, y - 1);
    ctx.stroke();
  }
  ctx.restore();
}

let footStitches: HTMLCanvasElement | undefined;

export function paintFootStitches(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (!footStitches) {
    const chart = new Chart();
    chart.motif(-3, 0, ['xxx.xxx', '.x..x..'], { x: 'f5e8cd' });
    const work = chart.sew(4);
    // Match the narrower path thread used in scripts/embroidery/floss.mjs.
    for (const strand of work.strands) strand[5] *= 0.68;
    footStitches = swatch(work, 32, 16, 4);
  }
  ctx.save();
  ctx.globalAlpha *= 0.34;
  ctx.drawImage(footStitches, x - 16, y - 8, 32, 16);
  ctx.restore();
}
