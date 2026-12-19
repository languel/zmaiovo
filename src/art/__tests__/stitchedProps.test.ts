import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../core/rng';
import { createBalkanMythMap } from '../../data/balkanMythMap';
import { createZmeyovoDemoMap } from '../../world/packs/zmeyovo';
import { ZMEYOVO_EDITS, ZMEYOVO_THRESHOLD_STITCHES } from '../../world/packs/zmeyovoEdits';
import { generatedFromTileMap } from '../../world/sceneGenerators';
import { bakeScene, mapFromScene } from '../../world/worldScene';
import type { PropDesign } from '../scene';
import { featureShapesOf, UNITS_PER_TILE } from '../sceneArt';
import { bounds } from '../shapes';
import { stitchedProp } from '../stitchedProps';

const DESIGNS: PropDesign[] = ['pitchers', 'shards', 'offering', 'brazier', 'noticeboard', 'loom'];

describe('Zmeyovo stitched street props', () => {
  it('renders six distinct, deterministic marks at a one-cell scale', () => {
    const snapshots = new Set<string>();
    for (const design of DESIGNS) {
      const drawing = stitchedProp(design, createSeededRng(5));
      const box = bounds(drawing);
      expect(drawing.length, design).toBeLessThanOrEqual(16);
      expect(box.minX, design).toBeGreaterThanOrEqual(-0.55);
      expect(box.maxX, design).toBeLessThanOrEqual(0.55);
      expect(box.minY, design).toBeGreaterThanOrEqual(-1.25);
      expect(box.maxY, design).toBeLessThanOrEqual(0.1);
      expect(stitchedProp(design, createSeededRng(5)), design).toEqual(drawing);
      snapshots.add(JSON.stringify(drawing));
    }
    expect(snapshots.size).toBe(DESIGNS.length);
  });

  it('draws placed objects where they were authored and leaves navigation unchanged', () => {
    const enhanced = createZmeyovoDemoMap();
    const model = bakeScene(enhanced.scene!).model;
    const props = model.features.filter((f) => f.kind === 'prop' && f.propDesign);
    expect(props.map((p) => p.propDesign).sort()).toEqual([...DESIGNS, 'brazier', 'brazier'].sort());
    expect(model.patternMarks?.map((mark) => mark.id)).toEqual(['weaver-threshold', 'herb-house-threshold']);
    for (const f of props) {
      const box = bounds(featureShapesOf(f, model));
      expect(box.minX).toBeGreaterThan((f.x - 0.1) * UNITS_PER_TILE);
      expect(box.maxX).toBeLessThan((f.x + f.w + 0.1) * UNITS_PER_TILE);
    }

    const tiles = createBalkanMythMap();
    // Recreate the previous tile vocabulary: these three authored tile props were not
    // rendered at all, while the board, braziers and loom used the same generic outline.
    tiles.tileMeanings = tiles.tileMeanings!.flatMap((entry) => {
      const design = entry.feature?.propDesign;
      if (!design) return [entry];
      if (design === 'pitchers' || design === 'shards' || design === 'offering') return [];
      return [{ ...entry, feature: { kind: 'prop' as const, w: 1, h: 1 } }];
    });
    const before = mapFromScene({
      recipe: { generator: 'tiles', params: {}, seed: 0 },
      edits: structuredClone(ZMEYOVO_EDITS.filter((edit) => !ZMEYOVO_THRESHOLD_STITCHES.includes(edit))),
      base: generatedFromTileMap(tiles),
    }, tiles.name);
    expect(enhanced.collisionGrid).toEqual(before.collisionGrid);
    expect(enhanced.pointsOfInterest).toEqual(before.pointsOfInterest);
    expect(enhanced.spawnPoints).toEqual(before.spawnPoints);
  });
});
