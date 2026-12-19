# Zmaiovo

An embroidered village in drought. Enter the village, ask Stoyan about the water, and see what your exchange leaves in the Loom.

Zmaiovo is the visitor-facing piece. The editor, model controls and research work stay in [seloai](https://github.com/languel/seloai). The starting village and engine come from seloai's `v0.4.0-studio` baseline (commit `156bd4a`). This repo starts with the extracted visitor build rather than importing the research history.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 5184
```

The public-style build has no sign-in, credentials or model download. It uses local story simulation, the browser's device voice and the procedural village band. The Loom shows the actual exchange from the current visit. Visits start fresh and don't import or overwrite the studio's saved worlds.

A separate [private OpenAI pilot](docs/OPENAI-LIVE-DEMO.md) uses GPT-Live 1.2 for voice and Luna for village turns. It needs an authorized server-side key, is off by default, and has not been tested against the paid upstream service. The demo has not been deployed.

`pnpm build` produces a static build. `pnpm test --maxWorkers=2 --minWorkers=1` runs the regression suite.
