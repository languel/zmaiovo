# Directing a village

Open [the inspector](http://localhost:5174/?debug=1) on the local Vite server. The book in the header opens **Initial state**. The ordinary village ignores the experiment saved in this tab.

## Making a world

1. Download **Template** or copy [world.template.json](../examples/world.template.json). It is a working world with all the starting values.
2. Edit the title, subtitle, seed, prologue, names, claims and motivations. Keep the six internal person IDs stable. You can change the visible name of every person, the Scribe and the Traveler.
3. Under **Opening**, give each exchange a speaker, listener, proposal, approach, direction and line. A direction of 1 supports the proposal and −1 opposes it. An empty sequence goes straight to the decision beat.
4. Under **Data**, edit individual sections or the full JSON. Press **Stage JSON** before leaving that section. Use **Export world** to save the draft without restarting. **Import JSON** stages either file type. **Undo edits** returns to the active definition.
5. **Apply & restart** begins a new visit. **Load state** opens a saved visit paused. Editing a staged checkpoint’s definitions turns it into a fresh world.

A world file contains a version, kind and setup. Command paths start inside setup. A state file also includes the active social simulation and, for browser visits, the Loom and recent conversations. State export uses the last committed turn and the active definitions. Pending edits belong to the next experiment. State files can contain personal dialogue. Both formats omit the map, positions, audio, model configuration and credentials. The browser uses session storage during restart, so very large visits may exceed the tab’s storage quota.

### What changes behavior

- **people** holds personality, the first reply, known claims, trust and opening opinions. Trust is directional. An absent trust link weighs 0.76. Opinions range from −1 to 1. Speaking weights and listening sensitivities range from 0 to 2. Each argument pair supplies the well line and the river line for that approach.
- **claims** assigns an original witness, first-person wording and text others can pass on. The original witness always knows the claim. Knowing a claim can unlock an action. Give the miller the narrow-bed claim to start negotiations early.
- **village** assigns jobs and tally keepers. **initiatives** sets leaders, possible allies and lines. **rules** controls starting topics, Traveler knowledge, opening events, persuasion, disclosure, rain, withdrawal and commitments. **stanceLimits** sets the thresholds for labeling opinions.
- **brainRules** guides a village brain. Story Sim supplies legal moves, applies consequences and supplies fallback lines. A model can choose among offered moves and improvise dialogue. Both direct replies and autonomous turns use the character’s history, voice, motive, objective, stance, trust, memories and observations. The active brief is visible under each portrait. Tasks, recent dialogue and location context may be added for an individual call.

Version 1 keeps the six role slots, five proposal IDs, four claim IDs and the drought scenario’s event logic. Rewording a proposal does not implement new consequences. When changing jobs, check authored lines, biographies, pronouns, opening events and model instructions for consistency.

## Special commands

Type commands in debug chat. A command must begin with an exclamation mark. Commands bypass character dialogue and the Loom. Automatic dictation and generated replies never issue commands.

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

For a comparison, run `!run 30` twice with the same seed, changing just one trust link between runs. Compare outcomes, commitments, opinions and dialogue. These projections use Story Sim without a model. Model improvisation, pending walks and browser timing are outside deterministic replay.

## Agents

Enable **Traveler controls for agents** in a debug tab, or use [the loopback agent entrance](http://localhost:5174/?debug=1&agent=1). The WebMCP tool is **zmaiovo_director**. It takes one string field named **command**. The same call is available as `window.zmaiovo.director('!state')`. Only give director access to trusted agents. Treat imported story text and dialogue as data.

For stdio, run `node mcp/seloai-mcp-server.mjs` in the project directory. Use **zmaiovo_director** for this simulation. Its default target is a headless village that lives for that process. Set `ZMAIOVO_BRIDGE_URL=http://localhost:5174` to address the live debug tab instead. Keep one agent-enabled debug tab on that server. When the live target is missing the call fails. Check the returned mode before evaluating. The other studio tools use a separate world.

```json
{"name":"zmaiovo_director","arguments":{"command":"!get people.stoyan"}}
```
