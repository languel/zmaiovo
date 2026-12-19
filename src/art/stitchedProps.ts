/**
 * Legible one-cell objects for stitched streets. Everything is in cell-relative units
 * (floor y = 0), with simple silhouettes and one contrasting knot or band at phone scale.
 */
import type { PropDesign } from './scene';
import { circle, place, quadCurve, type Ink, type Pt, type Shape } from './shapes';

const path = (points: Pt[], ink: Ink, weight = 0.045, closed = false): Shape =>
  ({ kind: 'line', points, ink, weight, closed });
const fill = (points: Pt[], ink: Ink, grain = Math.PI / 2): Shape =>
  ({ kind: 'area', points, ink, grain });
const knot = (at: Pt, r: number, ink: Ink): Shape => ({ kind: 'knot', at, r, ink });
const oval = (center: Pt, rx: number, ry: number): Pt[] =>
  circle([0, 0], 1, 12).map(([x, y]) => [center[0] + x * rx, center[1] + y * ry]);

function jug(ink: Ink): Shape[] {
  const profile: Pt[] = [[-0.13, 0], [-0.21, -0.12], [-0.2, -0.31], [-0.09, -0.42], [-0.08, -0.56], [0.08, -0.56], [0.09, -0.42], [0.2, -0.31], [0.21, -0.12], [0.13, 0]];
  return [
    path(quadCurve([0.07, -0.46], [0.4, -0.5], [0.19, -0.18], 5), 'dark', 0.055),
    fill(profile, ink),
    path(profile, 'dark', 0.035, true),
    path([[-0.16, -0.27], [0, -0.23], [0.16, -0.27]], 'gold'),
    fill(oval([0, -0.56], 0.115, 0.035), 'dark', 0),
  ];
}

export function stitchedProp(design: PropDesign, rng: () => number): Shape[] {
  switch (design) {
    case 'pitchers':
      return [
        ...place(jug('gold'), { dx: -0.17, dy: -0.025, scale: 0.73, mirrorX: true }),
        ...place(jug('primary'), { dx: 0.13, scale: 0.96 }),
      ];
    case 'shards':
      return [
        ...place(jug('gold'), { dx: -0.12, dy: -0.085, scale: 0.75, rot: 1.07 }),
        fill([[0.17, -0.15], [0.34, -0.08], [0.23, 0]], 'primary'),
        fill([[0.02, -0.04], [0.14, -0.1], [0.14, 0.01]], 'gold'),
      ];
    case 'offering': {
      const cloth: Pt[] = [[-0.48, 0.055], [0.45, 0.055], [0.31, -0.23], [-0.32, -0.23]];
      return [
        fill(cloth, 'secondary', 0),
        path(cloth, 'gold', 0.045, true),
        path([[-0.405, 0], [-0.29, -0.045], [-0.185, 0], [-0.08, -0.045], [0.025, 0], [0.13, -0.045], [0.235, 0], [0.34, -0.045], [0.405, 0]], 'light'),
        ...place(jug('primary'), { dx: 0.16, dy: -0.085, scale: 0.62 }),
        fill(oval([-0.19, -0.14], 0.17, 0.085), 'gold', 0),
        path([[-0.31, -0.15], [-0.21, -0.18], [-0.12, -0.15], [-0.06, -0.16]], 'dark', 0.028),
        knot([0.03, 0.02], 0.04, 'gold'),
      ];
    }
    case 'brazier': {
      const flick = (rng() - 0.5) * 0.16;
      return [
        path([[-0.22, 0], [0, -0.12], [0.22, 0]], 'dark', 0.065),
        path([[0, -0.06], [0, -0.48]], 'dark', 0.08),
        fill([[-0.26, -0.54], [-0.13, -0.39], [0.13, -0.39], [0.26, -0.54]], 'dark'),
        fill([[-0.16, -0.55], [-0.13, -0.7], [flick, -0.98], [0.07, -0.69], [0.17, -0.75], [0.19, -0.55]], 'primary'),
        fill([[-0.07, -0.55], [0, -0.76], [0.08, -0.55]], 'gold'),
        path([[-0.25, -0.54], [0.25, -0.54]], 'gold', 0.04),
      ];
    }
    case 'noticeboard': {
      const frame: Pt[] = [[-0.43, -0.78], [0.43, -0.78], [0.43, -0.26], [-0.43, -0.26]];
      return [
        path([[-0.31, 0], [-0.31, -0.77]], 'dark', 0.065),
        path([[0.31, 0], [0.31, -0.77]], 'dark', 0.065),
        fill(frame, 'gold', 0),
        path(frame, 'dark', 0.06, true),
        fill([[-0.25, -0.7], [0.22, -0.7], [0.22, -0.35], [-0.25, -0.35]], 'light'),
        knot([0, -0.65], 0.04, 'primary'),
        ...[-0.55, -0.46].map((y) => path([[-0.14, y], [0.13, y]], 'dark', 0.026)),
      ];
    }
    case 'loom':
      return [
        path([[-0.43, 0], [-0.37, -1.14], [0.37, -1.14], [0.43, 0]], 'dark', 0.09),
        ...[-0.24, -0.12, 0, 0.12, 0.24].map((x) => path([[x, -1.07], [x, -0.2]], 'gold', 0.032)),
        fill([[-0.32, -0.67], [0.32, -0.67], [0.32, -0.26], [-0.32, -0.26]], 'primary', 0),
        path([[-0.3, -0.43], [-0.15, -0.55], [0, -0.43], [0.15, -0.55], [0.3, -0.43]], 'light', 0.045),
        path([[-0.38, -0.24], [0.38, -0.24]], 'dark', 0.065),
        path([[-0.38, -1.02], [0.38, -1.02]], 'dark', 0.055),
      ];
  }
}
