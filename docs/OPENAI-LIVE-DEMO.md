# Private OpenAI voice pilot

This is a private, localhost-only way to try one visitor exchange in Zmeyovo. The public static build stays key-free and keeps the existing local story and audio paths. Do not publish or reverse-proxy the development routes.

- **Voice:** GPT-Live 1.2, audio-only WebRTC. The browser requests the microphone only when you start the conversation; no camera, preconnect or automatic reconnect.
- **Village:** GPT-6 Luna for short turns. Live gives the visitor's line to the existing Stoyan conversation and reads back its result. The Loom records the village's actual line; Live audio may paraphrase it, so compare the recorded line with the audio before representing them as identical.
- **Boundaries:** up to two submitted village turns in a 90-second voice session. The local server allows at most 30 village text requests (10 per rolling minute, two concurrent) and four Live session attempts (two per rolling minute) per dev server instance. Failed upstream attempts count. These are guardrails, not a spending limit; set an API project budget separately. The microphone stops on end or page teardown. Close acknowledgment can still fail. No model has general access to the app's tools. Use a dedicated budget-limited OpenAI project key if you try the pilot.

From a trusted local terminal with an authorized **process-level** `OPENAI_API_KEY` already set, start:

```sh
SELOAI_OPENAI_DEMO=1 pnpm dev --host 127.0.0.1
```

Never put the key in a `VITE_` environment value, the public build, the browser, or a committed file. Do not add it to the app's separate BYOK settings for this pilot. When the dev endpoint is disabled, the pilot controls aren't shown. Turning on the OpenAI village brain sends story context to OpenAI and can make API calls even when the microphone is off; use **Restore previous village brain** when finished to return to the former configuration.

Use **Talk to Stoyan (OpenAI)**, grant microphone access, then ask a genuine question about the remaining water. Check for both audible output and the corresponding village reply in the Loom. End Live and check that the microphone indicator clears. When Live enabled the temporary OpenAI text backend, ending the voice session also restores the previous backend. Check the typed, key-free demo separately. A paid OpenAI session has not been exercised as part of development. A public interactive version would need its own authenticated, budgeted server; GitHub Pages cannot run the local broker.

References: [GPT-Live 1.2 model](https://developers.openai.com/api/docs/models/gpt-live-1.2), [WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=live), [delegation and tools](https://developers.openai.com/api/docs/guides/live-delegation), [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna).
