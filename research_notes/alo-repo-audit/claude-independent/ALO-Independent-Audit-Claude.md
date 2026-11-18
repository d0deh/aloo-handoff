# ALO independent audit of the ten-repository review

17 November 2026 · Claude Code · ALO `redesign` at `ff338c657c8e29b6b49781f5a3d9fbaea9403052` (working tree: only three untracked files, `GPTLIVE_EXEC.md`, `GPTLIVE_PLAN.md`, `docs/brand/next-concept.svg`; no product edits made)

## Decision

**Don't build Smart Turn into ALO now.** I ran the real v3.2 model locally against ALO's actual Tap code. Used as a quicker cut, it ends between a third and three fifths of mid-sentence pauses early, even at strict settings. ALO's current word-and-pause rule cuts 9% on the same fixtures. Smart Turn reads prosody, so it gets "…and", "…because" and "um," right. Those are the cases ALO's word list already catches. It misses "The price is…" and "Can you tell me where…", which are exactly the pauses ALO still cuts.

**First build: keep the replay harness as a permanent ALO test, then run the first improvement through it.** That improvement is a few more "unfinished" endings in `src/core/tap.ts`: copulas and question words, with their Arabic counterparts. On the fixture set it removes ALO's remaining early cuts (9.1% → 0%) with the same median wait (2.82 s → 2.83 s). The trade-off is that the p95 wait grows from 4.1 s to 5.4 s. Before shipping, validate on 20–30 consented real Saudi/English clips from your tester.

**Codex's review is accurate on facts but over-ranks Smart Turn.** All 9,406 paths and blob hashes check out. Every upstream claim I re-traced held at the line level, though several needed sharpening or a scope correction. The overreach is in priorities and fit:

- Smart Turn came first in Codex's list without evidence that it helps ALO's Tap.
- Its proposed event matrix (step 1) is already largely covered by ALO's 69 conversation tests.
- Sokuji's Smart Turn runs only on its local ASR engines, not its Gemini or OpenAI paths.

## What Codex got right, where it overreached, what it missed

| | Finding |
|---|---|
| **Right** | All ten pinned revisions, 9,406 entries and every blob SHA (0 mismatches). Cookbook scope of 94 = 90 under the guide directory + LICENSE + guide `.mdx` + 3 images. The v3.1 filename and missing `model.py`. The duplicated trigger frame and mic stop in the demo. FPR/FNR measured over total samples. PolyTalk's candidate languages never reaching Whisper. LVT's `gpt-realtime-1.5` with high-eagerness semantic VAD. The WhisperLiveKit EOF-before-flush order. SimulStreaming's 25/4 frame thresholds and CUDA-only EuroLLM. Sokuji's gate, tail and follow-intent logic. |
| **Overreached** | **Smart Turn as top priority.** It wasn't measured, and my replay shows it raises early cuts on ALO's Tap. **"Replay one matrix" as step 1.** ALO already tests stale callbacks after Pause/Resume, conflicting language metadata, unresolved direction, late packets after a lost connection, pause discarding queued output and old-turn callbacks after interruption (`tests/conversation.test.ts:395,586,796,804,825,919,1005`). **"Sokuji integrates Smart Turn" as a model for ALO.** Only Sokuji's Local Inference workers use it, with the 32 MB GPU variant. Its cloud provider paths don't. **ALO revision attribution.** The report credits 2.5 s / 4 s / 6 s to `bbd5207`, but at that commit `tap.ts` had 1.6 s quiet and a 4 s transcript limit. The current values landed in `715d2c5`. |
| **Missed** | 1. **Smart Turn's Arabic error rate, measured correctly, is about double the printed figure.** Re-deriving class counts from the published row gives 66 of ~463 incomplete Arabic samples called complete, which is 14.3%, against the 6.97% printed. Overall it is 9.4%, against 4.73% printed. 2. **ALO `updateSpeechText` glues a correction onto the old text when the first word changes.** I ran ALO's code: `"البوابة رقم خمسة"` + `"الباب رقم خمسة."` → `"البوابة رقم خمسةالباب رقم خمسة."`. The Saudi voice would then speak both versions. 3. **RTranslator's model fallback can never fire,** because it re-checks the identical language list (`Translator.java:666-676`). 4. **My Translator's Stop does silence audio,** by closing the AudioContext at `app.js:2803`. Only `flush()` and mute leave up to 2 s audible, and neither mute setter has any caller. 5. **Live Voice Translator sends the full speaker-labelled meeting transcript to a text model** (`gpt-5.6-sol`) for summaries, a privacy pattern ALO must not copy. 6. **ALO's OpenAI path cannot handle Arabic in either direction.** `supportsPair` requires both languages to be outputs, so the proposed "same-model Arabic→English" Cookbook comparison needs a one-way harness outside ALO's pair model. 7. **ALO's fixed 1.6 s Gemini release tail compared with Sokuji's adaptive tail.** Sokuji stops after 1 s without transcription, capped at 3 s. 8. **EveryTongue's sentence-buffer expiry only runs when another room commits.** |

