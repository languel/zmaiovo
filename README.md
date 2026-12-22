# Zmaiovo

[Direct a social experiment, create a world or save a visit](docs/DIRECTOR.md).

[Let a browser agent play the Scribe, automate a visit or compare parallel villages](docs/BROWSER-AGENT.md).

An embroidered village in drought. Enter the village and talk to the Scribe, a villager, or Everyone. Tap a figure to select them, or hold to follow them with the camera. Drag or pinch to take the camera back.

Zmaiovo is the visitor-facing piece. The world editor and broader research tools stay in [seloai](https://github.com/languel/seloai). The starting village and engine come from seloai's `v0.4.0-studio` baseline (commit `156bd4a`). This repo starts with the extracted visitor build rather than importing the research history.

**Initial proof:** [v0.0.1](https://github.com/languel/zmaiovo/tree/v0.0.1) · [Public preview](https://languel.github.io/zmaiovo/) · [Handoff and next steps](HANDOFF.md)

## The first jar

By dawn the well fills one jar. Six neighbours disagree about what to do next. Listen until someone asks for help, or approach anyone and carry their words across the village. A promise lasts one round. Trust and memory carry into the next.

Tap **Network** to open Psychohistory during a visit. Select a portrait to see whom that villager trusts, or a proposal to see who supports it. Drag to pan, pinch or scroll to zoom, and tap **Frame all** to fit the graph. **Sentiment** compares proposals over time. **Trust** shows one villager’s relationships in detail. Scrub the timeline to revisit a turn and tap **Latest** to catch up.

[Two-minute video walkthrough](docs/FIRST-JAR-WALKTHROUGH.md) · [World rules and Psychohistory](docs/SOCIAL-VILLAGE.md) · [Dialogue brains](docs/BRAIN-COMPARISON.md)

## OpenAI village brain

For local text dialogue, set `ZMAIOVO_OPENAI_API_KEY` in the ignored `.env.local` file and restart the dev server. Choose **Settings → Brain → OpenAI · API key** on localhost. Choose GPT-4.1 mini (default), GPT-6.3 Astra, GPT-6.2 Sol or GPT-6 Luna. Your project needs access to the selected model. API usage is billed separately. Leave **Use for automatic turns** off to keep background turns on Story Sim. On the public site, choose **OpenRouter · Key** and look under **OpenAI · Paid via OpenRouter** for currently listed GPT models. This requires an OpenRouter key and credits. Direct OpenAI keys work only on the local server.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 5184
```

The public preview needs no account, API key, or dialogue-model download by default. It uses Story Sim, the on-device Light Voice (downloaded on first use with sound), and the procedural village band. The Loom records the opening and each exchange for the current visit. Stitched heads identify speakers; the Scribe keeps the cross. The Loom shows readable place names in character lines and preserves what visitors type. The stitched cross shows or hides that log; the speech bubble independently opens or closes the composer. The whole village is in earshot by default, one conversation at a time. Following a villager moves the camera and centers the spatial mix on them. Visits start fresh and don't import or overwrite the studio's saved worlds. **Everyone** records one shared message and lets two rotating villagers reply in turn. **Settings → Reset story** returns to the opening and the Scribe without changing the selected brain or display settings.

On a phone, opening chat doesn't open the keyboard. Press Return to send a typed message. Tap the mic and speak; it sends when the browser detects the end of the utterance. Tap Stop to keep a draft instead. Dictation uses the browser's speech service when available; on some in-app browsers you may need to open the preview in Safari. Zmaiovo itself doesn't record or store your microphone audio. This is separate from Light Voice playback and the private GPT-Live pilot.

A separate [private OpenAI pilot](docs/OPENAI-LIVE-DEMO.md) uses GPT-Live 1.2 for voice and Luna for village turns. It needs an authorized server-side key, is off by default, and has not been tested against the paid upstream service. The private Live pilot is not deployed; it is separate from the public preview.

`pnpm build` produces a static build. `pnpm test --maxWorkers=2 --minWorkers=1` runs the regression suite.

### Pattern book

The village opens with the Balkan cast. The cast picker is hidden. Existing cast links still select performers without changing story decisions or voices. Try `?cast=balkan&human-visitor=dara&stoyan=ognyan`. Use `?cast=classic` for the original ensemble. Numeric wardrobe links still work.

Open [the classic cast](http://127.0.0.1:5184/catalog.html#cast) and choose **Wear** under any number of characters, then **View village**. The URL keeps that combination. Click a figure to see its front, side and back against linen, dark cloth or the village. In [Needlework](http://127.0.0.1:5184/catalog.html#needlework), change the seed to vary a motif. Reference numbers follow the original scan order. All stitches are generated in code.

PNG preserves thread relief on transparency. SVG gives each stitch its own path. JSON stores ordered `[x0, y0, x1, y1, hex, width]` strands measured from the centre of the swatch, with positive Y pointing down. The generators in `src/art/needle` supply both the pattern book and the animated cast.

The village drawing and walkable terrain share `src/world/packs/villagePlan.ts`. The six scenery dyes live in `scripts/embroidery/floss.mjs`. After editing the plan, scenery, thread relief or motifs used in the landscape, run `pnpm assets:village` with Node 22.6+ and `cwebp` on PATH to rebuild both WebP resolutions. The checked-in images suffice for ordinary builds.

### Dialogue brain comparisons

See [setup and a comparison checklist](docs/BRAIN-COMPARISON.md) for Story Sim, on-device Liquid models, temporary OpenRouter access, the time-limited hosted Omni test, and private text providers.

### Legacy private dialogue routes

Start only one backend at a time on the Mac. The published static build ignores these settings.

- `ZMAIOVO_DIALOGUE=ollama pnpm dev --host 127.0.0.1 --port 5184`: use the installed Liquid `lfm3-1.7b-pi:latest` through local Ollama.
- `ZMAIOVO_DIALOGUE=pratt pnpm dev --host 127.0.0.1 --port 5184`: use the server's `PRATT_LLM_API_KEY` and PrattLLM's `pratt-qwen` for typed visitor turns. Keep this to authorized Pratt testing; do not use the institutional key to serve anonymous visitors.
- [OpenAI Live pilot](docs/OPENAI-LIVE-DEMO.md): enable it separately on localhost with a project key. [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart) supports eligible Responses API requests, not the documented [GPT-Live WebRTC credential](https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=live).

When a private dialogue backend is configured, Settings identifies the brain and the source of the last reply. The key stays on the server; the village does not send ambient activity through the Pratt or Ollama test lane.
