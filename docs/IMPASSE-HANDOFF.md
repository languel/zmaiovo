# Zmaiovo handoff: The Impasse

## Session recap: what we’re making

**A playable Balkan gothic, not a quest tree.** Zmaiovo is a village under water pressure, in the vein of Balkan folklore and Elin Pelin’s fables. The visitor can watch it like a play or enter as the Traveler and change who hears, believes, or commits to something. The earlier *krapphour* staging in Source was an analogy for a play inside a game engine, not a project dependency. The Worlds challenge prompted the conversation, but the decision was to develop the story before submitting anything.

**The loop is the form.** Think of returning to the well after overhearing a conversation at a house or visiting the mill. The place is the same; promises, witnesses, scarcity and suspicions are not. A loop doesn’t reset anything. *Орел и рак и щука* gives the starting mechanics: everyone pulls, the cart doesn’t move. We borrowed the stalemate, not a one-to-one casting or a moral verdict: *Кой крив, кой прав — не знам.*

### Opening canon and competing accounts

- The villagers want water and prosperity, but differ over what kind of village they want to preserve or make. The well is down to a **trickle**, not dry. The **Lamia** keeps it and demands an ambiguous sacrifice. She says the river is dangerous and that only she can bless it and protect the village from стихии such as hail and storms. Whether she does, what she protects, and what counts as sacrifice are open.
- **Kuker Marin** sees Lamia as the kind of spirit he ought to ward off. He wants the ways from *before* her, not merely the current arrangement; he distrusts the miller’s changes too. **Baba Rada**, a blind prophet, notices material details others miss and reads dark signs into them. A good observation can coexist with a doubtful interpretation.
- **Tsveta**, the weaver/embroiderer (везачка), needs water for dyeing thread and tending her gardens. Her material stake doesn’t fix her allegiance. **The miller/craftsman** wants river irrigation; it could help the village and give him leverage over it. The prototype uses existing character **Stoyan** for this role, a reversible assumption. **Samodiva Raina** claims to speak with the water spirit; hearing it is different from speaking for it.
- Keep the **well**, **river**, and a possible **Rusalka/avatar** distinct. The river is a force for life and change, potentially irrigation and prosperity or flood, curse, poison, even unsettling plenty (manna). These are possibilities, not opening facts. The **Halla** is an offstage threat, not an active villain.

### How the village thinks

Author the ontology before scenes: motives, backstory, directed relationships, material dependencies, rival claims and limits on agreements. Distinguish **what happened**, **who saw it**, **what someone believes**, **what they say in public**, and **what they promise to do**. Rumor, superstition/omens, reason, hope, fables and bargaining are tools anyone might use. A rumor can be true without being corroborated; a fable can change someone’s willingness to act without changing their view of the river.

Each character has a weighted graph coupled to the others through village state. A character can stay in their stance without saying the same thing again: cool down recently used moves and permit silence. The current state includes commitments, remembered evidence and recent activity so history matters without a scripted branch. Villagers try to sway each other without the Traveler. A conversation can make a proposal thinkable, but agreement is **action-specific** and needs the people who can carry it out or bear the risk. Kuker might agree to witness a trial without endorsing it. A blanket majority or the Traveler alone doesn’t unlock the world.

Story Sim samples the moves with authored fragments. A later LFM or Astra layer could play each character from their limited view and choose a valid move; the engine, not the model’s prose, changes state. No model or training for this pass. The next step is to play and tune the text sim before changing the map or adding model work.

### Candidate attractors, not endings

1. **The cart stays put:** people keep pulling against one another and the village changes by attrition.
2. **Lamia’s bargain:** an accepted interpretation of the sacrifice and returning water reinforce the pact, even if causation is disputed.
3. **The old ways return:** Kuker’s coalition throws off Lamia’s rule; the next storm remains open to interpretation.
4. **The miller’s village:** irrigation works and dependence shifts from the well to the people who control the channels.
5. **The two waters:** the well and river coexist through recurring, uneasy bargaining, not a tidy resolution.
6. **The village after the river:** a flood, curse or even manna reorganizes what the village values. The event is a shock; the new order is the attractor.

These are recognizable, self-reinforcing patterns, not branches the engine chooses or permanent endings. The prototype only executes the tally and a reversible one-bed trial, not these full outcomes.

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
