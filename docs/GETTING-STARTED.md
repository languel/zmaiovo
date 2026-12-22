# Your first contribution to Zmaiovo

## Try a story change in the browser

You can write and test an alternative opening without installing anything.

1. [Open Director Mode](https://languel.github.io/zmaiovo/?debug=1&seed=27). Choose **Enter quietly** and watch the first two exchanges in the Loom.
2. Tap the book in the header. Under **Opening**, change the wording of the miller’s first appeal. Leave the speaker, listener, proposal, approach, and direction alone.
3. Choose **Export world**. Give the downloaded file a descriptive name, such as `shorter-mill-offer.json`. Then choose **Apply & restart** and listen again.
4. Share the world file and one sentence about what you wanted to change. A collaborator can open the book, choose **Import JSON**, select your file, and apply it. Send a state file only if they need the conversation and you’re comfortable sharing it.

To compare changes, record the seed, brain, turn number, what you did, and what you saw. For example, “Seed 27, Story Sim, first turn. Stoyan offered one watering instead of a canal after I gave him Tsveta’s condition.” The [Director’s guide](DIRECTOR.md) walks through this comparison.

## Run the project locally

Use Git, Node.js 22 and pnpm 10. While the repository is private, accept your GitHub invitation and authenticate Git with that account before cloning. The village art is checked in and Story Sim works without a provider key.

```sh
git clone https://github.com/languel/zmaiovo.git
cd zmaiovo
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 5174 --strictPort
```

Open [the village](http://127.0.0.1:5174/) or [Director Mode](http://127.0.0.1:5174/?debug=1&seed=27). If the port is already in use, choose a free port and use the same number in both links. Keep the server on loopback when working with private providers.

## Find your part of the project

| Change | Start here |
| --- | --- |
| Character motives, claims, trust, village roles | [cast.ts](../src/app/social/cast.ts) |
| Scribe’s welcome and the first six exchanges | [visitorChronicle.ts](../src/app/visitorChronicle.ts) and [scene.ts](../src/app/social/scene.ts) |
| Agreements, turn order and consequences | [simulation.ts](../src/app/social/simulation.ts) and [agenda.ts](../src/app/social/agenda.ts) |
| Movement and meetings | [walks.ts](../src/app/social/walks.ts) |
| Dialogue and the Scribe | [brain.ts](../src/app/social/brain.ts) and [scribeDirector.ts](../src/app/scribeDirector.ts) |
| Visitor controls and the book | [VisitorApp.tsx](../src/components/VisitorApp.tsx) and [VillageInspector.tsx](../src/components/VillageInspector.tsx) |
| Definitions, commands and files | [villageSetup.ts](../src/app/villageSetup.ts), [director.ts](../src/app/director.ts) and [worldFile.ts](../src/app/worldFile.ts) |

## Send a change for review

Create a branch before editing. If you have write access, push the branch to this repository. If you use a fork, push there instead. Open a pull request against `languel/zmaiovo` on `main`.

```sh
git switch -c story/shorter-mill-offer
# Make the change, then run the relevant checks.
pnpm exec vitest run src/app/director.test.ts src/app/villageSetup.test.ts src/app/social
pnpm test --maxWorkers=2 --minWorkers=1
VITE_BASE_PATH=/zmaiovo/ pnpm build
```

If you change the built-in definitions, download **Template** from your local Director Mode and update [the checked-in template](../examples/world.template.json). The director test compares it with the engine defaults. For a standalone experiment, keep the original template and give your example its own file.

Check the ordinary village and Director Mode on a narrow screen. In the pull request, include a short reproduction, expected result, actual result and checks run. A screenshot helps with visual changes. Keep credentials, local environment files and personal conversations out of commits. A push to `main` triggers the [public deployment](../.github/workflows/deploy-pages.yml).