The full per-claim evidence is in [claim-ledger.csv](claim-ledger.csv).

## Experiments (all local, no provider calls, no ALO edits)

### E1 · Tap end-of-turn replay: ALO's real `TapSpeech` against Smart Turn v3.2

**Setup**
- **Model:** `pipecat-ai/smart-turn-v3` at HF revision `f766f81d3cfdf7737ac64aad813d91bbfd56bf93`, the same revision Sokuji pins. File `smart-turn-v3.2-cpu.onnx`, 8,679,182 bytes, sha256 `2bb026316b14a660486a75b1733cd3fbab8c2fd0314dc9af7be49f8cca967e4f`.
- **Runtime:** onnxruntime 1.32.0, transformers 4.57.1 `WhisperFeatureExtractor(chunk_length=8)`, single thread, Windows 11 desktop CPU. I wrote my own inference rather than run upstream scripts.
- **ALO code:** `src/core/tap.ts` at `ff338c6`, bundled read-only with ALO's own esbuild.
- **Fixtures** (`harness/segments.txt`, 66 turns × 3 noise conditions = 198 runs):
  - 20 English segments synthesised offline with Windows System.Speech (David, Zira), each with word-boundary times.
  - Arabic comes only from ALO's existing `tests/fixtures/speech/ar-live.wav`, which is Gemini-generated Egyptian "فين المدخل؟". I split it after the first word to make the pause cases.
  - Each turn has a 0.6 s lead and a 9 s tail.
  - Noise conditions: clean (quiet-room floor), and reversed-speech babble at 20 dB and 10 dB SNR.
- **Labels:**
  - 8 complete turns.
  - 20 mid-sentence pauses (5 phrases × 0.8 / 1.5 / 2.5 / 3.5 s).
  - 2 sentence gaps (1.5 / 3 s).
  - Arabic: 1 complete turn and 2 pauses.
- **Replay:** 100 ms packets, matching ALO's capture cadence. The tap lands 300 ms before speech. Provider words arrive with a 600 ms lag, swept at 300 and 1,200 ms.

**Commands** (run from `claude-independent/harness/`):

```
powershell -File gen-segments.ps1
.venv/Scripts/python -I build_fixtures.py
node replay.mjs
```

**Results across all 198 runs.** Early cut means the release falls inside a mid-sentence pause. Wait means release time minus the true end of speech.

