# Zmaiovo • The first jar

The well fills one jar by dawn. Who gets to decide what happens to it?

The village starts in equilibrium. Everyone has a reason to wait. A promise can change what someone else is prepared to do. When the next jar fills, the village has to decide again. People remember what they learned.

## Who depends on whom

| Role | What matters to them | Who can move them |
| --- | --- | --- |
| Lamia | Keeps the well and leaves a trickle. The sacrifice remains undefined. | She listens to Baba Rada more readily than Marin. She can allow a tally. |
| Kuker Marin | Wants the old rites back. Resists both Lamia and the miller. | He trusts Tsveta and listens for familiar fables and signs. |
| Baba Rada | Reads the village by ear. She can hear a jar return. | She trusts Tsveta. She or Tsveta can keep the count. |
| Samodiva Raina | Wants every household to catch rain and collect dew. Claims to speak for the water spirit. | She listens to Baba Rada. Her account carries different weight with Marin. |
| Tsveta | Needs water for dye and beans. Controls access to the garden. | A limited offer from Stoyan can win her consent. Following through earns trust. |
| Stoyan | Wants to cut a canal from the mill and end the tribute. | He trusts Tsveta. Hearing her limit lets him offer one jar. |

Cast links assign performers to these roles. Changing a performer preserves the role’s history and promises.

## What the engine tracks

- **Places and resources** include the well, river, mill and garden. The wheel demonstrates current. Drinking safety remains unknown.
- **Relationships** are directional. How much a listener trusts a speaker and how they respond to reason, hope, fable, bargain, rumor or omen affect persuasion.
- **Knowledge** belongs to individuals. A repeated account keeps its origin. Seeing wet soil gives Tsveta and Stoyan firsthand evidence. Others can hear the report.
- **Consent** is a public act. A favorable opinion alone cannot open the garden. A promise can be withdrawn before an agreement takes effect.
- **Time** advances through villager turns and successful traveler actions. Listening can be silent. An agreement lasts 36 turns. Knowledge and trust survive the next round within a visit.

## Shared objectives

Lamia and either tally keeper can agree to share the trickle. A notched stick appears beside the well. Tsveta feels less pressure to try the river. Twelve turns later Baba Rada hears the same chipped rim twice.

Stoyan can offer to water one row of beans once he hears Tsveta’s terms. Both must commit. Four turns after watering, the earth holds water and Tsveta ties a red thread. At eighteen turns she compares the beans. When the soil dries, the thread stays and consent must be renewed.

Raina can recruit a neighbour to spread linen and collect rain. A shower can supply the dye bath. A dry morning leaves the beans thirsty and makes a river trial more attractive. Marin can rally the square against tribute. He has no water plan. The protest makes Lamia less receptive to a tally and gives Tsveta a reason to try dew.

These initiatives last 24 turns once enacted. Asking Raina or Marin what they need can bring an idea back.

## Two houses, one handle

In Story Sim, choose **Ask Rada to count** and watch the well. When the chipped jar returns, the Traveler can **Tell Rada to send it back** or **Ask Tsveta who sent it**. The dance waits while the count is in dispute. Ask the Scribe “Whose jar was it?” before and after the recount to hear what the village has learned.

Rada recognizes the sound. Tsveta can walk the line and confirm that one carrier also brings water to a neighbour who cannot walk. Both women must commit to the recount. If the dispute expires without a witness, the notch stays unfinished.

Once the village learns that two households share a handle, later rounds count houses without replaying the original dispute. Lamia and a keeper still have to agree to each new tally. The same principle applies at the garden fence. The red thread records a previous watering, and Stoyan must ask Tsveta again before watering another time.

## Scene structure

The first six speeches have authored intentions. Story Sim uses the written lines. A loaded brain improvises from each intention. Each changes the listener’s stance using the same persuasion rules as an autonomous turn. Stoyan’s case for a canal makes Tsveta more open to a trial. Her question about feeding her family makes him hesitate. Their scores are distinct from their public promises.

The full jar brings the argument to a decision. Tsveta asks the Traveler to intervene. An earlier introduction between her and Stoyan can bypass this scene. Otherwise the Traveler has twenty seconds during automatic play. Silence leaves the next move to the village.

After the opening, the engine favors a reply from the listener on the same topic. An offer and its commitments take priority, and a first watering gets time to show its result. Autonomous appeals and relays cannot reuse a spoken line for 48 turns. Renewing a lapsed agreement requires a fresh argument. In automatic playback, quiet turns pass quickly.

## Psychohistory

Enter the village and tap **Network**. The three views share the same visit and inspected turn.

- **Network** opens first. Select a portrait to see that villager’s stance in the proposal backgrounds. Select a proposal to see each villager’s stance in their portrait ring. Green means for, brown means unsure and red means against. The strongest lines follow your selection. Other connections remain faint.
- **Sentiment** ranks proposals by supporters, breaking ties by fewer opponents. Each strip shows the distribution over time, with opposition above uncertainty and support below. Blank stretches mean the proposal was off the agenda. The counts and portraits beside each strip show the inspected turn. A supporter has not necessarily made a pledge.
- **Trust** shows how the selected villager regards each neighbour. A neighbour may feel differently in return. Blue dotted curves show trust and yellow ones show distrust. Thicker curves indicate higher scores. An asterisk marks the default score of 76. The optional `?debug=history` link opens this tab when you enter Psychohistory.

### Moving around

Drag the background to pan. Pinch or use the mouse wheel to zoom. Drag a portrait or proposal to pin it and double-click it to release it. **Frame all** is the corner glyph beside the tabs. It fits the graph while keeping pinned positions. To restart the story, use **Settings → Reset story**.

Scrub the timeline to inspect up to 240 recorded turns. The phase name follows the inspected turn. Tap **Latest** to return to the live edge. You can also tap a Sentiment strip to inspect a turn. Inspection leaves the simulation running. Use the village pause button to hold it still.

**Story pace** offers speeds up to 100×. Accelerated turns skip speech audio. Model inference takes additional time. Closing Psychohistory restores normal pacing.

See [The first jar](FIRST-JAR-WALKTHROUGH.md) for the original rehearsal plan.

A loaded on-device model handles the village, narration and direct replies. Remote services have an automatic turns checkbox because each turn can send several requests. The simulation keeps the authored prologue, decides who gets the floor and enforces consent and timing. When a speaker has several eligible moves the brain chooses from a shortlist. The speaker gets the [world rules](../src/app/social/brain.ts), their objective, trust, beliefs and recent exchanges. The Scribe receives the record and guidance on water decisions. Psychohistory marks failed or rejected lines that fall back to Story Sim. Generated dialogue alone cannot create a binding agreement.

See [roles and claims](../src/app/social/cast.ts), [the opening](../src/app/social/scene.ts), [turn rules](../src/app/social/simulation.ts) and [paired runs](../src/app/social/simulation.test.ts).
