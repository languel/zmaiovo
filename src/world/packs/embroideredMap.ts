import type { BuildingVariant, FeatureKind, SceneFeature, SceneModel, Terrain } from '../../art/scene';
import { balkanLandmarks, BALKAN_MYTH_TILESET_URL } from '../../data/balkanMythMap';
import { BALKAN_TILESET_WIDTH, BALKAN_TILESET_HEIGHT } from '../../engine/balkanTileset';
import { mapFromScene } from '../worldScene';
import { brook, cell, crossings, curve, height, homes, lanes, oak, square, trees, well, width } from './villagePlan';

const tile = (v: number) => Math.floor(v / cell);
const variant: Record<(typeof homes)[number]['kind'], BuildingVariant> = {
  herbs: 'cottage',
  weaver: 'long',
  mill: 'mill',
  inn: 'inn',
  smithy: 'smithy',
  cottage: 'cottage',
};

/** Fresh cloth for the visitor. Keep the cast's home tiles and story tags stable. */
export function createEmbroideredMap() {
  const features: SceneFeature[] = [];
  const add = (kind: FeatureKind, x: number, y: number, w = 1, h = 1, props: Partial<SceneFeature> = {}) => {
    features.push({ id: `${kind}-${x}-${y}`, kind, x, y, w, h, seed: 421 * x + 71 * y, ...props });
  };
  const terrain: Terrain[][] = Array.from({ length: width / cell }, (_, i) =>
    Array.from({ length: height / cell }, (_, j) => {
      const x = (i + 0.5) * cell,
        y = (j + 0.5) * cell;
      if (Math.min(x, width - x, y, height - y) < 64 || y < 136) return 'wall';
      const river = brook(y);
      if (Math.abs(x - river.x) < river.r + 6) return crossings.includes(y) ? 'bridge' : 'water';
      return Math.hypot(x - well.x, y - well.y) < 144 ? 'dry' : 'ground';
    }),
  );
  for (const path of lanes) {
    for (const [x, y] of curve(path)) {
      const col = terrain[tile(x)],
        j = tile(y);
      if (col[j] === 'ground' || col[j] === 'dry') col[j] = 'road';
    }
  }
  for (const { x, y, w, h, kind } of homes) {
    const left = Math.round((x - w * 0.43) / cell),
      top = Math.round((y - h) / cell);
    add('house', left, top, Math.round((x + w * 0.43) / cell) - left, Math.round(y / cell) - top, {
      upright: true,
      variant: variant[kind],
      id: kind,
    });
  }
  for (const [x, y, r] of trees) {
    add('tree', tile(x), tile(y - r), 1, tile(y - 1) - tile(y - r) + 1);
  }
  add('tree', tile(oak.x) - 1, tile(oak.y) - 6, 3, 6, { id: 'martenitsa-oak' });
  add('well', tile(well.x) - 1, tile(well.y) - 5, 3, 5, { state: 'dry' });
  const rx = Math.floor(square.rx / cell),
    ry = Math.floor(square.ry / cell);
  add('star', tile(square.x) - rx, tile(square.y) - ry, rx * 2 + 1, ry * 2 + 1);
  add('hearth', 35, 20, 2, 2);
  add('pool', 6, 7, 4, 3);
  add('prop', 38, 8, 2, 2, { propDesign: 'loom' });
  add('prop', 20, 14, 1, 1, { propDesign: 'pitchers' });
  add('field', 29, 25, 5, 4);
  const landmarks = balkanLandmarks();
  const model: SceneModel = {
    embroidery: 'zmaiovo',
    width: width / cell,
    height: height / cell,
    terrain,
    features,
    landmarks,
    houseScale: 1,
  };
  // The Traveler enters at the dance, leaving the dry well to Lamia.
  const spawns = landmarks
    .slice()
    .sort((a, b) => Number(b.tag === 'KhoroStar') - Number(a.tag === 'KhoroStar'))
    .map(({ id, label, x, y }) => ({ id: 'spawn-' + id, label, x, y }));
  const map = mapFromScene(
    { recipe: { generator: 'blank', params: {}, seed: 0 }, base: { model, spawns }, edits: [] },
    'Zmeyovo: Well of the Lamia',
  );
  return { ...map, tileSetUrl: BALKAN_MYTH_TILESET_URL, tileSetDimX: BALKAN_TILESET_WIDTH, tileSetDimY: BALKAN_TILESET_HEIGHT };
}
