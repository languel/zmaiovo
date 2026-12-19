import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL_SETTINGS } from '../../data/defaultData';
import { createSilentMind } from '../../headless/silentMind';
import { findWorldPack } from '../../world/packs';
import { VillageSimulation } from '../simulation';
import { EAVESDROP_WHOLE_MAP_RADIUS } from '../spatialMix';

function village(radius = EAVESDROP_WHOLE_MAP_RADIUS) {
  const pack = findWorldPack('balkan-myth')!.build();
  const mind = createSilentMind();
  const sim = new VillageSimulation(pack.map, pack.cast!, [], {
    ...DEFAULT_MODEL_SETTINGS, autoConverse: false, narratorEnabled: false,
    proximityRadiusTiles: radius,
  }, { mind, world: pack.context, timers: 'sim' });
  sim.storySet = true;
  return { sim, mind, cast: pack.cast!.map(c => c.id) };
}

async function advance(sim: VillageSimulation, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) {
    sim.stepFrame(0.1);
    await Promise.resolve();
  }
}

describe('All listening mode', () => {
  it('allows only one ambient exchange and gives a waiting visitor the next pause', async () => {
    const { sim, mind, cast: [a, b, c, d] } = village();
    const voices: string[] = [];
    let finishVoice!: () => void;
    mind.generateVillagerReply = async () => ({ text: 'Did you see the well?', source: 'story-sim', durationMs: 0 });
    mind.speakLine = async (_, speaker, _settings, resolveMix) => {
      voices.push(speaker.id);
      expect(resolveMix?.().inRange).toBe(true);
      if (voices.length === 1) await new Promise<void>((resolve) => { finishVoice = resolve; });
    };

    const first = sim.runConversationBetween(a, b);
    const overlap = await sim.runConversationBetween(c, d);
    expect(overlap).toBeUndefined();
    await advance(sim, 2);
    expect(voices).toEqual([a]);

    const visitor = sim.withVisitorSpeechFloor(async () => {
      expect(sim.conversations.every((conv) => !conv.active)).toBe(true);
      voices.push('visitor');
    });
    await advance(sim, 2);
    expect(voices).toEqual([a]);

    finishVoice();
    await advance(sim, 30);
    expect((await first)?.messages.filter((m) => m.kind === 'speech')).toHaveLength(1);
    await visitor;
    expect(voices).toEqual([a, 'visitor']);
    const next = sim.runConversationBetween(c, d);
    await advance(sim, 50);
    expect(await next).toBeDefined();
    expect(voices).toContain(c);
  });

  it('keeps overlapping local encounters possible in the smaller-radius research mode', async () => {
    const { sim, mind, cast: [a, b, c, d] } = village(9);
    mind.generateVillagerReply = async () => ({ text: 'The bucket is empty.', source: 'story-sim', durationMs: 0 });
    const first = sim.runConversationBetween(a, b);
    const second = sim.runConversationBetween(c, d);
    expect(sim.conversations.filter((conv) => conv.active)).toHaveLength(2);
    await advance(sim, 60);
    expect(await first).toBeDefined();
    expect(await second).toBeDefined();
  });
});
