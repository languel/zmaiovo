# Comparing dialogue brains

The [Scribe lab](SCRIBE-LAB.md) compares LFM3 on WebGPU and Ollama, with repeatable prompts, nine simulated villages and a browser test of both meeting choices.

Use **Settings → Story brain**. Story Sim is the default on every fresh visit. Compare the same question on a fresh visit (for example, ask Lamia, “Will you accept my honey as an offering?”). The Settings panel reports the actual reply source and elapsed time; with sound on the time may include playback. The “with audio” label reflects the sound toggle, not proof of the speech engine used. If a generated answer is too repetitive and Story Sim substitutes a line, the UI reports Story Sim. A failed request keeps an editable draft and never silently sends it to a different provider.

Story Sim supplies the default village. A loaded on-device brain or local Ollama handles direct replies, autonomous dialogue and narration. It can choose among legal moves. Remote providers require **Use for automatic turns** to receive background scene prompts. These can include role context and recent exchanges and can trigger several billable requests per turn. The authored opening stays fixed. The Scribe receives guidance from the current world state. Check Psychohistory for rejected lines and Story Sim substitutions. **Omni voice for replies** is a separate opt-in for direct replies when Omni is ready. Comparison prose cannot itself refill the well. Cloud brain choices can receive the current dialogue context but never raw microphone audio; dictation is separate.

## Public browser test: Liquid 350M and Omni

