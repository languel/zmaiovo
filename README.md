# Zmaiovo

An embroidered village in drought. Enter the village, choose a villager, and see what your exchange leaves in the Loom. Tap a figure to talk, or hold to follow them with the camera. Drag or pinch to take the camera back.

Zmaiovo is the visitor-facing piece. The editor, model controls and research work stay in [seloai](https://github.com/languel/seloai). The starting village and engine come from seloai's `v0.4.0-studio` baseline (commit `156bd4a`). This repo starts with the extracted visitor build rather than importing the research history.

**Initial proof:** [v0.0.1](https://github.com/languel/zmaiovo/tree/v0.0.1) · [Public preview](https://languel.github.io/zmaiovo/) · [Handoff and next steps](HANDOFF.md)

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 5184
```

The public preview has no sign-in or credentials. It uses local story simulation, the on-device Light Voice (downloaded on first use with sound), and the procedural village band. The Loom preserves the Scribe’s opening, the village conversations, and your exchanges in story order for the current visit. The stitched cross shows or hides that log; the speech bubble independently opens or closes the composer. The whole village is in earshot by default, one conversation at a time. Following a villager moves the camera and centers the spatial mix on them. Visits start fresh and don't import or overwrite the studio's saved worlds.

On a phone, opening chat doesn't open the keyboard. Press Return to send a typed message. Tap the mic and speak; it sends when the browser detects the end of the utterance. Tap Stop to keep a draft instead. Dictation uses the browser's speech service when available; on some in-app browsers you may need to open the preview in Safari. Zmaiovo itself doesn't record or store your microphone audio. This is separate from Light Voice playback and the private GPT-Live pilot.

A separate [private OpenAI pilot](docs/OPENAI-LIVE-DEMO.md) uses GPT-Live 1.2 for voice and Luna for village turns. It needs an authorized server-side key, is off by default, and has not been tested against the paid upstream service. The demo has not been deployed.

`pnpm build` produces a static build. `pnpm test --maxWorkers=2 --minWorkers=1` runs the regression suite.

### Dialogue brain comparisons

See [setup and a comparison checklist](docs/BRAIN-COMPARISON.md) for Story Sim, Liquid Omni and the private text providers.

### Legacy private dialogue routes

Start only one backend at a time on the Mac. The published static build ignores these settings.

- `ZMAIOVO_DIALOGUE=ollama pnpm dev --host 127.0.0.1 --port 5184`: use the installed Liquid `lfm3-1.7b-pi:latest` through local Ollama.
- `ZMAIOVO_DIALOGUE=pratt pnpm dev --host 127.0.0.1 --port 5184`: use the server's `PRATT_LLM_API_KEY` and PrattLLM's `pratt-qwen` for typed visitor turns. Keep this to authorized Pratt testing; do not use the institutional key to serve anonymous visitors.
- [OpenAI Live pilot](docs/OPENAI-LIVE-DEMO.md): enable it separately on localhost with a project key. [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart) supports eligible Responses API requests, not the documented [GPT-Live WebRTC credential](https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=live).

When a private dialogue backend is configured, Settings identifies the brain and the source of the last reply. The key stays on the server; the village does not send ambient activity through the Pratt or Ollama test lane.
