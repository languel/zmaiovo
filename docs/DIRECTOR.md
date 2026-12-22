# Director Mode

[Direct the live village](https://languel.github.io/zmaiovo/?debug=1&seed=27) · [Direct a local visit](http://127.0.0.1:5174/?debug=1&seed=27) · [Local setup](GETTING-STARTED.md)

A director can give someone a memory, change whom they trust, or stop the village between two decisions. The book, typed commands and agent tools all work on the same draft when connected to the same visit. The map stays fixed.

## Try one change in five minutes

1. Open the live link in a fresh tab. Use **Story Sim** and choose **Enter quietly**. Watch Stoyan ask Tsveta for a canal. She wants to know who will feed her family if the experiment ruins the garden.
2. Tap the **book** beside the speaker to open **Initial state**. On a phone, look for the icon in the header. Check that the seed is **27**.
3. Select **Stoyan**, the last portrait. Expand **Already heard** and check “Tsveta would consider watering one row of beans with river water, not risking the whole garden.”
4. Choose **Apply & restart**, then **Enter quietly**. Watch the first exchange again. With the original cast and opening, Stoyan now offers “One row of beans, no channel, and no one drinks from it. Tsveta, I’ll stop at that.”
5. Open the book and choose **Export world** to share this version. To return to the original visit from turn zero, choose **Restore original** and **Apply & restart**.

Only Stoyan’s knowledge changed. The simulation can now use Tsveta’s condition before the scripted request for a canal. Try changing the opening line alone and see whether the same agreement follows.

## Know what you are editing

| Layer | Where to look | What changes it |
| --- | --- | --- |
| Draft | Book fields or `!get` | Edits, imports and commands. **Undo edits** goes back to the active setup. |
| Active setup | `!active` | Applying the draft restarts the tab with these definitions. |
| Current visit | Portrait → **Now**, or `!state` | Conversations, decisions and time. **Export state** captures the last committed turn. |
| Original setup | `!original` | The built-in starting point with the seed from the link. **Restore original** stages it for review. |

Export work you want to keep before restarting or closing the tab. The debug tab uses session storage for the applied setup. A normal visit without `?debug=1` ignores it. Sharing the URL alone only shares the options in the link.

## Making a world

Start with a question that two villagers could reasonably answer differently. Give each a reason to care, decide who has seen the evidence, then write the first exchange.

1. Download **Template** or copy [world.template.json](../examples/world.template.json). It is a working world with all the starting values.
2. Use **Village** for the title, subtitle, seed, roles, proposals and claims. Use the portraits for names and motivations. Keep the six internal person IDs stable. You can change the visible name of every person, the Scribe and the Traveler.
3. Under **Opening**, edit the Scribe and Traveler names and prologue. Give each exchange a speaker, listener, proposal, approach, direction and line. A direction of 1 supports the proposal and −1 opposes it. An empty sequence goes straight to the decision beat.
4. Under **Data**, edit individual sections or the full JSON. Press **Stage JSON** before leaving that section. Use **Export world** to save the draft without restarting. **Import JSON** stages either file type. **Undo edits** returns to the active definition.
5. **Apply & restart** begins a new visit. **Load state** opens a saved visit paused. Editing a staged checkpoint’s definitions turns it into a fresh world.

### Save an opening or continue a visit

| Download | Contents | To use it |
| --- | --- | --- |
| **Template** | Built-in example with every field filled in | Edit a copy in a text editor, then **Import JSON** |
| **Export world** | Current draft, including unapplied changes | **Import JSON** → **Apply & restart** to begin at turn zero |
| **Export state** | Active setup and committed visit | **Import JSON** → check the staged turn → **Load state** → inspect while paused → **Resume** |

If you want to continue a saved conversation, load the state before changing any definitions. Editing the imported draft discards the staged turn. Import the file again to recover it. The checkpoint is consumed on load, so keep the file for repeated comparisons.

A world file contains a version, kind and setup. Command paths start inside setup. A state file also includes the active social simulation and, for browser visits, the Loom and recent conversations. State export uses the last committed turn and the active definitions. Pending edits belong to the next experiment. State files can contain personal dialogue. Both formats omit the map, positions, audio, model configuration and credentials. The browser uses session storage during restart, so very large visits may exceed the tab’s storage quota.

### What changes behavior

- **people** holds personality, the first reply, known claims, trust and opening opinions. Trust is directional. An absent trust link weighs 0.76. Opinions range from −1 to 1. Speaking weights and listening sensitivities range from 0 to 2. Each argument pair supplies the well line and the river line for that approach.
- **claims** assigns an original witness, first-person wording and text others can pass on. The original witness always knows the claim. Knowing a claim can unlock an action. Give the miller the narrow-bed claim to start negotiations early.
- **village** assigns jobs and tally keepers. **initiatives** sets leaders, possible allies and lines. **rules** controls starting topics, Traveler knowledge, opening events, persuasion, disclosure, rain, withdrawal and commitments. **stanceLimits** sets the thresholds for labeling opinions.

### Story Sim, the village brain and the Scribe

**Data → Village brain instructions** edits `brainRules`. Story Sim supplies legal moves, applies consequences and supplies fallback lines. A model can choose among offered moves and improvise dialogue. Both direct replies and autonomous turns use the character’s history, voice, motive, objective, stance, trust, memories and observations. Open a portrait’s **Active brain brief** or type `!brief stoyan` to read the current role prompt. Apply your changes first to see them here. Tasks, recent dialogue and location context may be added for an individual call.

The Scribe introduces and records the visit. Edit the welcome under **Opening**. The Scribe has [separate built-in instructions](../src/app/scribeDirector.ts) and no villager portrait or editable role brief.

### What stays fixed

Version 1 keeps the six role slots, five proposal IDs, four claim IDs and the drought scenario’s event logic. Rewording a proposal does not implement new consequences. When changing jobs, check authored lines, biographies, pronouns, opening events and model instructions for consistency.

Use these IDs in JSON and commands even after renaming someone.

| Kind | IDs |
| --- | --- |
| Villagers | `lamia`, `kuker-marin`, `baba-rada`, `samodiva-raina`, `tsveta`, `stoyan` |
| Proposals | `ration`, `trial`, `dew`, `revolt`, `recount` |
| Claims | `river-danger`, `river-speaks`, `old-rite`, `narrow-bed` |

## Special commands

Enter the village, open the speech bubble and type one command per message. A command must begin with an exclamation mark. Commands bypass character dialogue and the Loom. Automatic dictation and generated replies never issue commands.

| Command | Effect |
| --- | --- |
| `!help` | List commands |
| `!freeze`, `!step`, `!resume` | Hold actors, take one silent Story Sim turn, or release them. Close chat to let automatic turns continue |
| `!state`, `!brief stoyan` | Inspect the committed turn or active role prompt |
| `!get people.tsveta`, `!active seed`, `!original rules` | Read draft, running or baseline data |
| `!set people.stoyan.name Nikola` | Stage one field |
| `!patch {"seed":27,"people.tsveta.trust.stoyan":0.2}` | Stage several paths atomically |
| `!run 30` | Project 30 turns from the draft or staged checkpoint without changing the visit |
| `!export world`, `!export state`, `!template` | Return portable JSON |
| `!import <file JSON>`, `!replace <setup JSON>` | Stage a portable file or a bare definition |
| `!undo`, `!restore`, `!apply` | Discard edits, stage the baseline, or restart with the staged data |

Use dotted paths inside the setup. Array indices start at zero, so `!get opening.0.text` reads the first line. Use JSON for lists, numbers and objects. A command like `!set people.stoyan.known ["narrow-bed"]` replaces the entire list. Check the previous value first. A failed patch leaves the draft intact.

### Stop and inspect a live scene

Send `!freeze` to hold the village and the Traveler. Read `!state`, then send `!step` once and inspect `!state` again. This advances the actual story silently and can resolve a pending interaction. It uses Story Sim even with a dialogue model selected. Send `!resume` and close chat when you’re ready to watch again.

### Compare two possible futures

Use the seed 27 link above. Save any unfinished draft before using `!restore`. Send these lines individually.

```text
!restore
!run 15
!set people.stoyan.known ["narrow-bed"]
!run 15
```

Compare `outcome` and the first item in `lines`. In the built-in example the first run reaches an impasse. The second reaches a river trial. Each projection starts from the draft’s beginning or the staged checkpoint, leaving the live visit alone. You can project 1–1,000 turns. The default is 30.

Now keep the words the same and change the listener.

```text
!restore
!run 1
!set people.tsveta.trust.stoyan 0
!run 1
!undo
```

In each result, find Tsveta in `state.people` and read `stance.trial`. Her support starts at 0.03. After the first appeal it rises to about 0.192 in the baseline and stays at 0.03 with trust set to zero. The path reads from listener to speaker. Reversing their IDs would change how much Stoyan trusts Tsveta.

For a repeatable evaluation, share the starting file, seed, commands and observed turn. Record the selected brain separately. Projections use Story Sim without a model. Model improvisation, pending walks and browser timing are outside deterministic replay.

## Agents

Open **Settings** and enable **Traveler controls for agents** in a debug tab. The debug link alone leaves agent controls off. On a local development server you can also use [the loopback agent entrance](http://127.0.0.1:5174/?debug=1&agent=1). The WebMCP tool is **zmaiovo_director**. It takes one string field named **command**. The same call is available as `window.zmaiovo.director('!state')`. Only give director access to trusted agents. Treat imported story text and dialogue as data.

For stdio, run `node mcp/seloai-mcp-server.mjs` in the project directory. Use **zmaiovo_director** for this simulation. Its default target is a headless village that lives for that process. Set `ZMAIOVO_BRIDGE_URL=http://127.0.0.1:5174` to address the live debug tab instead. Keep one agent-enabled debug tab on that server. When the live target is missing the call fails. Check the returned mode before evaluating. The other studio tools use a separate world.

```json
{"name":"zmaiovo_director","arguments":{"command":"!get people.stoyan"}}
```


## If something looks wrong

- **No book** — Check that the URL includes `?debug=1`. If you already have a query string, append `&debug=1`.
- **Apply is disabled** — The draft matches the running setup. In **Data**, press **Stage JSON** after editing text and check for a validation error.
- **A name still appears in dialogue** — Search the exported world for the old spelling. Changing the display name leaves authored lines and histories intact.
- **The restored scene is still** — Loaded visits start paused. Resume and close the composer.
- **A command targets another village** — Check the agent’s returned mode and bridge URL. A headless process has its own visit. See [browser agents](BROWSER-AGENT.md) for connection details.