On iPhone or iPad, choose **Liquid 350M → Load Liquid 350M** in Settings. It is a smaller WebGPU experiment: [LFM2.5-350M Q4](https://huggingface.co/onnx-community/LFM2.5-350M-ONNX), about 300 MB of weights and a text-only model. Enter quietly for the first test. To test the full model on iPhone or iPad, select **Liquid Omni · On device (experimental) → Try Liquid Omni**. This is opt-in and does not automatically retry. Safari terminated a phone test during loading; device memory or GPU initialization is a plausible cause, not confirmed.

On desktop, open the [public preview](https://languel.github.io/zmaiovo/) and choose **Liquid Omni · On device → Load Liquid Omni**. The opt-in download uses about **1.6 GB** (the [LiquidAI Q4_K_M weights and Q8_0 projector](https://huggingface.co/LiquidAI/LFM3-Omni-2B-GGUF/tree/main)), in addition to memory needed to run the model. No weights ship with the site. WebGPU support is necessary, not sufficient, and private-mode/browser storage limitations can make the download recur. Use Wi-Fi, start in Quiet mode for the first comparison, and report whether you reach Ready and get a reply. The simulation remains available by switching back to Story Sim. **Settings → Reset story** lets you start a clean comparison with a fresh Loom and opening; it keeps the selected brain, loaded model, and display and sound settings.

## Invite-only hosted Omni test

The [Dec. 19 Modal pilot](../deploy/modal-omni/README.md) ran the full Omni model without downloading weights to a phone. This is not a permanent public provider. During an active window, open the normal browser tab, choose **Liquid Omni · Hosted**, paste the demo code, and press **Use code**. **Test connection** checks text only. Turn on sound and **Omni voice for replies**, then ask the Scribe about the well to test speech. Authored control answers intentionally stay local. The Greek-accent command applies to Scribe replies in English, not the welcome or background narration. No microphone audio is sent.

## Public Safari test: temporary OpenRouter key

Choose **OpenRouter · Key** in Settings. Pick a free text model from the live [OpenRouter catalog](https://openrouter.ai/collections/free-models), or choose **Enter model ID…**. The star saves model IDs to this browser only. Paste a dedicated spend-limited OpenRouter key. Once active, **Use model** changes the selection without extending the key session. Manually entered IDs may incur charges. **Test** sends one small request with the selected model and key, without story text; it counts against the same session limit. The key stays in this page's memory for at most 20 minutes or 12 requests and is dropped when leaving/reloading the page or choosing **Forget key**. It is not put into local storage, cookies, links, or a Zmaiovo server. OpenRouter receives the key in its authorization header and the current text exchange. This does not protect against browser extensions or a compromised page, and clearing the page does not revoke the key with OpenRouter. Disable or revoke it at the provider when done. For real work, use the private Mac configuration.

PrattLLM and NVIDIA NIM did not allow this browser origin in the direct preflight check. They remain Mac-only along with OpenAI API keys. **Sign in with ChatGPT** is keyless on the eligible local Mac pilot; it is not a mobile Pages option. See [OpenAI's hosted eligibility guidance](https://developers.openai.com/siwc/token-sharing-open-source) and [OpenRouter's key limits guidance](https://openrouter.ai/blog/llm-api-key-leaked/).

## Private Mac comparison

From this checkout on the Mac:

```sh
# Only if you don't already have a .env.local:
cp -n .env.example .env.local
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 5224 --strictPort
```

Open [http://127.0.0.1:5224/](http://127.0.0.1:5224/), not the GitHub Pages URL. Settings only shows the private choices on loopback. Never expose the dev server or a proxy to other devices. Credentials live in ignored `.env.local` or the launch shell, never in chat, client storage, `VITE_` variables, or GitHub.

- **PrattLLM** uses `PRATT_LLM_API_KEY` and `pratt-qwen`. Use the institutional service only as authorized.
- **OpenRouter** needs `OPENROUTER_API_KEY` plus an explicitly selected model ID in `ZMAIOVO_OPENROUTER_MODEL`. It will not choose a paid model for you. [OpenRouter developer docs](https://openrouter.ai/developers).
- **NVIDIA NIM** needs `NVIDIA_NIM_API_KEY` (or `NVIDIA_API_KEY`) and the compatible model ID in `ZMAIOVO_NIM_MODEL`. [NVIDIA hosted NIM APIs](https://docs.api.nvidia.com/nim/reference/llm-apis).
- **Liquid on Ollama** uses `ZMAIOVO_ENABLE_OLLAMA=1` and the locally installed `lfm3-1.7b-pi:latest`. This is separate from the browser Omni test.
- **Sign in with ChatGPT** needs `ZMAIOVO_SIWC=1` and the exact 127.0.0.1 URL. In Settings choose ChatGPT, then use the official browser sign-in. Only text Responses API inference is used. The localhost pilot needs a ChatGPT account with an eligible entitlement, documented as Plus or Pro; a workplace plan alone is not proof of access. The user must complete the consent. Session tokens stay in the local server’s memory, and restarting it signs out. The static preview does not contain this pilot; a hosted version requires a separate eligibility review. [OpenAI local sign-in guide](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) · [OpenAI cookbook usage policy](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt#usage-policy-and-terms).

OpenAI Live is a different private experiment and is not used by any comparison switch. No voice is uploaded by the text-brain routes.

### Scribe comparison

With the loopback server on port 5174 and Playwright available as in [Browser agent](BROWSER-AGENT.md), run `node scripts/check-scribe.mjs`. Pass `omni` or `liquid-small` to run just one. The first run downloads model weights into a separate Chrome profile. Each model starts a fresh seed-27 visit with sound off and autonomous turns paused. The script saves source-labelled replies under /tmp. Times include UI handling. A reply labelled with the model may include authored choices. Inspect the opening sentence separately. The last question checks dispatch, not arrival.

The [Scribe director](../src/app/scribeDirector.ts) assembles up to 420 characters of scene facts and 360 of selected private exchanges in addition to instructions and the question. These are character limits, not tokens. Tales use a separate prompt and stay out of later factual context. Gesture recall can quote a matching Traveler sentence. Pledges come from public plans. To test direction, ask for two choices about tribute and immediately reply “I choose the first one.” The game routes this through the usual meeting request. Close chat and resume to let villagers walk. Models cannot directly grant consent or enact proposals.
