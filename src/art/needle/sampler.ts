import { Chart } from './chart';
import { swatch, type Work } from './work';

const width = 1400,
  height = 582;
const slots = [97, 255, 430, 700, 971, 1148, 1303];
const size = [216, 236, 263, 352, 238, 225, 226];

function band() {
  const p = new Chart();
  for (let i = -167; i <= 167; i++) {
    p.set(i, 4, '32192a');
    p.set(i, 6, 'b12626');
    const t = Math.abs(i % 12);
    p.set(i, Math.min(t, 12 - t) - 3, '18563e');
    if (t === 0) {
      p.diamond(i, 0, 2, 'db1824');
      p.set(i, 0, 'fabb2a');
    } else if (t === 6) {
      p.diamond(i, -1, 1, '123555');
    }
  }
  return swatch(p.sew(4), width, 64, 2);
}

export function sampler(
  items: { group: string; name: string; make: (seed: number, view: 'front') => Work }[],
  inspect: (i: number) => void,
) {
  const panel = document.createElement('div');
  panel.className = 'sampler';
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  panel.append(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.fillStyle = '#faf3e3';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#926f4610';
  for (let i = 0; i < width; i += 3) {
    ctx.fillRect(i, 0, 0.8, height);
    ctx.fillRect(0, i, width, 0.8);
  }
  const edge = band();
  ctx.drawImage(edge, 0, 0, width, 64);
  ctx.save();
  ctx.translate(0, height);
  ctx.scale(1, -1);
  ctx.drawImage(edge, 0, 0, width, 64);
  ctx.restore();
  ctx.translate(0, 66);
  ctx.textAlign = 'center';
  ctx.imageSmoothingQuality = 'high';
  for (const [i, item] of items.entries()) {
    const ensemble = items.length === slots.length;
    const x = ensemble ? slots[i] : (width * (i + 0.5)) / items.length,
      h = ensemble ? size[i] : items.length === 4 ? 316 : 306;
    const patch = swatch(item.make(7, 'front'), 224, 222, 4);
    ctx.drawImage(patch, x - h * 0.56, 373 - 1.055 * h, h * 1.12, h * 1.11);
    ctx.fillStyle = '#38251d';
    ctx.font = '22px Georgia';
    ctx.fillText(item.group, x, 407);
    ctx.fillStyle = '#902922';
    ctx.font = 'italic 17px Georgia';
    ctx.fillText(item.name, x, 432);
    const button = document.createElement('button');
    button.ariaLabel = 'Inspect ' + item.group;
    button.title = item.group + ' · ' + item.name;
    button.style.left = (x / width) * 100 + '%';
    button.style.width = (ensemble ? (i === 3 ? 23 : 11) : 100 / items.length) + '%';
    button.onclick = () => inspect(i);
    panel.append(button);
  }
  return panel;
}
