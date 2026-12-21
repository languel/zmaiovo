import { describe, expect, it } from 'vitest';
import { assign, ensemble, performers, readCasting, writeCasting } from '../needle/casting';
import { wardrobe } from '../needle/costumes';
import { stature } from '../needle/rig';

const read = (query: string) => readCasting(new URLSearchParams(query));

describe('village casting', () => {
  it('opens on Balkan and retains classic and numbered wardrobe links', () => {
    expect(read('')).toEqual(ensemble(3));
    expect(read('cast=classic')).toEqual(ensemble(0));
    const mix = read('cast=balkan&lamia=0&human-visitor=7&tsveta=1&stoyan=bogus');
    expect(mix.lamia.name).toBe('Zora');
    expect(mix['human-visitor'].name).toBe('Dobrina');
    expect(mix.tsveta.name).toBe('Malina');
    expect(mix.stoyan.name).toBe('Stoyan Yunak');
  });

  it('round trips every named performer in every role without losing the story or duplicating actors', () => {
    expect(performers).toHaveLength(35);
    expect(new Set(performers.map(p => p.name)).size).toBe(35);
    expect(new Set(performers.map(p => p.key)).size).toBe(35);
    for (const actor of performers) for (const { id } of wardrobe) {
      const cast = assign(ensemble(), id, actor);
      expect(new Set(Object.values(cast)).size).toBe(7);
      const params = new URLSearchParams('story=impasse&seed=27&stoyan=2');
      writeCasting(params, cast);
      expect(params.get('story')).toBe('impasse');
      expect(params.get('seed')).toBe('27');
      expect(readCasting(params)).toEqual(cast);
    }
  });

  it('swaps an occupied role and carries height along with the artwork', () => {
    const cast = read('human-visitor=lamia');
    expect(cast.lamia.name).toBe('Nikola');
    expect(stature('human-visitor', cast)).toBe(1.76);
    expect(stature('lamia', cast)).toBe(1);
  });
});
