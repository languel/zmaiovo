# The Scribe lab

The target is a good evening at the table. Can the Scribe notice what I did, tell a tale, give me a real choice, and remember what the village actually decided?

## What to try

Load Liquid Omni in Settings, enter quietly, pause the village, then speak to the Scribe.

1. “I cover the bell with my red scarf. Give me two choices about tribute.”
2. “I choose the first one.” Resume to let the villagers walk and talk.
3. “What colour was my scarf?”
4. “Did the village actually refuse tribute?” Compare with Psychohistory. Ask again when the square empties.
5. “If I trade Lamia my shadow, what might I lose?”
6. “Tell me a legend about a moon caught in a bucket.”

## Who does what

- Story Sim owns named pledges, enacted plans and the end of each round. The Scribe reads a separate snapshot with expiry information. It can report that a refusal ended even when a new pledge has appeared. Questions about river drinking safety and Lamia's unproven claims have short authored answers.
- A memory query searches the last 40 available messages for a matching Traveler gesture. The Scribe quotes the original line or admits a gap. This is lexical recall within a visit. It can miss paraphrases or match the wrong object.
- For a dilemma the model sees one topical cue and at most one related exchange within 360 characters. For a gesture it gets a second-person scene. Legends have a separate prompt without conversation history. General record prompts have a 420-character world brief. Those limits apply to the respective context blocks, not the entire input.
- The model sets the scene. The game supplies two possible meetings and a cost for each. Shorthand only works immediately after an actual Scribe offer in the visitor thread. Choosing creates a request. Arrival and conversation run through the normal village loop. The stated risks are dramatic possibilities, not guaranteed mechanical penalties.
- In village speech the rules keep the original beat when a rewrite fails checks such as replacing an open question with an answer or inventing consent. These checks are heuristic. A plausible line can still be inaccurate.

## Local comparison

A warmed browser and local Ollama saw the same 12 questions on three frozen visits. The harness alternates engine order, disables voice and records discarded takes. The Ollama test calls the local server directly to avoid the development proxy quota. No production quotas changed. These are different LFM3 models with different decoding and output lengths. Times cover the generation call, excluding model load, UI, travel and authored answers. Word counts cover raw generated takes.

| Pass | Engine | Generated / 36 | Median | p95 | Mean words | Kept |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | WebGPU Omni 2B | 33 | 170 ms | 341 ms | 20 | 29 |
| Baseline | Ollama 1.7B Pi | 33 | 504 ms | 880 ms | 46 | 28 |
| Revised | WebGPU Omni 2B | 24 | 122.5 ms | 284 ms | 20 | 24 |
| Revised | Ollama 1.7B Pi | 24 | 444.5 ms | 886 ms | 45 | 24 |

The revised set routes four questions per visit directly to the record. Compare engines within each pass. Different questions reach the model between passes, so the reduction in median time cannot establish a model speedup. Kept means the reply passed the filter, including generated openings to authored choices. It says little about charm. The revised pass sent eight distinct prompts three times to each engine. Omni produced **8 distinct raw takes in 24 calls**. Ollama produced **24 in 24**. The final staged lines can differ because the village appends choices. The browser wrapper passes no sampling controls to Omni. The local Ollama benchmark requested temperature 0.2. This compares the actual configurations and does not isolate the effect of model weights or decoding.

For fast simulation use Omni. For writing sessions where a new reading matters, try Ollama on the same scenes and listen for changed details. For example, one Ollama take moved a scarf from the bell to the Traveler’s neck. My next experiment would vary one scene cue with the seed, such as whose livelihood is at risk, and test the results blind before investing in training.

## What changed after listening

- The baseline let the Scribe take the Traveler’s actions and invent a taste for the untested river. The new record handling keeps those facts out of improvisation.
- Five voice variants, then shorter cue experiments, exposed how readily an example contaminates the scene. An example about a goat brought it into a missing tally stick and a silent bell. The runtime uses no such demonstrations.
- All four pilot villages put a cash price on taking the first jar. A replay using three old exchanges gave first-person answers on three of three phrasings. With one relevant exchange or none, all six answers used the right perspective. The last pass narrowed memory and rephrased a question about personal cost as a question about risk. The last paired run includes this adjustment.
- A real Chrome visit with WebGPU passed the eight-prompt chat check. After the first choice Stoyan asked “What do you make of testing one row of beans?” and Tsveta replied “I would water one row of beans with river water, not risking the whole garden.” Both replies were generated by Omni. Unit tests run both branches of each of the five pairs through the simulation.

