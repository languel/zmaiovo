# Cloudflare Omni relay prototype (not deployed)

The December 19 phone test used [Modal](../modal-omni/README.md), not Cloudflare.

This is a separate Cloudflare Worker and CPU Container. The public GitHub Pages demo has no hosted option until a deployment supplies `VITE_HOSTED_OMNI_URL` at build time. The actual model is the generic LiquidAI LFM3-Omni-2B Q4 model plus its audio/vision projector. The demo uses text and stock TTS only; no microphone, file, external media, cloned voices, model upload or tool execution is exposed.

## Test before releasing
- Locally, the existing model files served via llama.cpp b12359 using CPU and 2 threads; warm chat was 0.70 s and a 2.88 s voice sample took 2.00 s to produce. The deployment image pins the Linux AMD64 server digest for b13499. Cloudflare latency, readiness and playback have not been measured.
- Run `pnpm test deploy/hosted-omni/protocol.test.mjs` and the frontend build/tests. After Cloudflare login, verify the account's plan and billing approval before provisioning. Docker must be running to build the container locally for upload. Verify plan pricing and the account before deploying.
- Use the Wrangler configuration in this directory and enter a random 24+ character `PILOT_CODE` using Wrangler's secret prompt. Never put it in configuration, chat, a public query string, or the site build. Until a secret is set, both routes are closed. Do not use a service API key as the pilot code.
- Smoke test the HTTPS Worker from the GitHub Pages origin before rebuilding the public app. Check wrong origin and missing code rejection, one short chat, a short WAV, a second call after idle, and the all-requests cap. Configure the public app with the Worker HTTPS origin only when both routes work. Keep Story Sim and local Light Voice as defaults.
- Initial settings: one instance, one operation at a time, 30 seconds idle shutdown, 60 admitted requests/day and 360/month. Text and speech count separately; neither visitor secrets nor external vendor inference calls are needed. Origin checks are not authentication; the pilot code limits access. For wider release keep the usage cap and replace the pilot code with a deliberate public access policy.
- Stop the pilot by removing the Worker secret or disabling the Worker. Confirm the container goes idle.

## Rough monthly cost
Cloudflare Containers require Workers Paid ($5/month). At 10 awake hours on standard-3 (2 vCPU, 8 GiB RAM, 16 GB disk), assuming full CPU usage, compute adds about $1.49 after included monthly allowances, if no other workloads used them. That is about $6.50 total for the month before possible storage, request, egress or account usage charges. Awake time includes cold start and the idle timeout. Request caps do not cap the entire Cloudflare account bill. No third-party token fees for this model.

Sources: [Container pricing](https://developers.cloudflare.com/containers/platform/pricing/), [sizes](https://developers.cloudflare.com/containers/platform/limits/), [Liquid license](https://huggingface.co/LiquidAI/LFM3-Omni-2B/blob/main/LICENSE).
