import { describe, expect, it } from 'vitest';
import { balkanLandmarks } from '../../data/balkanMythMap';
import { findPath, isTileWalkable } from '../../engine/pathfinding';
import { zmeyovoPack } from '../packs/zmeyovo';
import { brook, cell, crossings, homes, oak, square } from '../packs/villagePlan';

describe('the embroidered visitor map', () => {
  const { map, cast } = zmeyovoPack.build();
  const well = { x: 23, y: 16 };

  it('keeps the Traveler at the square, all seven story places and all home tiles connected', () => {
    expect(map.spawnPoints[0]).toMatchObject({ x: Math.floor(square.x / cell), y: Math.floor(square.y / cell) });
    expect(map.pointsOfInterest).toEqual(balkanLandmarks());
    for (const point of [...balkanLandmarks(), ...cast!.map((v) => v.homeTile)]) {
      expect(isTileWalkable(map, point.x, point.y)).toBe(true);
      if (point.x !== well.x || point.y !== well.y) expect(findPath(map, well, point).length).toBeGreaterThan(0);
    }
  });

  it('keeps the gathering circle open and the foot of the great oak reachable', () => {
    const x = Math.floor(square.x / cell),
      y = Math.floor(square.y / cell);
    for (let i = -5; i <= 5; i++)
      for (let j = -4; j <= 4; j++) {
        if (Math.hypot((i * cell) / square.rx, (j * cell) / square.ry) <= 1)
          expect(isTileWalkable(map, x + i, y + j), [i, j].join(',')).toBe(true);
      }
    const root = { x: Math.floor(oak.x / cell), y: Math.floor(oak.y / cell) };
    expect(isTileWalkable(map, root.x, root.y - 1)).toBe(false);
    expect(findPath(map, well, root).length).toBeGreaterThan(0);
  });

  it('keeps each drawn crossing open across the full width of the brook', () => {
    for (let j = 2; j < map.height - 2; j++) {
      const y = (j + 0.5) * cell;
      const { x, r } = brook(y);
      for (let i = 0; i < map.width; i++) {
        if (Math.abs((i + 0.5) * cell - x) < r)
          expect(isTileWalkable(map, i, j), `river at ${i},${j}`).toBe(crossings.includes(y));
      }
    }
  });

  it('keeps houses solid with reachable doorsteps and room to gather at the well', () => {
    for (const { kind, x, y } of homes) {
      const door = { x: Math.floor(x / cell), y: Math.round(y / cell) };
      expect(isTileWalkable(map, door.x, door.y - 1), kind).toBe(false);
      expect(findPath(map, well, door).length, kind).toBeGreaterThan(0);
    }
    expect(isTileWalkable(map, 23, 14)).toBe(false);
    for (let x = 21; x <= 25; x++) for (let y = 15; y <= 17; y++) expect(isTileWalkable(map, x, y)).toBe(true);
  });
});
