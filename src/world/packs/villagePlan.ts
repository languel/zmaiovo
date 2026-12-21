/** The drawing and the simulation share one plan, measured in world pixels. */
export const cell = 32;
export const width = 48 * cell;
export const height = 36 * cell;
export const beanFence = { x: 1198, y: 398 };
export const well = { x: 752, y: 480 };
export const square = { x: 752, y: 752, rx: 164, ry: 124 };
export const oak = { x: 752, y: 256 };
export const crossings = [336, 752, 976];

export function brook(y: number) {
  // Swing east around the ridge and rejoin the old bed before the first bridge.
  const lower = 437 + 42 * Math.sin((y - 310) / 73) + 13 * Math.sin(y / 37);
  const t = Math.max(0, Math.min(1, (y - 116) / 196));
  const upper = 497 + 28 * Math.sin((y - 48) / 57);
  const x = y >= 312 ? lower : upper + (lower - upper) * t * t * (3 - 2 * t);
  const depth = Math.min(1, Math.max(0, (y - 60) / 620));
  const scale = 0.54 + 0.46 * depth * (2 - depth);
  return { x, r: (35 + Math.sin(y / 83) * 6 + Math.cos(y / 33) * 3) * scale };
}

export const mill = { kind: 'mill', x: 352, y: 932, w: 146, h: 126 } as const;
export const wheel = { x: mill.x + 72, y: mill.y - 20, radius: 42 };

export const homes = [
  // Centre of the doorstep, width, height to the ridge
  { kind: 'herbs', x: 254, y: 628, w: 170, h: 145 },
  { kind: 'weaver', x: 1140, y: 286, w: 186, h: 162 },
  { kind: 'smithy', x: 1232, y: 630, w: 196, h: 152 },
  mill,
  { kind: 'inn', x: 1274, y: 951, w: 194, h: 151 },
  { kind: 'cottage', x: 574, y: 941, w: 118, h: 100 },
] as const;

export type Line = [number, number][];
export const lanes: Line[] = [
  [
    [272, 330],
    [331, 320],
    [393, 336],
    [513, 336],
    [562, 312],
    [657, 282],
    [761, 276],
    [870, 285],
    [1011, 361],
    [1136, 361],
    [1140, 286],
  ],
  [
    [259, 324],
    [206, 347],
    [135, 432],
    [119, 563],
    [147, 636],
    [176, 655],
    [256, 731],
    [331, 752],
    [485, 752],
    [547, 731],
    [660, 752],
    [752, 752],
    [860, 752],
    [961, 737],
    [1110, 756],
    [1210, 718],
    [1232, 630],
  ],
  [
    [254, 622],
    [256, 731],
    [238, 810],
    [219, 870],
    [235, 971],
    [mill.x, 976],
    [438, 976],
    [545, 975],
    [674, 1000],
    [812, 987],
    [981, 1021],
    [1126, 995],
    [1275, 988],
    [1274, 950],
  ],
  [
    [751, 990],
    [737, 900],
    [752, 752],
    [757, 640],
    [751, 550],
  ],
  [
    [562, 312],
    [610, 397],
    [627, 470],
    [678, 541],
    [751, 550],
    [831, 546],
    [879, 465],
    [919, 383],
    [1011, 361],
  ],
  [
    [1030, 359],
    [1032, 457],
    [1043, 553],
    [1025, 651],
    [961, 737],
  ],
  [
    [571, 735],
    [574, 632],
    [635, 550],
    [678, 541],
  ],
  [
    [831, 546],
    [895, 583],
    [913, 672],
    [961, 737],
  ],
  [
    [1136, 362],
    [1253, 331],
    [1346, 366],
    [1410, 445],
    [1383, 613],
    [1286, 724],
    [1210, 718],
  ],
  [
    [1210, 718],
    [1390, 786],
    [1424, 901],
    [1370, 977],
    [1275, 988],
  ],
  [
    [1110, 756],
    [1128, 857],
    [1126, 995],
  ],
  [
    [oak.x, oak.y],
    [761, 276],
  ],
  [
    [mill.x, mill.y],
    [mill.x, 976],
  ],
  [
    [574, 941],
    [609, 986],
  ],
];

// Interpolate smooth bends through the same points used by both bridge approaches.
export function curve(points: Line): Line {
  const line: Line = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[Math.max(0, i - 2)],
      b = points[i - 1],
      c = points[i],
      d = points[i + 1] ?? c;
    const steps = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4);
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const at = (k: number) =>
        b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      line.push([at(0), at(1)]);
    }
  }
  return [...line, points[points.length - 1]];
}

// Each fruit tree carries its own crown and thread colour.
export const trees = [
  [128, 268, 58],
  [342, 258, 52],
  [989, 257, 47],
  [1332, 299, 89],
  [1435, 326, 57],
  [119, 755, 38],
  [336, 477, 52],
  [240, 459, 42],
  [554, 521, 56],
  [975, 547, 62],
  [1098, 517, 44],
  [1303, 466, 46],
  [1432, 722, 59],
  [120, 935, 49],
  [202, 1060, 32],
  [132, 899, 30],
  [826, 954, 30],
  [1389, 1058, 44],
  [1100, 962, 33],
] as const;