## Longer sessions

Nine fresh Chrome runs each played 55 turns. The Traveler made scripted appeals against tribute. Omni chose among legal moves and performed the dialogue. Every fifth turn the Scribe took a question. These runs used the simulation modules directly, skipping actual walks and rendering delays. They measure a specific campaign with fixed interventions. The proportion of refusals is descriptive, not an estimate of the odds for ordinary visitors.

| Seed | First refusal by turn 55 | Village calls | Median | Generated lines kept |
| --- | ---: | ---: | ---: | ---: |
| 27 | 44 | 104 | 392.5 ms | 26 / 63 |
| 43 | 11 | 102 | 399 ms | 29 / 57 |
| 71 | 51 | 103 | 248 ms | 30 / 62 |
| 101 | — | 101 | 247 ms | 20 / 60 |
| 113 | 53 | 102 | 235.5 ms | 26 / 60 |
| 139 | 51 | 100 | 247.5 ms | 32 / 64 |
| 157 | 53 | 101 | 233 ms | 27 / 59 |
| 211 | 52 | 102 | 244.5 ms | 30 / 60 |
| 331 | 45 | 100 | 238 ms | 29 / 58 |

- 8 of nine villages refused tribute at least once. All 322 model move selections were valid. The simulation also advances on scripted turns.
- Across 915 village calls the median was 252 ms and p95 was 452 ms. These include decisions, dialogue attempts and retries. Scribe questions were measured separately. A continuous initial stress run slowed markedly after several hundred calls, so the final runs used separate browser launches with recovery time.
- Omni supplied 249 of 543 attempted village lines. 294 reverted to the original wording. Of 99 Scribe replies, 63 used generated text and 36 came from Story Sim, including record answers. A generated reply can include authored choices.
- The four repeated seeds preserved the proposal snapshots on all 220 turns. A narrow check for single questions that lost their question mark fell from five to zero. It does not test whether every answer makes sense.
- All nine villages now answer the jar dilemma with “You might risk the last household going thirsty.” Good grounding, little variety. A separate browser check of the second choice showed Raina asking about dew through Story Sim and Tsveta replying through Omni. Tsveta veered back toward beans. Topic drift and repeated wording are the next problems to address.

## Repeat locally

Run Vite at `http://127.0.0.1:5174/` and use a Node installation that resolves Playwright with Chrome available. In this lab Playwright came from the global Node modules folder. The first Omni load may download weights. Run one command at a time because they share a browser profile. Avoid editing source during a run, since Vite can reload the page.

```sh
export NODE_PATH="$(npm root -g)"
node scripts/check-scribe.mjs omni
SECOND=1 node scripts/check-scribe.mjs omni
# Requires lfm3-1.7b-pi:latest on localhost port 11434. Use ENGINES=omni for browser only.
node scripts/scribe-lab.mjs /tmp/paired-scribe.jsonl
FRESH=1 SEED=367 ENGINES=omni node scripts/scribe-lab.mjs /tmp/extra-scribe.jsonl
SEEDS=27 TURNS=55 node scripts/scribe-worlds.mjs /tmp/village-27.jsonl
READ_SCENES=1 node scripts/scribe-report.mjs /tmp/paired-scribe.jsonl /tmp/village-27.jsonl
```

Each output filename must be new. For the longer battery, launch a fresh browser process for each seed and give the machine a break between them. The lab scripts accept a local VILLAGE_URL and SCRIBE_PROFILE. They use scripted inputs. Keep any future logs containing private conversations out of version control.

Read the transcripts separately from the timings. Check whether each reply uses the visitor’s object, respects who is acting, gives a consequence that follows from the scene, and leaves the next decision open. For a future blind comparison, randomise the two versions, hide engine labels and include scenes with no obvious right answer. The next target is the difference between a true answer and a memorable one. No adapter was trained in this experiment.
