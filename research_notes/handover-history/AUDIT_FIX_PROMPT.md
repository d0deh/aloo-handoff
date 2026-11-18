# Goal

Fix what your audit found (`docs/qa/audit-report.md`). The reviewer has read the top ten and made the design decisions below; implement those decisions, do not substitute your own. Work on `redesign`, redeploy `alo-next`. Leave `alo-test`, the passcode and the visual style alone. Do not stop to ask questions.

Every fix gets a fixture test that failed before and passes after. Keep every audio invariant in `AGENTS.md`.

# Part 1: when a turn ends (audit items 2, 3, 6)

The reviewer's first latch was too simple. Replace its rules with these.

**Tap or hold.** A press shorter than 800 ms is a tap and latches. Only a press of 800 ms or longer ends on release. A slow tapper must never have their turn closed as they lift their finger.

**What counts as speech.** Use two signals, and treat either as evidence that the person is speaking:
- The provider's live source transcript growing. Noise does not produce words, and quiet speech does, so this is the stronger signal.
- Microphone energy clearly above a **rolling** noise floor: a low percentile of the last few seconds, compared as a ratio, not the all-time minimum plus a fixed step. A steady loud background must become the floor within a few seconds.

**When the latch closes by itself.**
- After speech has been detected: when there has been no transcript growth for 2.5 s **and** energy has been at the floor for 2.5 s. If energy never settles (loud place) but the transcript has not grown for 4 s, close anyway.
- If no speech at all within 7 s: close through the existing nothing-heard path, with its message.
- Hard cap 30 s, unchanged.
- A second tap closes at once, unchanged.

Put the numbers in one place with a comment for each. Test with the audit's own cases: a 2 s thinking pause mid-sentence (must stay open), quiet speech (must be captured), steady loud noise with a short sentence (must close within about 4 s of the last word), speech starting 5 s after the tap, a cough, a 500 ms press.

**Tell the user it can be stopped.** While latched, the speaker's button label reads "tap to finish" in their language (all ten languages), in place of the language name, and returns to the language name afterwards.

# Part 2: what the screen shows between speaking and hearing (items 7, 9, 8)

- **Item 7.** Closing a turn with a second tap currently suppresses the full-size listener card, because that tap also runs the card's dismiss handler. A closing tap must not dismiss a card that has not opened yet. The card opens for every completed turn however the turn ended.
- **Item 9.** While translating, a talk button that can be tapped must look tappable: it keeps its solid fill. Only a button that truly cannot be used is grey. The speaker's own button shows activity (reuse the existing meter bars as a slow pulse; no new decoration). The conversation area keeps the speaker's words on screen and adds one muted line under them in the listener's language saying the translation is coming. It is never blank.
- **Item 8.** When a caption is longer than the area, keep the newest text in view as it arrives, and when the user has scrolled away show the existing scroll affordance at the edge that has more text. Check Arabic at 320x568.

# Part 3: Saudi voice (items 1, 4, 10)

- **Item 1.** Split text for speech only at sentence-final punctuation (`.`, `!`, `?`, `؟`, `…`) followed by a space or the end of the turn. Never split inside or next to a number, a price, a time or an abbreviation, and never send a fragment shorter than a few words unless the turn is complete. Text with no punctuation is sent whole when the turn completes. If the model revises text that has already been sent, do not speak it twice. Test with the price phrase from the audit, a time, a decimal, a name, and unpunctuated text.
- **Item 4.** If a later speech request fails: retry it once; if it fails again, speak the remainder with the live model's audio for that turn if it is still available, otherwise show the text with the existing "no sound, read the text" style message. Never report that no audio arrived when part of the turn was heard, and never remove replay of what was already spoken.
- **Item 10.** Reduce the added delay where it is ours: open the speech request on the first complete sentence without waiting for the turn to finish, keep the connection warm between turns, and start playback on the first audio bytes. Report the new range for a short phrase, a long sentence and a two-sentence turn.
- **Make Saudi the default.** The owner compared both by ear and chose Saudi. New and existing devices get Saudi unless they explicitly picked Live on `/debug`; "Live" stays there as the other option. Because it is now what every user hears, it must degrade safely:
  - If the speech service refuses, is rate limited, times out (set a short timeout for first audio) or the daily budget is spent, that turn falls back to the live model's Arabic audio without the user doing anything and without speaking anything twice. After repeated failures, stay on Live for the rest of the conversation and try Saudi again on the next one.
  - Work out, from the speech model's documented free-tier limits and the app's own limits, how many Arabic turns a day and per minute the Saudi voice can serve. Set the server limits to match, and put the numbers in the run report so the owner knows when testers will start hearing the Live voice.
  - Update the privacy policy and the consent text: translated Arabic text is sent to a second Google speech model to be read aloud. Update CSP only as far as needed.
  - The audible-on-mute, replay, interruption and late-output rules must hold on both the Saudi path and the fallback.

# Part 4: stalls on a bad connection (item 5)

Gaps of 255 to 751 ms mean the buffer runs dry and resumes mid-word. Make the jitter buffer adaptive: after an underrun, hold playback until a larger cushion is rebuilt (grow the target in steps to about 600 ms, shrink slowly when the connection is clean), and resume at a chunk boundary. One clean pause is better than several stutters. Test with the audit's packet-delay fixtures and report gaps before and after.

# Part 5: the rest of your report

Fix every other finding you marked broken or wrong that takes under about thirty lines. List the ones you leave, with one line each on why.

# Standard for every fix

- Fix the cause, not the symptom the audit happened to catch. Before changing code for an item, reproduce it with the audit's fixture and write down the cause in one line; if the cause is different from what this prompt assumes, follow the evidence and say so.
- Do not fix an item by loosening a test, adding a delay, or special-casing the audit's exact input. A fix for the price phrase must hold for any number; a fix for a 2 s pause must hold for 1.5 s and 2.4 s.
- After each part, try to break your own fix with two inputs the audit did not use, and add them as tests.
- Where two fixes interact (turn-ending rules with the Saudi sentence splitter; the adaptive buffer with interruption and late-output dropping), test them together, not only alone.
- When all parts are done, rerun every reproduction from the audit's top ten and state for each: gone, improved with numbers, or still present. "Still present" is an acceptable answer; a false "gone" is not.

# Budget

- No subagents, no new audit, no screenshot matrix, no restyling.
- Live sessions 20 at most, speech requests 30 at most.
- Only touched tests while working; the five checks once before the last commit. One commit per part.
- Run-report section at most 20 lines. Final message at most 15 lines: the preview link, one line per part with its before and after numbers, what you left unfixed, what needs a real phone or a human ear.
