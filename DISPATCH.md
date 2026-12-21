# Zmaiovo · Private dispatch • 21 December 2026

## Start here

Liuboto is travelling. This desktop conversation is the main dispatch. Other sessions can work privately and return a patch or a branch summary here. The owner plans to do the final review and challenge submission personally. No X post, public YouTube publication, challenge submission, production deploy or merge is authorised. A private YouTube upload of Cut 03 was requested separately. Check its actual status with dispatch before attempting any repeat upload.

**Public freeze.** https://languel.github.io/zmaiovo/ is the sole playable URL for the entry. At handoff, main and annotated v0.0.3 resolve to 5e7ea4e004db029c09863755e008652f690dbeea. GitHub Pages publishes on pushes to main and manual workflow dispatch. Leave both alone. Do not change the tag or open a public preview. All film enhancements are in a separate studio copy.

**Private workspace.** The authorised private GitHub repository is https://github.com/languel/zmaiovo and the working base is codex/story-lab. Choose that branch in the cloud environment. If a checkout already exists, check status before switching. For a fresh checkout with authenticated GitHub access use

    git clone --branch codex/story-lab https://github.com/languel/zmaiovo.git
    cd zmaiovo
    git switch -c codex/story-continuity
    corepack enable
    pnpm install --frozen-lockfile
    pnpm dev --host 127.0.0.1 --port 5174

Use Node 22 and pnpm 10. Choose a unique task branch if that name is already in use. Keep any port forwarding authenticated and private. No API keys are required for Story Sim. If GitHub access is unavailable, the Drive source ZIP is a standalone snapshot at v0.0.3. Unzip it, work in a separate folder, and return a patch plus a test report. No .env.local, credentials, dependency folders or device sessions are included. Never put keys in a handoff. Avoid pushing over another session’s commits.

## Return to dispatch

Send the base and head SHA, branch or patch, files touched, the smallest way to reproduce the change, seed, inputs, expected and actual turn or event evidence, tests run and anything still uncertain. Include one failure case. Flag changes that invalidate a spoken line, a screenshot, a particular story branch or a submission claim. The main session reconciles conflicts. Dispatch is a coordination role, not a background service. New sessions need this note and should return their results here.

## Creative brief

A traveller enters a Bulgarian folklore village in drought. One jar fills by dawn. The watermill still turns, but nobody has proved the river safe to drink. The village should remember yesterday without having to repeat it. Neighbours should need to find and persuade one another. There should be time to watch a walk or follow a thread. Let choices change what a person can reasonably ask for next. Keep the quieter dignity of the stitched figures. The user wants a richer and more cohesive story and wants to preserve open-ended play.

The immediate problem is cohesion across turns. The graph already tracks beliefs, social trust, objectives, commitments, resource state, testimony and consequences. Start with a trace before changing it. Look for abrupt changes of subject, repeated commitments, contradictions between a speaker and the visible cloth, travel with no conversational purpose, silent resolution or a reset that loses a meaningful consequence. One strong direction is to let the red thread and Stoyan’s kept promise affect who speaks first the next morning. This is a proposal, not shipped behaviour.

## System map

- Read README.md, HANDOFF.md, docs/SOCIAL-VILLAGE.md and docs/BRAIN-COMPARISON.md first. docs/FIRST-JAR-WALKTHROUGH.md describes a different earlier rehearsal.
- src/app/social/simulation.ts owns transitions, commitments, facts and trace. agenda.ts covers changing initiatives. cast.ts holds motives and trust. scene.ts relates state to what is visible. walks.ts handles normal movement, requests, rendezvous and celebration. brain.ts bridges the simulation and optional dialogue models. The adjacent tests are the starting point for regressions.
- src/components/VisitorApp.tsx connects visitor input, Loom, timing, voice and simulation. src/app/visitorScribe.ts routes questions. src/components/useSocialWeb.ts handles the graph layout. Inspect the local application with /?debug=network&seed=27 and open Psychohistory. Its 100× control is for diagnosis. Default visits have no debug panel.
- Story Sim is the default. It can run offline after assets are available. Improvising brains can choose among legal moves and voice replies or narration. The simulation adjudicates consent, resources and consequences. Dialogue alone cannot enact an agreement. The Scribe is a storyteller, guide and game master. A named request typed through the Scribe routes to the characters. Advice cannot grant consent on their behalf.
- Villagers have homes, daily paths, visits to the well, and a reason to travel to a listener. A nearby conversation should wait for the encounter. Entering the square does not itself trigger a dance. Keep the final collective dance tied to an earned agreement.
- src/art/wovenText.ts and wovenGlyphs.ts handle writing. src/art/needle/flock.ts and src/art/gameLook.ts handle wildlife and figures. src/music/listener.ts reads the scene. composer.ts, instruments.ts and player.ts turn it into phrases. Keep the score responsive and give speech breathing room.

## Reproduce first

