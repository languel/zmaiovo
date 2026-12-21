# Zmaiovo handoff: The Impasse

## Pick up on the Mac

- Branch: `codex/village-impasse`; first playable commit: `d8abd9c`.
- Baseline tag: `pre-village-impasse-2026-12-20` at `8090ac1`, the Mac’s pre-Impasse state. The separate checkout leaves the original checkout and production `main` alone. Nothing has been deployed.
- The separate Mac checkout is `~/dev/zmaiovo-impasse`. To pull this handoff into that checkout, run `git -C ~/dev/zmaiovo-impasse pull --ff-only`. If you made local changes, inspect them first.
- If the Mac preview is still running, open <http://127.0.0.1:4178/?story=impasse&seed=27>. That address is local to the Mac, not the phone. If it stopped, run the following in the separate checkout:

```sh
cd ~/dev/zmaiovo-impasse
pnpm dev --host 127.0.0.1 --port 4178 --strictPort
```

Open the same URL. If dependencies are missing in a fresh clone, run `pnpm install --frozen-lockfile` first. Keep the terminal open while using the dev server.

## What to try

1. Choose **Watch the village**. Pause and step if you want to track each turn.
2. Open **Public commitments & replay**, restart at seed **27**, and choose **Talk**.
3. Ask **Tsveta** what she needs. Then choose **Stoyan → Pass on what you heard → Tsveta’s condition**, and say it.
4. Watch or step. Passing on the condition unlocks a narrower proposal; it doesn’t grant anyone’s consent. In the paired test, the unattended run was still at an impasse at turn 18, and the intervention run had begun the one-bed trial. The Loom records the test, not a verdict about the river’s safety.

## What’s built, and what isn’t

- This is a **text-only first pass**. No sound is expected in The Impasse: no narrator, NPC speech, music, or ambient sound in this mode. It reuses the map, not the old narrative or audio playback. **Original visit** links back to the existing experience with its own sound controls.
- Six villagers have weighted choices and directed trust. Evidence, claims and commitments are separate. A quiet turn is a valid transition; recent topics and repeated provenance are tracked to reduce loops. Only the two pilot proposals are playable: ration the trickle and try river water on one bed.
- Future model hooks accept eligible move IDs, not arbitrary edits to the village. No model is connected, no training has been done, and the map is unchanged. The sacrifice, the Lamia’s protection, and river safety stay unresolved. The longer-term attractors are still design material.
- Main entry points: `src/app/impasse/cast.ts` (people and claims), `src/app/impasse/simulation.ts` (turns and commitments), `src/components/ImpasseApp.tsx` (map and Loom). See [Story Sim notes](./IMPASSE-STORY-SIM.md) for the authoring rules.
- Verified: 447 tests passed, 2 optional live-model tests skipped; production build passed; the paired run and return to Original visit were smoke-tested in desktop Chrome and WebKit at iPhone size.

## Next good pass

Play a few seeds and tune whether the villagers are changing their minds too fast, getting stuck for credible reasons, or repeating themselves. If sound would help judge the pacing, start with an opt-in toggle that speaks the **new Loom lines** using the existing Light Voice machinery. Keep the old scripted narrator off and keep the sim state independent of playback. An ambient-only toggle can be separate. Leave map and model changes out of that pass unless you decide otherwise.
