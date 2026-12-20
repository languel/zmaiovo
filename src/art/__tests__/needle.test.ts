import { describe, it, expect } from 'vitest';
import { assembled, costume, wardrobe } from '../needle/costumes';
import { makePattern, patterns } from '../needle/patterns';
import type { Work } from '../needle/work';
import { zmeyovoPack } from '../../world/packs/zmeyovo';

function check(work: Work, w: number, h: number) {
  expect(work.strands.length).toBeGreaterThan(20);
  const invalid = work.strands.find(
    ([x, y, u, v, c, r]) =>
      !(
        Math.max(Math.abs(x), Math.abs(u)) + r / 2 <= w / 2 &&
        Math.max(Math.abs(y), Math.abs(v)) + r / 2 <= h / 2 &&
        r > 0 &&
        /^[a-f0-9]{6}$/.test(c)
      ),
  );
  expect(invalid).toBeUndefined();
}

describe('pattern book', () => {
  it('covers the active cast, traveler and the numbered reference sheets', () => {
    expect(new Set(wardrobe.map((p) => p.id))).toEqual(new Set(['human-visitor', ...zmeyovoPack.build().cast!.map((p) => p.id)]));
    expect(new Set(patterns.flatMap((p) => [...p[3]]))).toEqual(new Set(Array.from({ length: 16 }, (_, i) => i + 1)));
  });
  for (const person of wardrobe)
    it('sews three distinct, uncropped looks for ' + person.name, () => {
      const styles = new Set();
      for (const i of [0, 1, 2]) {
        for (const view of ['front', 'side', 'back'] as const) {
          const work = assembled(costume(person, i, view));
          check(work, 224, 222);
          if (view === 'front') styles.add(JSON.stringify(work.strands));
        }
      }
      expect(styles.size).toBe(3);
    });
  for (const [id, , group] of patterns)
    it('reproduces ' + id + ' at each seed', () => {
      for (const seed of [6, 7, 8]) {
        const work = makePattern(id, seed);
        check(work, group === 'Borders' ? 360 : 210, group === 'Borders' ? 128 : 210);
        expect(JSON.stringify(makePattern(id, seed))).toBe(JSON.stringify(work));
      }
    });
});