A. Fresh Story Sim, seed 27, quiet entry. Wait for Tsveta’s question after the handle cracks. Choose Ask Rada to count. When Stoyan says he will stand beside Marin, open Chat, select Tsveta, choose Ask what they need. As soon as she agrees to one row, change to Stoyan and choose Share Tsveta’s condition. Let the scene finish. The filmed trace gives intervention on turn 8, tally on 10, question on 16, relay on 17, pledges on 19 and 20 and witness on 24. Tsveta’s trust in Stoyan moves from .81 to .91. Observe the red thread and the dance. The hosted quiet run gave a dance invitation at 3 min 21 s. A phone-sized Chrome run with sound enabled also reached the invitation. These were browser checks, not a physical iPhone.

B. Separate fresh visit. With The Scribe selected, type “Stoyan, ask Raina about the swallows.” He seeks her out. She suggests linen on grass to catch dew. Tested on the root public URL at 390 and 1366 pixels wide. Do not combine the rehearsal and this intervention and assume identical turns.

C. Compare alternative choices and at least one other seed. Observe the same paths at normal pace and in fast mode. In the recorded 100× take the tally became active at turn 10 and lapsed at 46, while collecting dew became active. Lamia’s starting trust in Baba Rada is .95 and in Marin .44. These are weights, not success probabilities.

D. Run pnpm test --maxWorkers=2 --minWorkers=1, pnpm typecheck, and VITE_BASE_PATH=/zmaiovo/ pnpm build. Track baseline failures separately. Check ordinary play, pause and resume, follow, traveller requests, narration, responses, agreement and recovery. New model behaviour requires a model-enabled run. Local Ollama, WebGPU and voice downloads are separate from pure logic tests.

## Film and entry

Cut 03 supersedes both earlier cuts. 4K and 1080p YouTube are 174.9 seconds, with an English SRT. The X edit is 139 seconds with open captions. All are 30 fps stereo H.264/AAC. The private review page has chapters and copy buttons. The entry is Zmaiovo, a 142-character description, @liuboto profiles, the main playable link and a blank social post URL. Use a direct public post URL only after the owner chooses to publish. The challenge announcement sets 21 December 2026 at noon Pacific, 3 pm Toronto, 20:00 UTC. Review model eligibility with the owner. The local brain used for a character does not establish build provenance.

The user approved the edit direction and requested these refinements. The first ten seconds now use a single slow pan and zoom over mill and river. Dialogue uses Script, lingering through the other speaker’s turn. The Scribe passage shows the meeting request. The camera moves less. The final dance has alternating stamps, and wildlife has subtler wingbeats, paired hops and fish-tail motion. The British female guide is Kokoro Isabella, separate from the Phonon cast. The music is generated with the project listener and composer, mixed to picture. Raina’s river answer came from a separate local Ollama LFM3-Omni take. The footage uses several real traces, adjusted staging and film graphics. The animated score and trust comparison are explanatory overlays. The public game has the original camera, lettering lifetimes and dance spacing.

Local folder on the Mac is ~/Movies/Zmaiovo-v0.0.3. Cut-03/Review.html is current. Cut-02 and the parent review are earlier editions. The production checkout is studio, never the product checkout. On Drive, start with the source ZIP and this document. The Review folder contains the publishing materials. The Studio archives unpack into one studio tree. Keep them separate from product code. Film scripts use Mac-specific fonts and browser paths. Do not expect identical film rendering in a cloud Linux environment. Use saved takes and the supplied videos as references.

Challenge announcement https://community.openai.com/t/community-challenge-build-a-playable-world-with-gpt-6-3-astra/1441068
Guidelines https://gpt-6-3-astra-worlds.openai.chatgpt.site/guidelines
Submission https://gpt-6-3-astra-worlds.openai.chatgpt.site/submit

## Owner update and cloud inventory

The owner reports starting the YouTube transfer. Leave Studio in their hands. Do not start or cancel any upload. An earlier private draft was also seen at https://youtu.be/e54AvJl5MnQ. It may be the same upload. Verify the chosen video with the owner before using any link. They found the long description too wordy. The chaptered text in the package is reference copy only. Suggested replacement pending their review

> A village stitched from Bulgarian folklore, where every word leaves a thread and every promise changes the story.
>
> Play Zmaiovo
> https://languel.github.io/zmaiovo/
>
> Made for the OpenAI Astra Worlds Challenge.

Private Drive folder https://drive.google.com/drive/folders/1ONwGdcoySD6M4d2emnOTrG9sUMa1OBTQ
Source snapshot https://drive.google.com/file/d/1ztsWz6uhcXw8I-isMIQO97JTMLZKDQ0u/view
Current non-video kit https://drive.google.com/file/d/12Uaz8BHjrpq_Tkb_P5RNF7gnaSQnBd6q/view

The source and non-video kit were confirmed remotely. Large archive transfers are separate. Check Drive for completed files and compare Archive-SHA256.txt by basename before relying on them. Zmaiovo-Cut-03.zip is the full current package. Cut 01 and 02 are historical references. The source ZIP alone suffices for story work. No film downloads needed.

Suggested first task for the cloud session

> Read DISPATCH.md on codex/story-lab. In a private task branch, reproduce seed 27 and compare the same scene with no intervention. Find the earliest point where the visible behaviour stops making sense given what the speaker knows. Propose or implement one small continuity fix with a regression test. Keep the outcome open. Report the trace and branch back to dispatch. Leave main, Pages, Studio and the submission untouched.
