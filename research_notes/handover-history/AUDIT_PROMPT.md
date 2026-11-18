# Goal

Audit the `alo-next` preview and everything shipped on `redesign` in the last three days, then write one report for the reviewer. **Do not fix anything in this run.** No code changes, no deploys, no commits except the report file. The reviewer will read your report later and decide what to change, so its value is in what it finds wrong.

# How to behave

You wrote most of this code and your past reports have been too kind to it. In this run you are an outside auditor paid per real defect found.

- Assume every earlier "passed" claim is unproven until you reproduce it now. Do not quote earlier run reports as evidence.
- For every decision listed below, answer three questions: why was it done this way, what is the strongest argument that it was the wrong choice, and what evidence would settle it.
- Prefer the claim that is hardest on the product. If you are unsure whether something is a defect, list it as one and say what is uncertain.
- A passing test proves only what it asserts. For each area, say what the tests do **not** cover.
- Separate three kinds of evidence everywhere and never mix them: **observed live on the preview**, **observed with fixtures**, **read in code only**. Anything you did not observe is "not verified", never "works".
- No praise, no summaries of effort, no "overall this is solid". If a section has no findings, write "nothing found" and what you tried.
- You cannot hear. Never describe how audio sounds. Report measurements and name what needs a human ear.

# What to audit

## A. Talking (tap-to-talk latch in `src/app/conversation-view.tsx`)

Constants: tap under 350 ms latches; closes on second tap, 1.6 s of quiet after speech, 7 s with no speech, or 30 s.

- Is 350 ms the right line between a tap and a hold? What happens to a slow tapper (400 to 600 ms press)? Does their turn end the moment they lift their finger, having captured almost nothing?
- The quiet detector uses a running minimum as the noise floor plus a fixed delta. Reason about and, with fixture audio, test: a loud steady background (crowd, traffic, a fan), a speaker who pauses to think for 2 seconds, a very quiet speaker, speech that starts 5 seconds after the tap, a cough. In which of these does it cut off early, and in which does it never stop until 30 s?
- Does the latch ever disagree with the core controller's state: a latch left set after an error, a pause, a layout switch, a blocked press, End, or going offline? Can a second tap ever be swallowed or start a new turn by mistake?
- Both buttons tapped in quick succession; tap on B while A is latched; tap during connecting; tap during playback; ten fast taps; keyboard Space and Enter.
- Is there any visible sign that a second tap will stop it? If not, say so.
- The reviewer saw an Arabic clip, looped without silence for 30 seconds, come back in **German**. Reproduce with a long continuous Arabic input. Find out whether long turns make the model drift language, and whether the source and target were set correctly on that session.

## B. Playback and sound (the voice run)

- The Arabic measurement went from zero gaps to one 80 ms underrun after your change. Is that a regression? Repeat each measurement at least five times per language and report the spread, not one number.
- Is the jitter buffer size justified by data, or a guess? What happens on a slow or lossy connection (throttle it)?
- The microphone is disabled during playback and audio session routing is switched on supported phones. List every way this could break the next turn: capture starting late, the first word clipped, permission prompts reappearing, Bluetooth or wired headsets, the phone's silent switch, an incoming call, backgrounding the tab. What is the fallback on browsers without `navigator.audioSession`, and is it tested?
- Does disabling the track break any audio invariant in `AGENTS.md`? Go through them one by one.

## C. Saudi voice (text-to-speech path)

- Added delay was measured once at 1.65 s. Measure it for a short phrase, a long sentence and a two-sentence turn. Where does the time go?
- Sentence splitting: Arabic punctuation, numbers, prices, names, a turn with no punctuation at all, text that arrives in fragments and is later revised by the model.
- What happens when the speech request fails, is slow, or is rate limited mid-turn? Is the user left in silence? Is there a fallback to the live voice, and does it double-speak?
- Interruption, replay, mute, pause, End and late output on this path: does each behave exactly as on the live path?
- Security and privacy of the new route: authentication before reading the body, rate limits, what one user can cost in a day, input length limits, whether text or audio is ever logged or cached, CSP.
- Free-tier limits of the speech model against a realistic conversation: how many turns before it is refused?
- Is the Riyadh instruction actually sent as designed, and does the text that reaches the speech model match the Gulf wording, or is it reworded?

## D. Arabic wording

Run the six standard phrases plus ten new everyday pilgrim phrases (directions, prices, times, illness, lost item, thanks, apology, a number, a question with a name, a two-sentence request). List every output verbatim and mark each word that is Egyptian, Hijazi, Levantine or formal standard Arabic instead of Riyadh Gulf. Report the rate. Also run five Arabic-to-English turns in different dialects as input and report any that were misunderstood.

## E. Interface (the reviewer's redesign and polish)

Look at the live preview at 320x568, 375x812, 390x844, 844x390 and 1280x800, Arabic and English, dark and light, both layouts. Report with a screenshot path for each finding:

- Anything clipped, overlapping, truncated, misaligned or off-screen. The half-disc voice field, the first prompts above the buttons, the listener card and the taller talk buttons are the new risks.
- Text contrast below AA on the orange and blue fills and on the dimmed button.
- Right-to-left faults: mirrored things that should not be, unmirrored things that should, punctuation at the wrong end, mixed Arabic and Latin lines.
- States that look the same but mean different things, and states with no visible feedback for more than a second.
- Leftover wording from older designs: "Hold", the old name "Alo/ألو", mode names, anything a user can reach.
- Face-to-face layout: does it still work with tap-to-talk and the new styles, or was it left behind?
- Landscape and desktop: were they considered at all in the redesign?

## F. Things nobody has checked

- Installed-app behaviour: offline page, update after a new deploy (does a phone keep the old version, and for how long), icons and name on the home screen.
- A ten-minute conversation: memory growth, the idle pause, session renewal, the rate limit, cost per conversation in credential units.
- Accessibility with a screen reader in both languages: is the latch state announced?
- Dead code, unused tokens, unused assets, tests that assert nothing, docs that contradict the code, after three days of fast changes.
- Anything in the last five commits you would not have merged if someone else had written it.

# Limits

- Live Gemini sessions: 40 at most. Speech requests: 60 at most. Use fixtures for everything else.
- No subagents. Read what you need; do not re-run whole suites more than once.
- The only file you create or change is the report. Screenshots go under `docs/qa/audit/`. Never commit real audio, transcripts of real users, keys or passcodes; the test phrases above are fine.

# The report

Write `docs/qa/audit-report.md`, commit and push only that file and its screenshots. Structure:

1. **Top ten defects**, worst first. One line each: what a user would experience, severity (broken / wrong / confusing / rough), evidence type, how sure you are.
2. **Findings by area A to F.** For each finding: what you did, what happened, what should have happened, evidence type, file and line if known, and the smallest fix you would propose. Do not apply it.
3. **Decisions questioned.** For each of: 350 ms tap line, 1.6 s quiet rule, removing the mode choice, disabling the microphone during playback, the jitter buffer, the second speech model, sentence-by-sentence speaking, the Riyadh instruction: your three answers (why, strongest case against, what would settle it).
4. **Numbers.** Every measurement as a table with the number of runs and the range.
5. **Not verified.** Everything you could not test and why, especially anything that needs a real phone or a human ear, written as exact steps the owner can do on an iPhone in under ten minutes.
6. **Budget used.**

Your chat message at the end is the Top ten list and the path to the report, nothing else.
