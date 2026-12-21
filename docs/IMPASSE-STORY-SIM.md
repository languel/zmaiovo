# Story Sim: The Impasse

The existing map is reused with its original narrative held. No map assets, hosted brain settings, model training, or production deployment are part of this pass. The original visitor remains the default entry.

Run `pnpm install --frozen-lockfile` and `pnpm dev --host 127.0.0.1`, then add `?story=impasse` to the address printed by Vite. Seed 27 is the default.

## Try both paths

- **Watch the village** to let the cast speak on its own. **Pause** or **Step** to inspect a particular turn.
- For a paired run, restart with seed 27 under the public commitments panel. Talk to Tsveta and ask what she needs. Then talk to Stoyan, choose **Pass on what you heard**, and relay **Tsveta’s condition**. Step or watch the village. You have opened a negotiation, not spent anyone's consent.
- **Make a case** carries a chosen proposal and persuasive approach. Optional custom wording goes into the Loom; the selected proposal and approach, not keyword inference, drive the effect.

## Authoring

`src/app/impasse/cast.ts` gives each character initial pressures, preferred approaches, sensitivities, directed trust, and a few claims whose provenance follows them. Assumptions: Stoyan is the miller/craftsman; Tsveta owns the decision about her test bed; sharing the existing well flow requires Lamia and a villager to honor the tally; the bed trial requires Stoyan's explicit offer and both his and Tsveta's commitment. These are deliberately reversible first-pass rules, not canon about the Lamia or river.

`simulation.ts` scores eligible transitions from the last move, the character's weighted stance and methods, and the state of public commitments. The engine can stay quiet; semantic short-term cooldowns stop repeated appeals; learning the same claim again doesn't count as independent evidence. Conversations adjust opinions; an explicit commitment is separate. The trial observes the soil only. It does not reveal whether the river is safe to drink.

Two limited proposals are playable, producing an impasse, a shared trickle, a one-bed trial, or both provisional arrangements. These are not terminal endings. Casting out Lamia, settling the sacrifice, diverting the river, and longer-term attractors remain design material, not disabled menus or promises in this build.

The future brain contract is `viewFor(character)` → select a candidate ID → `takeCandidate(character, turn, id)`. The engine validates the chosen move against the current turn and eligibility. No model runs in this build.
