# Goal

Change how a conversation is laid out and paced, because the owner tested the preview with a second person and it felt awkward and unnatural, even with the phone flat between them. Then close the issues left open by your last self-review. Work on the `redesign` branch, redeploy `alo-next`, verify on the live preview. Leave `alo-test` and the passcode alone. Do not stop to ask questions; record decisions in `docs/run-report.md`.

Read `AGENTS.md`, `DESIGN.md`, the project skills, `docs/qa/self-review.md` and the last section of `docs/run-report.md` first. A test for each behavior change, all five checks before each commit, one commit per part. 30 more live Gemini sessions are authorized through the existing budget mechanism. Keep the visual system (tokens, Readex Pro, two voice colours, voice fields, motion tokens); this run changes structure, not style.

# Part 1: upright conversation as the default

The split screen with one half upside down only suits a phone lying on a table, and even there each person gets less than half the screen. In real use one person holds the phone. Build an upright view and make it the default; keep the split view as an option.

**Upright view**
- Everything faces the holder. From top to bottom: a slim top bar, the conversation area, the talk controls.
- **Talk controls:** two large buttons side by side at the bottom, one per person, each in that person's voice colour, each labelled with its language in its own script and a microphone icon, each at least 72 px tall. Hold to talk works exactly as before. While one is held it grows and fills with its colour and shows the live level; the other dims. The voice field rises from the pressed button's side of the screen. In Auto mode the two buttons become one listening surface that shows which language it heard.
- **Conversation area:** the current exchange is the focus: the translation very large, the speaker's own words smaller and muted above it, each marked with its person's colour. Earlier exchanges scroll upward as a quiet thread so people can look back. Keep the thread in memory only, for this conversation; it is cleared on End and never stored or logged. Long text wraps and the area scrolls; no line is ever cut in half at an edge.
- **Show to the other person:** when a translation starts playing, it takes over the screen in the largest size that fits, in the listener's language and colour, laid out to be read by someone the phone is turned toward. It stays until the next press or a tap. This is how the listener reads it in a loud place, so it must be legible at arm's length: test the size with the longest realistic sentences in Arabic and English.
- **Top bar:** end, pause or resume, replay, mute, and a control that switches between upright and face-to-face. Icon buttons, 48 px, labelled for screen readers. Messages that used to grow the centre dock (paused, limit, errors, no signal, microphone denied) appear as one sheet in the same place for every state, in both people's languages.
- **Landscape and wide screens:** the two people's content sits side by side with the controls beneath; nothing cramped, no unused bands. Fix the cramped landscape Home in the same pass.

**Face-to-face view**
- Keep the current split view, reachable from the top-bar control, remembered per device. Fix what made it awkward flat on a table: check from each side that a person sees only what is theirs to read, that the centre controls are reachable and readable from both sides, and that the far half is as comfortable as the near half. Say what you changed.

**Transitions:** Home's two tiles become the two talk buttons in the upright view; switching views moves the same elements, nothing pops. Reduced motion gets instant changes.

Update Home if the mode or layout choice belongs there. Update the tester guide.

# Part 2: no dead time between turns

After a translation finishes playing, the talk buttons stay blocked for 3 to 5.5 seconds. In a real exchange that feels broken.

- In hold mode a press is a deliberate act, so do not make people wait. Pressing a talk button during translated playback or during the post-playback guard must stop playback at once, close the old turn, and start capturing the new one. Capture still opens only after playback has stopped and the output queue is cleared.
- Late output from the old turn must never be heard or captioned as part of the new turn. Attribute output to its turn and drop anything that belongs to a closed one. If that cannot be done safely on one session, find the cheapest correct way and explain it.
- Without a press, the buttons should show ready as soon as playback ends plus the minimum echo tail. Target: ready within 1 second of playback end in hold mode, and an interrupting press accepted within 150 ms. Measure both on the live preview before and after, in both directions, over at least six turns.
- Auto mode cannot rely on a press; keep it safe, shorten what the measurements allow, and report the number.

# Part 3: first word

Your last check could not tell clipping from rewording. Settle it with evidence that can: on the live preview, for cold-start and warm turns, in Hold and Auto, in English and Arabic, record the audio actually sent to the provider (in memory, for the test only) and compare its first 300 ms with the source sample, and compare the returned source caption's first word with the sample's first word. Report clipped or not clipped per case. Fix any clipping at its cause (pre-roll, gate timing, worklet start, cold audio context) with a regression test.

# Part 4: leftovers from your self-review

- `/debug` at 320 px: repeated one-turn metrics and the wrapping disclosure marker.
- Any caption edge case not removed by the new layout.
- Anything else still listed as remaining in `docs/qa/self-review.md`.

# Part 5: review it again

Repeat the hostile self-review from the last run on the new layout, on the live preview: every screen and state at 320x568, 375x812, 844x390 and 1280x800, Arabic and English, dark and light, both views; the same list of ways to break it, plus switching views mid-turn and interrupting playback repeatedly. Run a live ten-turn conversation alternating directions with interruptions. Append to `docs/qa/self-review.md` with severity and screenshots; fix everything broken or confusing; update the project skills with what you learned.

# Done when

- The live preview opens in the upright view, face-to-face is one tap away, and you have seen live translations in both directions and a successful interruption on it after the last deploy.
- All five checks pass on the final commit; pushed.
- `DESIGN.md`, `AGENTS.md`, `README.md`, `docs/acceptance.md` and the tester guide are current.
- `docs/run-report.md` has a new dated section under 45 lines: what changed in each part, the before and after timings, the first-word result per case, flaws found and fixed in Part 5, what remains, live sessions used.
- Your final chat message starts with the preview link, then the five worst remaining flaws in plain words. Never claim something you did not observe.
