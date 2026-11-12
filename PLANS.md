# Gemini live diagnosis — 12 November 2026

Execute LIVE_FIX_PROMPT.md, commit each step after all five checks, then read and execute NEXT_PROMPT.md. No push or deployment. Preserve the owner's untracked prompt files. Root alone runs live calls; keys stay in ignored .env.local. Current official provider documentation and both research files were read before changes.

Hard limit: 40 Gemini sessions total for this brief, enforced by a persistent ledger and an exclusive lease before credential minting. One session at a time, manually selected experiments, no retry loop. Unit/E2E fixtures cannot access the external network. Diagnostic records contain message key names, timestamps, numeric usage, sanitized outcomes and close reasons only. Step 3 explicitly permits short translated speech WAV fixtures and sample sentences.

## 1. Diagnostic baseline
- [x] Persistent budget, safe diagnostic mode and fixture tests.
- [x] Three unchanged English-to-Arabic attempts: setup acknowledgement only in each, no ignored content, usage or provider close.
- [x] Build, lint, typecheck, 157 unit and 36 E2E pass; step 1 commit.

## 2. Isolate the input pattern
- [x] First prescribed experiment: only sample length changed to 6.9945 seconds; input setup/end/wait unchanged.
- [x] Sessions 5 and 6 consecutively returned source/translated captions and measured non-silent Arabic audio. Stopped isolation; later variants not run. Session 4 had output but exposed the continuous-zero-tail harness assumption; retained its original timeout result.
- [x] All five checks pass (163 unit, 36 E2E); step 2 commit.

## 3. Real speech fixtures
- [x] Saved Arabic/Mandarin PCM WAV excerpts with provenance in sessions 7–8; no TTS fallback needed.
- [x] Real reverse directions passed in sessions 9–10: ar→en and zh→en literal wire codes, first non-silent audio 3289 ms each.
- [x] All five checks pass (173 unit, 37 E2E), including explicit browser/API/server external network blocking; step 3 commit.

## 4. App behavior
- [x] Sessions 11–12 confirm two-second synthetic padding; default provider sessions 13–16 pass English↔Arabic and English↔Mandarin on short real speech.
- [x] Preserve capture gating, pause/resume, release tail/guards, interior pauses/replay, quiet phonemes and actual sent-audio accounting; terminal zeros cannot keep a turn active.
- [x] All five checks pass (208 unit, 37 E2E); step 4 commit. Budget 16/40. Windows ledger writes retry local contention only, never provider traffic.

## 5. Final evidence
- [x] Ran npm run live:check once; sessions 17–20 all pass, total 20/40, exit 0.
- [x] Updated live-check, Gemini research, acceptance/README and a dated run-report section under 30 lines.
- [x] Final build/lint/typecheck, 208 unit and 37 E2E passed; step 5 commit; no push/deploy.

## Next brief
- [ ] Only after LIVE_FIX is finished and committed, read NEXT_PROMPT.md and carry it out without questions.
