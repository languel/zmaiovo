import { balkanVariant, lamiaLooks, visitorLooks } from '../needle/balkan';
import { describe, it, expect } from 'vitest';
import { assembled, costume, wardrobe, coilCharts } from '../needle/costumes';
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
    it('sews distinct, uncropped looks for ' + person.name, () => {
      const styles = new Set();
      const count =
        balkanVariant + (person.id === 'lamia' ? lamiaLooks.length : person.id === 'human-visitor' ? visitorLooks.length : 1);
      for (let i = 0; i < count; i++) {
        for (const view of ['front', 'side', 'back'] as const) {
          const work = assembled(costume(person, i, view));
          check(work, 224, 222);
          if (view === 'front') styles.add(JSON.stringify(work.strands));
        }
      }
      expect(styles.size).toBe(count);
    });
  it('keeps Lamia facing the audience throughout changes in direction', async () => {
    const { chooseFigureView } = await import('../gameLook');
    for (const [i, facing] of (['left', 'up', 'right', 'down'] as const).entries()) {
      for (let frame = 0; frame < 30; frame++) {
        expect(chooseFigureView({ id: 'lamia', facing, moving: true, time: i + frame / 30 }, true)).toBe('front');
      }
    }
  });
  it('joins the waist to one continuous band of stitches', () => {
    const { front } = coilCharts(balkanVariant);
    for (let y = 32; y <= 43; y++) {
      const row = [...front.cells.keys()].filter((k) => Math.floor(k / 2048) === y);
      expect(row.length).toBeGreaterThanOrEqual(9);
      expect(Math.max(...row) - Math.min(...row) + 1).toBe(row.length);
    }
  });
  it('keeps the original coils across all Balkan Lamia looks', () => {
    const person = wardrobe.find((p) => p.id === 'lamia')!;
    for (const view of ['front', 'side', 'back'] as const) {
      const original = costume(person, balkanVariant + lamiaLooks.length - 1, view).skirt.strands;
      expect(original.length).toBeGreaterThan(100);
      for (let i = 0; i < lamiaLooks.length - 1; i++)
        expect(costume(person, balkanVariant + i, view).skirt.strands).toEqual(original);
    }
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
