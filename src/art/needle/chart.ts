import { Work, type Point } from './work.ts';

/** Counted embroidery. Each square holds one colour. Overwriting a cell changes
 * the chart before sewing, so motifs share holes and never pile up like patches. */
export class Chart {
  cells = new Map<number, string>();
  set(x: number, y: number, c: string) {
    const key = Math.round(x) + 1024 + Math.round(y) * 2048;
    if (c) this.cells.set(key, c);
    else this.cells.delete(key);
  }
  line(c: string, ...points: Point[]) {
    let [x, y] = points[0];
    this.set(x, y, c);
    for (const [u, v] of points.slice(1)) {
      const n = Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y)));
      for (let i = 1; i <= n; i++) this.set(x + ((u - x) * i) / n, y + ((v - y) * i) / n, c);
      x = u;
      y = v;
    }
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  diamond(x: number, y: number, r: number, c: string) {
    for (let i = -r; i <= r; i++) this.rect(x - r + Math.abs(i), y + i, 2 * (r - Math.abs(i)) + 1, 1, c);
  }
  oval(x: number, y: number, w: number, h: number, c: string) {
    for (let j = -h; j <= h; j++) {
      const half = Math.round(w * Math.sqrt(1 - (j / (h + 0.36)) ** 2));
      this.rect(x - half, y + j, half * 2 + 1, 1, c);
    }
  }
  motif(x: number, y: number, rows: string[], key: Record<string, string>, dir = 1) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] in key) this.set(x + dir * i, y + j, key[row[i]]);
    });
  }
  sew(pitch: number, work = new Work()) {
    work.counted = true;
    // Lay every lower leg first. The second pass falls from NW to SE like
    // the diagonal counted rows in the flower sampler.
    for (const under of [true, false])
      for (const [k, c] of this.cells) {
        const j = Math.floor(k / 2048),
          i = k - 2048 * j - 1024;
        const x = i * pitch,
          y = j * pitch,
          d = pitch * 0.465;
        const w = pitch * (under ? 0.46 : 0.56);
        work.thread([x - d, y + (under ? d : -d)], [x + d, y + (under ? -d : d)], c, w);
      }
    return work;
  }
}
