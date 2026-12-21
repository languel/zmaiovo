import type { VillageSimulation } from './simulation';

const DANCE_WORDS = /\b(danc\w*|khoro|horo|celebrat\w*|festiv\w*|wedding|feast|music)\b/i;

export function isDancing(sim: VillageSimulation, body: { id: string; tileX: number; tileY: number; tileDim: number; moving: boolean; state?: string }): boolean {
  if (body.moving || body.state === 'speaking' || body.state === 'walking' || body.state === 'thinking') return false;
  const label = sim.runtimes.get(body.id)?.activityLabel ?? '';
  return DANCE_WORDS.test(label);
}
