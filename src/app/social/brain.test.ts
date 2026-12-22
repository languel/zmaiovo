import { describe, expect, it } from 'vitest';
import { SocialVillage } from './simulation';
import { perform, villageRules } from './brain';

describe('village brain', () => {
  it('improvises from the speaker’s role without changing the social result', async () => {
    const sim = new SocialVillage(27);
    sim.step();
    const before = JSON.stringify(sim.trace);
    let prompt = '';
    await perform(sim, 2, async (system, task) => {
      prompt = system + task;
      return 'Tsveta, let me show you where the millrace could feed your beans.';
    }, 'Omni');
    expect(prompt).toContain(villageRules);
    expect(prompt).toContain('You play Stoyan');
    expect(prompt).toContain('canal');
    expect(sim.lines[2].brain).toBe('Omni');
    expect(JSON.stringify(sim.trace)).toBe(before);
    expect(sim.viewFor('tsveta').scene.at(-1)?.text).toContain('millrace');
  });

  it('keeps human speech intact and marks model failure', async () => {
    const sim = new SocialVillage(27);
    sim.talk({type:'ask', target:'tsveta', text:'What do you need?'});
    await perform(sim, 2, async () => { throw new Error(); }, 'Omni');
    expect(sim.lines[2].text).toBe('What do you need?');
    expect(sim.lines[3].brain).toContain('unavailable');
  });

  it('retries a missed intention locally and keeps the invented line out of the record', async () => {
    const village = new SocialVillage(27);
    village.step();
    const attempts = ['I built a temple this morning.', 'Will you give the millrace a chance, Tsveta?'];
    await perform(village, 2, async () => attempts.shift()!, 'Omni', () => 'lfm3-omni', true);
    expect(village.lines[2].source).toBe('lfm3-omni');
    expect(village.lines[2].text).toContain('millrace');
    expect(village.lines.some(l=>l.text.includes('temple'))).toBe(false);
  });

  it('keeps both narration and an appeal to the Traveler on the chosen brain', async () => {
    const village = new SocialVillage(27);
    for (let i=0; i<6; i++) village.step();
    const start = village.lines.length;
    village.step();
    await perform(village, start, async system => system.includes('You are the Scribe')
      ? 'The jar fills and its handle splits.' : 'Traveler, whose plan shall we try first?', 'Omni');
    expect(village.lines.slice(start).map(l=>l.brain)).toEqual(['Omni','Omni']);
    expect(village.waitingForTraveler).toBe(true);
  });

  it('offers legal moves and advances once for an invalid choice', async () => {
    const sim = new SocialVillage(27);
    let offered = 0;
    for (let i=0; i<30; i++) {
      await sim.step(async (_, options) => { offered += options.length; return 90; });
      expect(sim.turn).toBe(i+1);
    }
    expect(offered).toBeGreaterThan(0);
  });
});

it('keeps questions open and prevents invented promises or a changed count', async () => {
  const { keepsBeat } = await import('./brain');
  expect(keepsBeat('When the bells fall quiet, who fills the jars?', 'Samodiva fills the jars.')).toBe(false);
  expect(keepsBeat('When the bells fall quiet, who fills the jars?', 'Who brings water when the ringing stops?')).toBe(true);
  expect(keepsBeat('You don’t have my word yet.', 'I promise to help.')).toBe(false);
  expect(keepsBeat('Two houses. One handle.', 'One house. One jar.')).toBe(false);
  expect(keepsBeat('I’ll bring the jar.', 'I will carry the jar yourself.')).toBe(false);
  expect(keepsBeat('The soil held water.', 'The river is safe to drink.')).toBe(false);
});
