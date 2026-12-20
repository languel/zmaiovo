import { paintRig, type FigureMotion, type FigureRig } from './gameLook';

/** Cast one contact shadow from the fully posed figure, avoiding seams between limbs. */
export function createAppliquePainter() {
  const surfaces = new Map<number, CanvasRenderingContext2D>();

  return (ctx: CanvasRenderingContext2D, rig: FigureRig, x: number, y: number, cell: number, motion: FigureMotion) => {
    const scale = ctx.getTransform().a;
    const density = Math.min(4, Math.max(2, Math.ceil(scale)));
    const size = Math.ceil(rig.height * 1.7);
    const foot = Math.round(size * 0.82);

    let body = surfaces.get(size);
    if (!body) {
      body = document.createElement('canvas').getContext('2d')!;
      surfaces.set(size, body);
    }
    if (body.canvas.width !== size * density) body.canvas.width = body.canvas.height = size * density;
    body.setTransform(density, 0, 0, density, 0, 0);
    body.clearRect(0, 0, size, size);
    body.imageSmoothingQuality = 'medium';
    paintRig(body, rig, (size - cell) / 2, foot - cell, cell, motion);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    ctx.shadowColor = 'rgba(43,19,11,.44)';
    ctx.shadowBlur = Math.min(12, scale * 2.2);
    ctx.shadowOffsetY = 1.2 * scale;
    ctx.drawImage(body.canvas, x + cell / 2 - size / 2, y + cell - foot, size, size);
    ctx.restore();
  };
}
