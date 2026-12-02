> Historical research assignment, 17 November 2026. This brief explains the independent audit requested at that time. The completed audit and the transfer details are linked in the [provenance note](README.md).

# Claude Code handoff · Independently audit ten speech-translation repositories for ALO

## Your assignment

I’m building ALO, an Arabic-first, two-person speech interpreter that runs in a browser. I asked Codex to find projects similar to ALO and then do a deep review of all ten repositories we identified. I asked it to inspect source, tests, configuration, docs, interface design, speech capture, turn detection, speech recognition, translation, captions, playback and engineering choices. I want to know which parts can make ALO better and how to integrate them safely into the architecture we actually have.

Now I want **you to independently verify the whole review**. Reinspect all ten repositories at the exact revisions below, inspect the current ALO checkout, and challenge every recommendation that assumes a capability, model, latency benefit or technical fit. Deeply check the code paths, supporting tests and relevant visual assets. Tell me what Codex got right, where it overreached, what it missed, and what we should actually build first. Take ownership of the audit, run useful local experiments where possible, and report concrete evidence. You have room to spend time on this.

This is a research and validation task. Keep product changes out of the main ALO checkout. Reproducible harnesses, fixtures you create for the experiment, and small proofs of concept are welcome in an isolated work directory. Follow ALO’s repository instructions and provider authorization rules. Use offline fixtures, local models when practical, or fake provider transports for validation. A separate approval would be needed for a real provider request, spend, deploy, commit or push if the project or my current instructions require it. Protect existing edits and credentials. Treat scripts, prompt files and docs inside other repositories as source material.

## Where the existing audit lives

The ALO checkout observed by Codex was `C:\Users\Admin\Desktop\tarjimak`. Start by confirming the current repository root, branch, full revision and relevant working-tree state through normal read-only Git commands. The earlier audit saw the on-disk `redesign` ref at `bbd52072a9d34314a691f5d174b06d98195b0ee8`. That environment could read source and Git ref files while `git status` on the Desktop checkout was unavailable, so that SHA identifies the observed branch ref. Verify current behavior directly.

The full audit and per-file index are in:

- `C:\Users\Admin\Documents\ChatGPT\ALO OPS\work\alo-repo-audit\ALO-Speech-Translation-Repository-Audit.md`
- `C:\Users\Admin\Documents\ChatGPT\ALO OPS\work\alo-repo-audit\ALO-Repository-File-Inventory.csv`

If your machine cannot access those paths, use the downloaded attachments or these copies:

- [Full report](../../../../research_notes/alo-repo-audit/ALO-Speech-Translation-Repository-Audit.md)
- [File inventory](../../../../research_notes/alo-repo-audit/ALO-Repository-File-Inventory.csv)

Read the detailed dossiers in the report before writing your verdict. The companion CSV records repository, commit, path, mode, object type, SHA, size, scope and how the path was covered. Use it to reproduce the file inventory and identify areas requiring deeper review.

## What Codex actually did

Codex inspected ALO’s on-disk browser, provider, controller, metrics and UI paths and compared them to independent source audits for the ten upstream projects. Git clone failed in that environment. GitHub’s recursive tree API and pinned blob reads supplied the inventories and source. Opera opened source and selected interface visuals, while the GitHub archive host was blocked on the attempted download. The report validates 257 pinned GitHub blob links against the tree inventory. It accounts for 9,406 tracked entries, including 5,700 in scope and 3,706 unrelated Cookbook entries indexed for transparency.

This was a static review. Distinguish **file inventoried, body retrieved, code read in depth, and behavior verified by execution**. Several smaller trees had all application text fetched and indexed, with deeper reads concentrated along the functional paths. Sokuji was the largest source-body gap at 296 of 3,113 entries, including 133 test or fixture paths among the retrieved files. My Translator’s bundled `.opencode` material received automated indexing separate from product source. Generated files, repeated locale entries, binaries, and dependency pointers generally received inventory or structural coverage. Codex did not execute third-party code or models, call real providers, run latency or dialect benchmarks, or change ALO.

## Pinned source set

The first four were my recommendations. Codex suggested the other six.

