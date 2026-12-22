# Zmaiovo handoff

Zmaiovo is the visitor-facing piece. Keep the public build small and immediately usable: an embroidered village in drought, a human visitor who can join or overhear a scene, and the Loom recording what was actually said. The authoring tools and research environment stay in [seloai](https://github.com/languel/seloai). Use [the studio reference](docs/SELOAI-STUDIO-REFERENCE.md) only for inherited engine and editor context.

## December 21 • After submission

The user confirmed the entry is live in the gallery. The [walkthrough](https://www.youtube.com/watch?v=e54AvJl5MnQ) is public. The playable URL is [languel.github.io/zmaiovo](https://languel.github.io/zmaiovo/). The last verified Pages deployment was [1c3f999](https://github.com/languel/zmaiovo/commit/1c3f999). The simpler toolbar and timeline described below were tested locally after that release. Check the current remote and Pages run before assuming they are live.

### Visitor interface

- Keep the village first. The Network toggle opens Psychohistory with **Trust**, **Sentiment** and **Network**. Sentiment replaced Beliefs. Use the [visitor guide](docs/SOCIAL-VILLAGE.md#psychohistory) for the visual key and controls.
- Keep the mobile graph clear. Frame all sits beside the tabs so it cannot cover a portrait. Pinch and wheel zoom remain. Frame all preserves pinned positions. The timeline and Latest handle history navigation. The chapter name is informational.
- In Network, keep curved threads and unrelated connections at 7% opacity. The trust colour cutoff of 0.5 is a display choice. Use the simulation’s `stanceName` for proposal colours. The shared `TrustEdge.tsx` draws the curves in both views. Lamia’s curled snakes are a portrait treatment only.
- Local checks used Chrome at 320, 390 and 1366 pixels wide. After multiple phases, scrub back, tap Latest, zoom, drag a portrait and tap Frame all. The camera should fit the graph and preserve the drag. Check physical Safari separately.
- **Local automation** — [Browser agent and parallel villages](docs/BROWSER-AGENT.md) covers role handoff, Traveler actions and repeatable experiments. Keep the local opening-screen shortcut development-only. Native tool execution was tested in experimental Chrome. Recheck the target host before an installation.
- **Accelerated playback** — Bounded glyph retries in `WovenText.place` locally. Two isolated pages reached turn 50 at 100× without page errors. Use the parallel visits fixture for regression checks.

### Original rehearsal context

The social village from `soicalsim` builds on the cast and map in `3759a98`. The force graph and evolving proposals landed at `68e4c71`. The visitor app uses this system by default. The older impasse branch is reference material. Leave the current cloth and cast intact.

**Original shot plan.** Use [The first jar](docs/FIRST-JAR-WALKTHROUGH.md) for the shot list, lines and turn numbers. Start with the village. The Scribe introduces the drought and invites the Traveler to speak to anyone. Let the argument unfold. Show the Traveler proposing a single row of beans, the two promises, the red thread and the change in trust. Reveal Network briefly near the end. Return to the village for the last shot.

- **Entry** — The plain URL is the visitor experience. The [recording URL](http://localhost:5184/?debug=network&seed=27) also starts on the cloth. Use the Network toggle to see the graph. Settings → Reset story starts a fresh visit.
- **Reproducibility** — Story Sim, seed 27, quiet entry and village play/pause. Leave dialogue untouched until turn 7. The red thread appears at turn 15 on the bean route. Free conversation, different interventions and model-driven choices may change the sequence.
- **What to improve next** — Watch the recording for a clear connection between the Traveler’s choice, consent and trust. Tune pacing after the scene reads clearly. Liquid Omni can confuse speakers, repeat itself or miss an intention. Inspect fallback labels before describing any line as improvised.
- **Release status** — A local merge does not publish Pages. Check the remote commit, workflow and deployed bundle separately before using the public link.

### Implementation map

[Social village notes](docs/SOCIAL-VILLAGE.md) cover the rules and scenarios. In `src/app/social/`, `cast.ts` holds beliefs and trust, `scene.ts` the opening, `agenda.ts` the emerging proposals, `simulation.ts` the legal moves and history, and `brain.ts` the roles and output checks. In `src/components/`, `SocialHistory.tsx` owns the inspector and controls, `SocialWeb.tsx` draws Network and `useSocialWeb.ts` handles forces and gestures. The shared welcome lives in `src/app/visitorChronicle.ts`.

## Historical notes • Initial proof

- **v0.0.1** (December 19, 2026) points to **b26134a**, the reviewed layout before dictation: a map and shared Loom, floating composer, independent chat bubble and stitched-cross toggles, and map-only Spectate. The source tag is the baseline; the [public preview](https://languel.github.io/zmaiovo/) follows main.
- Six villagers, a dry well guarded by Lamia, the Scribe as the single in-world guide, default whole-village listening with one public conversation audible at a time. Light Voice synthesizes output on device after its first download. Quiet entry and typed dialogue work without a key.
- Browser Story Sim currently drives the public dialogue. Use the Loom to check the exact visitor turn and reply; an attractive scene alone isn't a successful exchange.

## Dec. 19 visitor checkpoint

- **Deployed app baseline:** `29cfa47` · [public preview](https://languel.github.io/zmaiovo/?v=29cfa47). The initial proof tag is unchanged.
- Talk starts at the Scribe, including after reset. **Everyone** logs one shared message and gives two rotating villagers the floor in sequence; it does not move the cast or merge anyone’s private conversation. Map taps still pick a single villager.
- The Loom shows the same stitched heads as the world, including the Traveler, and leaves the Scribe’s cross in place. Character and Scribe lines show place names instead of internal hashtags; player text is preserved, and simulation tags still work.
- Brain selection is opt-in. Story Sim and local Light Voice remain the defaults. Hosted Omni was an invite-only Dec. 19 test, with a 4:30 p.m. ET cutoff. With **Omni voice for replies** enabled, the hosted Scribe uses the Greek-accented English preset; the welcome, authored help, and ambient village still use Light Voice. See [Modal pilot notes](deploy/modal-omni/README.md). Do not extend or restart the pilot by default.
- Verified at a 390 px viewport on the published app: initial recipient, Everyone, reset, stitched heads, and the real Baba Rada / Samodiva lines. Earlier Pages testing confirmed hosted chat and a Scribe WAV response. Neither emulation nor a successful WAV response confirms playback on a physical iPhone. The 350M model worked on the test phone; full on-device Omni did not finish loading there.

## Where to work

- `src/components/VisitorApp.tsx` / `visitor.css`: welcome, toolbar, settings, phone layout, composer, and Loom. Map gestures and follow live in `VillageView.tsx`.
- `src/app/visitorChronicle.ts`, `visitorScribe.ts`: visit-scoped archive, place-name display, and authored welcome/help. `src/world/packs` and `src/art`: the world and needlework.
- `src/app/visitorDictation.ts`: one-utterance browser dictation. Sends once after final recognition and normal capture end; manual Stop keeps a draft. The mic is independent of sound output and only starts on a tap. The browser may use its own speech service. Zmaiovo doesn't save or transmit microphone recordings itself. Browser support, permissions and Siri/Dictation settings can vary; a webview can expose the API but still decline recognition. Type or open in Safari if dictation fails. `visitorAudioHandoff.ts` gives Safari back its playback audio mode when capture ends and resumes an interrupted Web Audio context; it leaves capture mode to the browser. Test two microphone cycles with both the phone speaker and headphones, and confirm sound returns after a successful send, cancel, or denial. The simulated browser test cannot prove physical routing or headphone noise cancellation.
- `server/` and [private Live notes](docs/OPENAI-LIVE-DEMO.md): local Ollama or authorized PrattLLM for visitor dialogue; private GPT-Live 1.2 WebRTC pilot needs a server-side key and an actual mic/audio run. Keep all of these off public Pages. The public dictation button is not that pilot.

## Dialogue comparison

See [provider setup and comparison procedure](docs/BRAIN-COMPARISON.md). Keep browser Omni opt-in; do not expose private provider routes in the public build. A loaded on-device brain handles autonomous turns and direct replies. Remote automatic turns require a separate opt-in and may incur charges.

## Build, verify, and go next

1. `pnpm install --frozen-lockfile`; `pnpm dev --host 127.0.0.1 --port 5184`. Before push: `pnpm test --maxWorkers=2 --minWorkers=1` and `pnpm build`. Main deploys `dist` via GitHub Actions under `/zmaiovo/`; verify the new bundle and test the public URL.
2. Cold-open Safari on a physical phone, enter quietly, open Talk to the Scribe, then tap Lamia to check that the recipient changes. It should open without the system keyboard. Tap the mic, confirm permission, speak, then pause; verify that exactly one turn and reply appear in the Loom without a second tap. Press Return to send a typed turn. Test denial, silence, cancellation, leaving the page, and fallback typing. The automated test exercises simulated browser recognition and UI, not recognition accuracy or physical Safari capture.
3. Tap the text field. Native typing briefly trades screen area for the keyboard, so only the essentials should appear in the composer during typing. Check that the map is still visible, that sending returns to the full view on a phone, and that scroll-back, the Loom toggle, and Spectate preserve drafts/history. Compare with dictation before investing in a custom keyboard; an in-page keyboard can overlay the map but covers some of it and loses native typing features.
