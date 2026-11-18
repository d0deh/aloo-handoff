# Goal

The reviewer redesigned the interface and changed how talking works, by hand, and the owner approved it. All of it is uncommitted in the working tree on `redesign`. Finish the job without changing the design or the behaviour: make the browser suite pass, check the two things the reviewer could not, commit, push, and deploy to `alo-next`. Leave `alo-test` and the passcode alone. Do not stop to ask questions.

If a port-3000 server or Playwright run is still alive from the reviewer's session, stop it first.

# What the reviewer changed (already in the working tree; do not redo or restyle)

**Look**
- Fonts: IBM Plex Sans and IBM Plex Sans Arabic, 400/500/600, in `src/app/fonts`, loaded in `src/app/layout.tsx`, copied by `scripts/build-offline.mjs`. Noto and Readex files removed.
- Colour: solid voice fills. New tokens `--fill-a`, `--fill-b`, `--on-fill` in `globals.css`. Language tiles, talk buttons and the listener ("show to the other person") screen are solid fills with dark text. Start is solid `--text` on `--bg`. The `--start-*` tokens, the tile gradients and the resting voice-field haze are gone. `--talk` is 88px. Text scale is 14/16/19/28. Listening is shown by an outline ring on the talk button.
- Logo: two half discs in `scripts/brand-art.mjs`. `src/app/brand.tsx` now renders the mark plus the name as live text (a `span`, no longer a path-only `svg`). Icons regenerated.
- Name: **Aloo / ألوو** in `src/core/settings.ts`. Worker names, domains, the `X-Alo-Rate-Store` header and the package name are unchanged on purpose.

**Behaviour**
- One way to talk. In `Speaker` (`src/app/conversation-view.tsx`) a press shorter than `TAP_MS` (350 ms) latches the turn open instead of releasing. The latch closes on a second tap, after 1.6 s of quiet following speech, after 7 s with no speech, or at 30 s, and then calls the same `controller.release(side)` as before. A longer press still behaves as Hold. The core controller is untouched, so the audio invariants are unchanged.
- The mode selector is removed from Home and now lives on `/debug` (buttons "Tap" and "Auto"). Test helper `chooseAuto(page, ar)` in `tests/conversation-fixture.ts` goes through `/debug`.
- Button copy changed from "Hold to talk" to "Tap to talk" in all ten languages (`src/core/panel-copy.ts`).
- Arabic output: `geminiSetup` now sends `GEMINI_ARABIC_GULF_INSTRUCTION`, rewritten to ask for everyday Saudi Arabic leaning Hijazi. Not yet tried against the live model.

**State when handed over:** build, lint, typecheck and all 456 unit tests pass. The browser suite had 13 failures before the tap change and has not been read since; expect more, mostly from the two causes below.

# Budget: keep this run cheap

- No subagents. No hostile self-review. No screenshot matrix. Read only what you need.
- Run the full browser suite once to get the list, then only the failing files while fixing, then the five checks once at the end.
- One visual pass at the end: Home and one conversation state at 320x568 and 375x812, Arabic and English, dark only.
- Live Gemini sessions: 10 at most.
- Final chat message at most 15 lines. Run-report section at most 15 lines.

# Part 1: make the browser suite pass

Fix the cause, not the assertion, unless the assertion describes the old look or the old gesture.

- **Old look, update the test:** the Start blend test (`fix-ui.spec.ts`), tests that read the detected person's colour on the Auto surface, anything asserting `--start-*`, Noto, a path-only wordmark, the old name, "Hold to talk", or a mode button on Home.
- **Tap latch:** any test that presses and releases a talk button in under 350 ms now latches. Where the test means a real Hold, make it hold longer than `TAP_MS`. Where it means a short accidental press (the short-Hold silence tests, rapid taps), decide what is correct under tap-to-talk and write the test for that. If the latch breaks a real invariant from `AGENTS.md`, fix the latch, keep the gesture, and say what you changed.
- **Fits at 320 px wide,** caused by the taller talk buttons and larger text: the `auto-dock` cases, `layout-leftovers` (nonblocking notice, paused face-to-face Auto safe area), `redesign-matrix` 320x568 mic-denied overlap, `design-pass` participant labels. Tighten spacing at that size; do not take the talk buttons below 72 px there, and leave them at 88 px elsewhere.
- **Existing bug:** English text shown on the Arabic speaker's side has its full stop at the wrong end (".entrance is over there" in the upright thread). Each caption must carry the `lang` and `dir` of its own language.
- Add focused tests for the latch: quick tap opens and stays open; second tap closes; quiet after speech closes; no speech closes with the existing nothing-heard path; a long press still releases on pointer up; a tap during playback interrupts.

# Part 2: finish the two things the reviewer left

- While someone is speaking, the middle of the upright screen is blank. Show their words as they arrive, or a plain "listening" line in their language until they do. Use the existing type styles; no new decoration.
- Try the Saudi instruction on the live model with the five existing phrases plus the price question, at most 8 sessions, and put the Arabic outputs in the run report. If the model will not hold it, adjust the wording once; if it still will not, keep whichever wording gave the fewest Egyptian or Levantine words and say so plainly. Do not change model or provider.

# Part 3: docs, commit, deploy

- Update `DESIGN.md`, the font, name and mode lines in `AGENTS.md`, `README.md`, the tester guide and the project skills to match. Keep it short.
- Commit the reviewer's work and yours together or in two commits, with the five checks passing. Push `redesign`. Deploy to `alo-next` with the guarded command.
- On the live preview, see one tap-started turn in each direction end by itself and translate.
- Save six clean screenshots at 390x844, dark, Arabic UI, using fixtures, to `docs/guide/01-home.png` onward: Home, passcode step, ready to talk, listening, translation shown large, paused. A second set in English.

# Done when

- All five checks pass on the final commit; pushed; `alo-next` redeployed and observed working as above.
- Your final chat message: the preview link, one line per part, the Arabic test outputs, anything about the reviewer's design or latch you think is wrong (reported, not changed), what you could not confirm, live sessions used. Never claim something you did not observe.