| Policy | Early cut, mid-sentence pauses | Early cut, pauses ≤1.5 s | Split at sentence gap | Wait p50 | Wait p95 |
|---|---|---|---|---|---|
| ALO at `bbd5207` (1.6 s / 4 s) | **50.0%** | 0% | 50% | 1.90 s | 2.08 s |
| **ALO current** (2.5 / 4 / 6 s) | **9.1%** | 0% | 50% | 2.82 s | 4.07 s |
| ALO current + extra open endings | **0%** | 0% | 50% | 2.83 s | 5.37 s |
| Plain silence 1.5 s | 65.2% | 30.3% | 66.7% | 1.58 s | 2.38 s |
| Smart Turn after 300 ms quiet, p>0.5 (Sokuji's defaults) | 51.5% | 48.5% | 100% | 0.50 s | 2.98 s |
| Smart Turn 300 ms, p>0.9 | 36.4% | 30.3% | 100% | 2.79 s | 2.98 s |
| Smart Turn 800 ms, p>0.8, rescore every 500 ms, words quiet | 43.9% | 33.3% | 100% | 1.28 s | 2.93 s |
| Hybrid: ALO rule + early end at 1.5 s if words not open and p>0.95 | 19.7% | 0% | 50% | 2.24 s | 3.88 s |
| Hybrid: ALO rule, defer to 4 s while p<0.3 | 9.1% | 0% | 50% | 2.83 s | 4.12 s |

**Additional measurements**
- **Inference cost:** across 10,992 Smart Turn calls, the p50 is 40.0 ms (p95 45.5 ms) plus 8.4 ms for features. The session loads in 47 ms, and the first calls take 50–70 ms.
- **Prosody vs wording** (clean audio, probability 300 ms into the pause):
  - Smart Turn says "unfinished" for "…and" (0.06–0.24), "…because" (0.008) and "I need, um," (0.006).
  - It says "finished" for "The price is…" (0.93) and "Can you tell me where…" (0.66–0.96).
  - The probability rises with silence alone: the Arabic pause scores 0.20 at 300 ms and 0.93 at 800 ms.
- **What ALO still cuts:** only "The price is" and "Can you tell me where" with a 3.5 s pause, plus the 3 s sentence gap.
- **Lag sensitivity:** with a 300 ms transcript lag, ALO's early cuts rise to 16.7%. That's because the quiet window starts from when the words arrive, not when they were spoken.

**Limits, stated plainly**
- **Synthetic speech:** every phrase was synthesised as its own utterance, so the TTS gives each piece a "finished" falling intonation. That biases Smart Turn towards "complete" in a way natural speech might not, so this run is a fit test, not a verdict on the model.
- **Not measured:** no Saudi speech, no code-switching, no real phone microphone, no browser or mobile inference cost. I also didn't measure a WASM build or the size of a JS log-mel port.
- **Thresholds:** the proposed thresholds above are requirements for a later real-speech run, not observations.

### E2 · Caption and speech text ownership (ALO's real `speech-sentences.ts`)

Run with `node harness/caption-battery.mjs`. 6 of 8 cases match:

- **Pass:**
  - Deltas.
  - Cumulative snapshots.
  - A correction that keeps the first two words.
  - An identical repeated final.
  - A repeated full final after a delta stream.
  - English deltas.
- **Fail:** a correction that changes the first word gets concatenated (defect candidate).
- **Out-of-order deltas:** they come out in arrival order. No provider supplies sequence numbers, so this isn't a defect.
- **Sentence splitting** is deliberately conservative:
  - Nothing is released before a third word ("وين المدخل؟" is held until the turn completes).
  - It skips decimals, currency followed by a period, and abbreviations ("St.").

I haven't seen Gemini send a first-word correction. This needs a provider trace before it is called a production bug.

### E3 · Inventory reconciliation

Run with `python -I harness/inventory.py`. Results:

- **Coverage:** all 9,406 tracked entries across the ten pinned clones are covered. Every blob SHA matches Codex's CSV. Of the 3,800 Cookbook entries, 94 are in scope.
- **Classes** (heuristic, by path) are in [coverage-manifest.csv](coverage-manifest.csv): 6 dependency pointers (RTranslator 4, Sokuji 1, WhisperLiveKit 1), binaries, generated files, locale, tooling, tests, docs and authored source. Per-repo counts are in [coverage-summary.txt](coverage-summary.txt).
- **Depth** is one of four levels:
  - `executed-equivalent`: Smart Turn inference, run through my own harness.
  - `code-read`: whole function or file read.
  - `line-verified`: the cited lines read in context.
  - `indexed`: present in a pinned local clone but not read by me.
- **Remaining gaps:** most of Sokuji's 1,231 authored and 1,235 test or benchmark files, My Translator's 1,005 `.opencode` tooling texts, and the native Android/Tauri/WinForms code are indexed only. None of them touch a ranked recommendation.

## Comparison with current ALO, by problem

| Problem | ALO today (file:line) | Best outside idea | Verdict |
|---|---|---|---|
| **Cut off mid-sentence (Tap)** | `tap.ts:1-65`: 2.5 s, or 4 s if the words end open, 6 s without words, 7 s silent, 30 s cap. | Smart Turn (Pipecat, Sokuji); more open endings. | Extend the word list via the replay test (first task). Smart Turn is research only. |
| **Auto ends too soon** | `conversation.ts:352-392`: fixed 0.014 RMS, 3-packet pre-roll, 600 ms quiet. | Silero VAD + Smart Turn (RTranslator 1.3 s, Sokuji). | Auto isn't the default. Measure it with the same harness before touching it. |
| **Wait at end of turn** | 2.8 s p50 on fixtures, plus a fixed 1.6 s Gemini tail (`gemini.ts:88-145`). | Sokuji's adaptive tail: 1 s without transcription, 3 s cap. | Worth a bounded live test (needs authorization). The tail is a protected AGENTS.md invariant. |
| **Release clipping** | Flush first packet, then a 250 ms tail from release (`conversation.ts:304-329`). | WhisperLiveKit's order is worse. | Already correct. |
| **Stale audio or callbacks** | Node set + `stopPlayback`, epoch guards, retire-on-turn. | My Translator, Sokuji. | Already implemented and tested. |
| **Captions and revisions** | `updateSpeechText` accepts delta or snapshot. Sentence splits know `؟`, prices and abbreviations. | PolyTalk delta extraction, Sokuji pairing. | Mostly implemented. Fix the first-word correction once traced. |
| **Direction on a shared mic** | Gemini language codes, OpenAI script fallback, rejection when ambiguous (tests 796-819). | Sokuji, which falls back to the first speaker. RTranslator dual decode. | ALO is stricter and better. Keep it. |
| **Reading back history** | Follows the end unless scrolled more than 24 px back (`conversation-view.tsx:230-276`). | Sokuji's intent-based unpin. | Add one Playwright case (scroll up during streaming text); adopt only if it fails. |
| **Readiness feedback** | Explicit phases (listening, translating, speaking) and recovery copy. | PolyTalk staged readiness. | Mostly present. See the UI plan. |
| **Quality measurement** | Live-check harness with budget ledger. | EveryTongue FLEURS/chrF, WhisperLiveKit replay. | Adopt the method once a consented corpus exists. |

## Repository dossiers (short; evidence in the ledger)

1. **Smart Turn** (BSD-2). This is an audio-only end-of-thought classifier: 16 kHz, 8 s, left zero-padded, Whisper log-mel, sigmoid > 0.5. The demo mic-stop and duplicate-frame issues are real. Integrators should keep recording and re-score. The model is cheap on a desktop CPU (~48 ms per call). On ALO's Tap it duplicates what the word list already catches, misses the cases ALO still fails, and drifts towards "complete" as silence grows. Keep it as an offline research scorer.
2. **My Translator** (MIT).
   - Caption pairing is a FIFO of source finals with a provisional fallback.
   - The playback queue drops chunks more than 2 s ahead. `flush()` isn't a stop, but full Stop closes the AudioContext.
   - The Soniox glossary is the one idea worth a later pilot for Hajj place names, if a text-glossary-capable provider is ever used.
3. **PolyTalk** (AGPL). Codex's disputed claim is confirmed: conversation mode sends `language=None` plus candidate codes, and the STT job ignores the candidates. Its mocks hard-code detected `en`, so direction reversal is never exercised offline. Staged readiness is the only UI idea to borrow, and ALO mostly has it.
4. **RTranslator** (Apache-2; models have their own terms).
   - WalkieTalkie's 700 ms tap/hold split matches ALO's 800 ms latch.
   - The model fallback is dead code.
   - Fullscreen "show this phrase" with per-language TalkBack is a good reader-mode idea.
5. **Sokuji** (AGPL).
   - Its Smart Turn gate is used only by Local Inference ASR workers, with the 32 MB GPU ONNX, check after 0.3 s, threshold 0.5.
   - Its Gemini tail is adaptive.
   - Manual turns cancel under 500 ms of voice. ALO must not copy this, because it would drop "لا" and "إيه".
   - Single-mic attribution falls back to the first speaker.
   - Follow-latest uses intent. The contract and conformance testing style is good, and ALO's tests already follow the same discipline.
6. **OpenAI Cookbook** (MIT).
   - `gpt-realtime-translate` + `gpt-realtime-whisper`.
   - 13 output languages, without Arabic, Urdu, Turkish or Bengali, both at the pin and in current public descriptions. Arabic is an input language.
   - Useful only as a direct-track baseline for a supported pair (for example English↔Spanish).
7. **SimulStreaming** (MIT). AlignAtt holds back tokens that attend to the newest 25 frames, or 4 frames on the final call. The EuroLLM cascade is CUDA-only and outputs text only. Relevant only if ALO owns an ASR stage, which it doesn't.
8. **WhisperLiveKit** (Apache-2). Server drain and tests are solid. The browser sends EOF before the recorder and worker flush, which ALO already does better. Translation output is text only.
9. **Live Voice Translator** (MIT). Prompted voice agent, not the translate endpoint, plus 6 s timed commits in video mode. Its interpreter prompt is a useful comparison for ALO's GPT-Live prompt. Its transcript-to-summary flow is a privacy anti-pattern for ALO.
10. **EveryTongue** (GPL-3). Its evaluation method (corpus WER/CER, unavailable clips counted, direct versus pivot chrF with caching off) is the transferable asset. The sentence-buffer timeout depends on unrelated traffic. Room fan-out only matters for a future one-to-many product.

## Ranked build plan

**1. First task: turn the replay into an ALO test and widen the open endings** (≈ ½ day, local, no approval needed until commit or deploy)

- **Files:**
  - Add `tests/turn-replay.test.ts` and `tests/fixtures/turn-replay/*.json`. The fixtures hold frame RMS, word timings, fixture sentences and labels only. They contain no audio and no user speech.
  - Modify `src/core/tap.ts` (the `openEndings` set).
- **Candidate words:** is, are, was, were, where, what, which, how, when, from, about, into, than; وين، فين، كم، متى، ايش، وش، عند، لين، حتى.
- **Words to leave out:** "me" and "who". They often end complete requests ("Can you help me").
- **Measurable outcome:** on the 66×3 fixture set, the early-cut rate on mid-sentence pauses goes from 9.1% to ≤2%, and the finished-turn wait p50 grows by at most 100 ms.
- **Failure cases to include:** a two-word complete reply, a question without punctuation ("How much"), a trailing "is" that ends a real sentence, and 300 / 600 / 1,200 ms word lag.
- **Verification:** `npm test -- turn-replay`, then the five checks from AGENTS.md. Update AGENTS.md line 26 only if the timing values change; they don't here.
- **Before deploy:** record 20–30 consented clips of Saudi Arabic and English with marked pauses, convert them to the same JSON (RMS and timings only), and rerun.

**2. Trace, then fix, the first-word correction in `updateSpeechText`** (≈ 1 h + one live trace)

Add the failing case to `tests/speech-sentences.test.ts`. Fix it by replacing when the update looks like a full rewrite (similar length or ends a sentence) instead of appending. Ship only if a Gemini trace shows such corrections occur. The trace needs your provider authorization through the live-check skill.

**3. Adaptive Gemini release tail** (≈ ½ day + bounded live test, needs authorization)

Replace the fixed 16 frames with "stop after 1 s without source or translated text, cap 2–3 s". Measure end-of-turn wait and last-word loss on the existing tail fixtures (`tests/polish-tail*.test.ts`). This is an AGENTS.md audio invariant, so it needs your explicit go-ahead.

**4. Smart Turn on real speech, offline only** (≈ 1 day once the corpus exists)

Reuse `harness/` with consented clips. Promote it only if it lowers early cuts at the same p50 wait. A browser build would add the 8.7 MB model, the onnxruntime-web WASM and a JS log-mel step.

**Later or only with new product scope**
- Sokuji intent-based follow (one Playwright case first).
- Soniox glossary.
- Cascade ASR → text MT → TTS.
- Multi-listener rooms (EveryTongue, LiveKit).
- Phone bridge (Twilio).

## UI plan (small, matches existing tokens and two-half layout)

- **Early feedback.** While a tapped turn is latched, show the remaining quiet time as a thin depleting ring on the active half's button. Base it on the same `releaseAt` inputs, and reset it when words arrive. It tells the speaker "keep talking, I'm still listening" without adding text. It needs reduced-motion and RTL checks, using a logical start edge.
- **Caption hierarchy.** Keep the translation primary. Show the source line one step smaller and in the speaker's own direction, which it already is per participant.
- **Recovery without jumps.** Reserve the current caption's height before the first text arrives so the Talk button never moves. Restore the read-back position after a revision instead of re-pinning; ALO already restores `scrollTop`. Check both at 375×812 in Arabic, in the upright and rotated views.

## Files

- [claim-ledger.csv](claim-ledger.csv): 30 claims with status and reason.
- [coverage-manifest.csv](coverage-manifest.csv) and [coverage-summary.txt](coverage-summary.txt): per-path coverage.
- `harness/`:
  - `inventory.py`, `gen-segments.ps1`, `segments.txt`, `build_fixtures.py`, `replay.mjs`, `caption-battery.mjs`.
  - `results/replay.json` (per-scenario outcomes and probabilities) and `results/replay-table.txt`.
  - `fixtures/` (synthetic WAVs and scored scenarios) and `models/` (pinned ONNX and published benchmark).
- `repos/`: the ten pinned clones. Cookbook is a sparse checkout limited to the 94 in-scope paths.

## Not done

- **No real Saudi or code-switched speech, and no phone acoustics.** No consented corpus exists on this machine; ALO's only Arabic fixture is Gemini output in Egyptian phrasing.
- **No provider calls,** so no Gemini/OpenAI timing, dialect or quality measurement, and no direct-versus-queued playback comparison.
- **No browser or mobile Smart Turn runtime.**
- **No third-party application was run.** Upstream scripts were read, not executed.
- **Line-by-line review of the remaining Sokuji and native code.**
