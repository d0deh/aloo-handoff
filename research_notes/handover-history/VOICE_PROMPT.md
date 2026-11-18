# Goal

The owner and a second tester used the `alo-next` preview on real phones. Three complaints about the translated voice, in their order of importance: it is laggy or choppy, it sounds robotic, and the Arabic still has an Egyptian accent. Find the cause of each and fix it. Work on `redesign`, redeploy `alo-next`. Leave `alo-test`, the passcode and the visual design alone. Do not stop to ask questions.

You cannot hear audio, so do not claim a voice "sounds" better. Measure what can be measured, and for the rest give the owner a switch to compare by ear.

# Part 1: laggy or choppy playback

Treat this as a playback bug until proven otherwise. Instrument one live Arabic and one live English turn and report numbers before and after:

- Gaps and overlaps between scheduled output chunks (underruns), and how many chunks start late.
- The output sample rate from the provider versus the `AudioContext` rate, and how the conversion is done.
- Main-thread long tasks during playback (caption fitting, the level meter loop, layout work).
- Time from first audio chunk received to first sample heard.

Likely fixes, apply what the numbers support: schedule chunks gaplessly on the audio clock with a small jitter buffer (start around 150 to 250 ms and tune), never schedule in the past, resample correctly or create the context at the provider's rate, and move anything heavy off the playback path. Keep every audio invariant in `AGENTS.md`. Add regression tests with fixture audio that fail on a gap or an overlap.

# Part 2: robotic sound

Check these causes in order and report which ones were true:

1. **Phone call audio mode.** On iPhone, an open microphone with echo cancellation puts the whole audio session into voice-chat mode, and all playback then sounds thin and processed. Capture is already gated during playback, so the microphone does not need to be live then. Try, behind a guard and with a fallback: releasing or disabling the capture track for the length of playback, and on browsers that support it setting `navigator.audioSession.type` to `playback` while playing and back to `play-and-record` before capture. Make sure the next tap still starts capture immediately; measure the added delay.
2. **Processing we apply ourselves:** gain stages, clipping, wrong bit depth or endianness in the PCM conversion, a playback rate other than 1, double resampling.
3. **Part 1's gaps,** which can sound robotic on their own.
4. **The model's own voice.** The live translate model imitates the speaker's voice and its documentation says this can be inconsistent. If 1 to 3 are clean, say so plainly: this part can only be fixed by Part 3's second voice.

# Part 3: Egyptian accent

Facts already established: `gemini-3.5-live-translate-preview` accepts only `ar` for Arabic and documents no voice or accent setting. The system instruction now asks for Riyadh Gulf Arabic and the wording did change («وين المدخل؟»), but the owner still hears an Egyptian accent. So the words are steerable and the voice is not.

Build a second way to speak Arabic and let the owner compare:

- Keep the live model for understanding and translating. For Arabic output only, take the translated Arabic text and have a separate text-to-speech voice read it, with the live model's Arabic audio muted.
- First choice is a Gemini text-to-speech model on the existing key, so no new account is needed. **Read the current Google documentation before choosing**: confirm the model id, that it supports Arabic, how a Saudi or Gulf accent is requested (voice name, language code such as `ar-SA`, or a style instruction), whether it streams, and its free-tier limits. Do not guess model names or parameters. If Gemini text-to-speech cannot produce a Gulf accent, say so and name the best alternative with a real Saudi voice (for example a cloud voice tagged `ar-SA`) and what the owner would need to sign up for; do not create accounts.
- The key stays on the server. Add an authenticated, rate-limited route that streams audio, with the same access check, limits and CSP discipline as the existing routes. Send it only the translated text for the current turn; never log or store the text or the audio.
- Start speaking sentence by sentence as the translated text arrives, so the extra delay is small. Measure the delay against the current path.
- All playback rules still apply: gate capture first, a tap interrupts at once, late audio from an old turn is dropped, replay works.
- Ship it as a switch on `/debug` named "Arabic voice": "Live" (current) and "Saudi" (new). Default stays "Live" in this run. The owner will pick by ear.
- English and the other languages are untouched.

This is an owner-approved, explicit addition of a second model for speech only. It is not a change of the translation model.

# Budget

- No subagents, no hostile self-review, no screenshot matrix, no design changes.
- Live sessions: 20 at most, plus at most 30 text-to-speech requests.
- Run only the tests you touch while working; the five checks once before the final commit. One commit per part.
- Run-report section at most 20 lines. Final message at most 15 lines.

# Done when

- All five checks pass; pushed; `alo-next` redeployed.
- Your final message gives: the preview link; for Part 1 the before and after numbers; for Part 2 which causes were real and what changed; for Part 3 the model and voice chosen, the added delay, and exactly how the owner switches between "Live" and "Saudi" on their phone; what you could not confirm. Never claim something you did not observe.