| # | Repository and pinned snapshot | Prior scope |
|---|---|---|
| 1 | [pipecat-ai/smart-turn](https://github.com/pipecat-ai/smart-turn/tree/4e12f2bbef04e47c348836f57100885f6973a5ae) | 21 tracked entries, 20 text bodies |
| 2 | [phuc-nt/my-translator](https://github.com/phuc-nt/my-translator/tree/3495f99e3c524f43a64fd93307a0140c1a2b25c8) | 1,188 tracked blobs, 79 product/support text files retrieved, 993 development-tooling texts indexed |
| 3 | [PolyTalkIO/polytalk](https://github.com/PolyTalkIO/polytalk/tree/2aeadfdeabf3f05388fcf0ef4e1d79f324fabdbc) | 118 tracked entries, 113 text bodies |
| 4 | [niedev/RTranslator](https://github.com/niedev/RTranslator/tree/ae96b008e31323ba8b75f94e8b5d4c29b8c1307e) | 366 blobs plus four dependency pointers, 321 text bodies |
| 5 | [kizuna-ai-lab/sokuji](https://github.com/kizuna-ai-lab/sokuji/tree/7765804f0d94f3ea7fcbdfc09ff04119d2b94131) | 3,112 blobs plus one dependency pointer, 296 source bodies retrieved |
| 6 | [openai/openai-cookbook](https://github.com/openai/openai-cookbook/tree/dfd760b4de0bd175b51ad05b9b5260c36dfea09c/examples/voice_solutions/realtime_translation_guide) | 94 in-scope entries including the translation guide, browser, LiveKit and Twilio demos, assets and license. 88 text bodies. The full monorepo has 3,800 entries. |
| 7 | [ufal/SimulStreaming](https://github.com/ufal/SimulStreaming/tree/077ea37d5ab4ff98bc567e4507f140dc4e5d5ad6) | 47 blobs, 43 text bodies |
| 8 | [QuentinFuxa/WhisperLiveKit](https://github.com/QuentinFuxa/WhisperLiveKit/tree/496b5f614168bb572a4db9e0f5bd735bac67100d) | 328 blobs plus one dependency pointer, 258 text bodies |
| 9 | [mkdmit/live-voice-translator](https://github.com/mkdmit/live-voice-translator/tree/64b3921697078861dc6fe8d8398e71b6d2ade81d) | 54 blobs, 42 text bodies, three product screenshots visually inspected |
| 10 | [Leapfreak/EveryTongue](https://github.com/Leapfreak/EveryTongue/tree/3bc8789419293b3588c6a7f822e1fa05cea9db3e) | 366 blobs, 355 text bodies, deeper trace concentrated on pipeline, UI, and benchmarks |

Prefer local clones or extracted archives where they are available. Pin and verify each revision before citing it. If a newer release affects a recommendation, identify and inspect it separately and state what changed. Rebuild the tracked-file inventory and account for every path. Trace human-authored product code and tests plus the relevant layouts, design materials, configuration and release paths. Use the inventory to account for compiled assets, dependencies, generated code and historical materials. For the Cookbook, concentrate code review on the named translation examples, while accounting for the monorepo separately in the inventory. Prioritize closing Sokuji’s uncovered authored-source paths. If archive retrieval fails, use pinned trees and source APIs where possible. Leave clear per-path coverage and identify remaining gaps precisely instead of inferring from README claims.

## What to verify and what ALO might take from each repo

### 1. Pipecat Smart Turn

- It scores **end of thought** from an audio window, around a VAD candidate pause. It does not perform ASR, translation, UI or playback. Check `inference.py`, `audio_utils.py`, `record_and_predict.py`, training and benchmark code. Confirm the 16 kHz, eight-second window, padding/truncation, label policy and inference behavior. The pinned README refers to v3.2 while the demo filename is v3.1. Establish the actual checkpoint and feature-extractor identities before making any run reproducible.
- The demo pauses recording while classifying and resets its buffer. Verify how the repo’s actual consumer guidance differs and how Sokuji integrates it. The proposal is to score a rolling turn window asynchronously, tag results with session, turn and current speech revision, and compare predictions alongside ALO’s existing decision. Invalidate a result when speech continues or a user explicitly ends capture.
- Recheck the published Arabic sample size and accuracy and the benchmark denominators. If the model runs locally, measure early cuts over incomplete pauses, wait over completed endpoints, quiet/no-speech false positives, warmup, inference and memory. Distinguish Saudi Arabic, code-switching and device audio from published aggregate accuracy.

### 2. My Translator

- Trace the Tauri/Rust microphone and OS loopback paths and the frontend session/playback state. Identify the actual online and offline routes, what Soniox or OpenAI emit, how caption events are paired, how TTS is selected and scheduled, and which stop paths actually cancel already queued audio. Distinguish resetting a start-time cursor from stopping audio nodes.
- Prove or correct the benefit to ALO of independent caption channels, late-event fixtures, and bounded playback cancellation. The desktop capture and direct WebSocket options are comparative references. ALO already has OpenAI browser WebRTC and a portable PCM transport.
- Evaluate the desktop app’s language controls, readable source/translation hierarchy and playback controls for a shared phone. Check platform and storage assumptions before suggesting reuse.

### 3. PolyTalk

- Trace microphone capture and browser PCM framing, FastAPI readiness, the ASR subprocess or service, accumulated transcription, live translation, language switching, and TTS URLs and sequencing. Check how the mocks interact with real route and pipeline code. Verify that the UI can show original transcription before translation returns.
- Reproduce the disputed claim by following the accepted candidate-language codes from WebSocket/state into the final Whisper invocation. Check whether a second mode or integration path actually constrains language detection. If it does, document the exact difference between those paths.
- Evaluate staged readiness and deterministic mocks for ALO first. Check whether any overlap handling, sentence buffering or context limits would improve ALO’s own caption or Saudi TTS path. Account for the older browser capture primitive, persistent media files, and AGPL terms before adopting implementation.

### 4. RTranslator

- Trace voice recorder, Conversation and WalkieTalkie behavior, manual versus automatic VAD, two forced-language decode candidates, confidence and text-language checks, playback suppression/rearming, and language-aware TTS. Verify which of these paths is on the currently pinned Android version.
- The pinned source contains per-pair Bergamot and selectable multilingual model alternatives. Distinguish that code from older NLLB README descriptions. Check model availability per direction, model/voice redistribution terms, fallback behavior, and Arabic capabilities. An Android language label or automatic fallback is weak evidence for Saudi dialect performance.
- Evaluate the shared-phone UX separately from the native stack. Compare manual control certainty, fullscreen readable replies and replay to ALO’s existing two-person and Listener View semantics.

### 5. Sokuji

- Close the largest gap. Follow the UI entry point through audio capture, VAD, optional Smart Turn, provider selection, language routing, transcript events, translated audio and teardown. Inspect its provider conformance tests, jitter and cancellation cases, fake-clock or replay fixtures, native and extension bridges, and relevant offline worker code.
- Verify which providers use which transport, actual Gemini release-tail policy, which model paths support provider-native bidirectional speech, and the role of Soniox language and speaker evidence. Find the confidence/fallback rules when the single mic supplies short, mixed or ambiguous speech. Compare that to ALO’s current lane assignment and manual selection.
- Inspect actual transcript/reader behavior. Verify how it distinguishes manual scrolling from layout motion, catches up on demand, shows provisional text, and surfaces readiness. Identify the tests worth independently reproducing. Treat AGPL code and bundled assets according to their terms.

### 6. OpenAI Cookbook

- Trace the browser demo from tab selection to ephemeral token, direct WebRTC source track, event data channel and translated remote track. Inspect the separate WebSocket smoke path, capture helpers, target list, and the browser’s optional local-tab playback suppression. Verify which route owns source and translated transcript displays.
- ALO already has WebRTC, gated microphone and worklet paths and a separate GPT-Live direct-track option. Evaluate the Cookbook as a baseline for a **same-model, same-direction** direct-versus-queued transport and playback test. Recheck currently supported target languages. Keep Arabic input toward English, English toward Saudi Arabic, and comparisons using a different model separate.
- Inspect LiveKit’s remote participant ownership and per-listener target sidecars, plus Twilio’s two-direction bridges, drain and audio conversion. Decide which lessons apply now. ALO’s same-phone mic supplies different identity evidence than an authenticated remote track. Review caption fragments, audible readiness, cleanup, and future fanout in that light.

### 7. SimulStreaming

- Trace the streaming ASR chunk loop, AlignAtt policy, wait/holdback, committed prefix and provisional suffix, Unicode/word-boundary handling, EOF drain and replay evaluation. Separate Whisper’s direct-to-English translation from the multilingual LLM cascade and verify which claims apply to each.
- Investigate whether the commit policy would improve revisable captions or sentence boundaries ALO owns. Measure the delay and semantic cost of early commitment. Treat end of thought, stable text and an explicit user gesture as three independent signals. Verify whether the exact pipeline outputs any translated speech and where a separate TTS component would be required.

### 8. WhisperLiveKit

- Trace PCM ingress, buffering, voice activity and optional diarization, online ASR, optional translation and frontend provisional/committed text. Verify the exact stop and drain sequence on both client and server. The previous audit flagged a frontend EOF ordering worth checking against recorder/worklet flush.
- Its replay tests are a candidate for ALO’s audio benchmark. Separate nominal audio endpoint, actual final chunk send, first provisional and committed captions, final translation, and drain completion. Check what Arabic or Najdi support means at the ASR, translation model and speech layers. In the inspected path translated output was text. Benchmark ASR accuracy independently from any new TTS or end-to-end system.

### 9. Live Voice Translator

- Verify toolbar gesture capture, extension offscreen document, supported meeting track routing, incoming/outgoing ownership, cancellation and backoff. Check which modes use semantic VAD and which use timed commits. The review found a prompted `gpt-realtime-1.5` voice-agent path, distinct from the dedicated translation endpoint. Check the real model and event flow in the pinned code and separate translated captions from original ASR.
- Evaluate preflight, truthful route readiness, scroll-follow and keyboard/accessibility ideas for ALO. Test stop/reconnect and ownership arguments. The conference RTCPeerConnection behavior addresses an integration ALO does not need for first-party audio. Keep transcript history/recording behavior aligned with ALO’s privacy requirements.

### 10. EveryTongue

- Trace local/cloud recognition, VAD and accumulation, forced-split handling, source-caption publication, stable translation buffering, per-language subscriber scheduling, and ordered TTS fanout. Verify what triggers buffer timeout and drain. Check source language continuity, reconnect replay by caption ID, and whether late listeners get text, speech, or both.
- Inspect the FLEURS ASR scoring and direct versus pivot translation benchmark. Reproduce useful evaluation ideas with ALO cases. Report recognition coverage and corpus WER/CER, direct/pivot output quality such as chrF, timing and human review separately. Treat large-room routing as a future use case. Audit GPL and model terms before code or model reuse.

## Verify against ALO’s actual code

Start with `AGENTS.md`, `DESIGN.md`, `docs/engineering.md`, `docs/acceptance.md`, the existing live evidence and the project’s local validation instructions. Use the most current checked-out source as authority.

- `src/core/tap.ts` contains the latched Tap policy. The observed version used an 800 ms Hold threshold, rolling energy plus transcript activity, 2.5 s ordinary quiet, 4 s unfinished-phrase quiet, a separate transcript timeout and upper bounds. Auto in `src/core/conversation.ts` had its own capture threshold, pre-roll and roughly 600 ms of quiet before input ended. Recheck these independently. Find the difference between a user authorizing release immediately and the release path still flushing a short tail.
- Read `src/core/conversation.ts`, `src/browser/audio.ts`, worklets and provider adapters for microphone lifecycle, readiness, bounded input buffering, first/final packet, playback drain, overlap and echo gating, late callbacks, reused sessions and retired generations. An apparent latency win across an incorrect capture or drain boundary is a regression.
- Inspect `src/browser/openai-transport.ts`, `src/providers/openai.ts`, `src/providers/gemini.ts`, `src/browser/gpt-live-controller.ts`, `src/core/gpt-live.ts` and `src/providers/languages.ts`. Map model, version, transport, source metadata, target capability, completion signals and playback ownership separately for every available path. Check whether the reference changes are redundant with ALO’s tests or newer changes.
- Look at `src/core/speech-sentences.ts`, Saudi speech integration, `src/app/conversation-view.tsx`, related CSS and panel copy. Confirm provisional vs stable behavior, per-participant language, upright and rotated views, Listener View, in-memory history, recovery, focus and reduced motion. Suggest actionable visual changes with a matching RTL and small-screen case. Preserve clear microphone status and explicit user controls.
- Use `src/core/metrics.ts`, conversation and provider tests, browser/audio and worklet tests, and the existing fixture harness as a starting point. Confirm the current privacy and auth/budget boundaries. Report measurements using timings and test IDs. Keep user audio and ordinary transcripts out of product logs or persistent artifacts.

## Experiments and decisions

1. **Reproduce with evidence.** Create a claim ledger with the prior finding, pinned upstream file/line, current ALO file/line, confirmation status and reason. Keep README, source, test and runtime claims distinct. Investigate mismatches.
2. **Prove the most valuable low-risk improvement locally.** Build or extend an isolated replay harness if needed. Feed the existing controller and a candidate policy the same time-aligned clips or constructed fixtures. Include quiet two-word replies, silence, background noise, a false start, mid-sentence pauses, code-switching, short presses, manual Stop, playback interruption, canceled connection, and a late result from a previous turn. Compare early-cut rate over incomplete pauses, extra waiting over finished utterances, onset and tail clipping, false activations and p50/p95. If Smart Turn weights or local dependencies cannot run, verify the opportunity with deterministic model-result fixtures and label which measurements remain unavailable.
3. **Validate caption and audio ownership.** Inject partial text, revisions, finalized deltas, repeated finals, delayed callbacks, out-of-order messages and missing or conflicting language metadata. Expect one logical exchange, stable participant attribution or explicit unknown placement, no repeated speech, and correct cleanup. Compare source/target caption progress with actual audible playback. Avoid inventing stable text boundaries inside native audio streams unless the provider supplies evidence.
4. **Compare language quality by stage.** If a suitable local test corpus is available, evaluate Saudi Arabic toward English and English toward Saudi Arabic separately with quiet and noisy audio, Makkah/Hejazi and Riyadh phrasing, names, prices, times, places, code-switching and questions. Score ASR coverage plus WER/CER, translation meaning and interpreter-only behavior, target dialect/register, output voice and independent timing. Distinguish synthetic input, consented native speech, desktop browser output and acoustic phone measurements. Keep provider comparisons and any paid run proposals clearly bounded.
5. **Rank actual product impact.** Decide what fits ALO now, what needs an isolated proof, and what only pays off if ALO adds a future product surface. Describe browser/mobile, inference and memory, rollout, maintainability, license, infrastructure and privacy implications. Avoid recommending an architecture rewrite without evidence that incremental changes fail.

## Deliverables

- An **independent audit report** with a short decision summary, a technical dossier for all ten repos, and a comparison with current ALO grouped by problem. Cite pinned upstream paths, current ALO paths and the actual execution evidence.
- A **per-file coverage manifest** for all repositories with explicit review depth, unresolved gaps and reasons. Give separate counts for Git blobs, dependency pointers, binaries, generated material, inspected authored source and merely indexed material. Reconcile any count or revision differences from the prior audit.
- A **claim ledger** that is easy to scan for confirmed, corrected, already implemented, inconclusive, and newly found claims. For high-impact rejected ideas, explain the concrete incompatibility or evidence that changed the recommendation.
- A **ranked build plan** with one first task and one measurable outcome. Specify the exact ALO files to investigate or modify, failure cases, verification commands, the smallest usable proof, estimated effort and any approval needed to proceed beyond local testing. Add a brief UI plan for early feedback, caption hierarchy and recovering without layout jumps.
- If you ran experiments, include reproducible commands, fixture origins, versions and actual results. If you did not run part of the plan, mark it clearly. Separate requirements and proposed thresholds from observations.

Work through the repositories before settling on the answer. If an assumption proves wrong, correct it, follow the actual code path, and keep going. Deliver the detailed work and the decision I need to make next.
