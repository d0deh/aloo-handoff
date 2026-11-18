# Tarjimak review

**Safe to put in front of real testers: no.**
Top reason: the moment provider keys are added, `/api/session` lets anyone on the internet mint paid sessions with no rate limit, and open sessions never time out.
Second reason: the default provider (OpenAI) produces silent translated audio in Chromium, and nothing in this repo has ever run against a live provider.

Reviewed at commit `79170a4` on 12 November 2026. Unit tests: 48/48 pass (rerun). E2E tests were not rerun. Provider code was compared with the live OpenAI and Gemini documentation on the same date.

---

## Critical

### C1. The credential route is open to abuse
`src/app/api/session/route.ts:36-38`, `src/server/session.ts:23`

- The only gate is an `Origin` header comparison. Any script can send `Origin: https://tarjimak.vercel.app` and pass. There is no rate limit, no per-IP or global cap, and no tester gate.
- Each call mints two credentials. The OpenAI secret lives 60 seconds but can open more than one session in that window, and a session keeps running after the secret expires. OpenAI bills `gpt-realtime-translate` at $0.034 per minute of audio per session.
- Why it matters: a loop against this route runs up the bill on both keys with nothing to stop it.
- Fix: add a per-IP and a global rate limit on the route (a shared store, not in-memory), plus a daily mint budget that returns 503 when exceeded. For the tester phase, also require a shared tester passcode exchanged for a signed HttpOnly cookie before minting.

What is fine here: the 60-second OpenAI TTL, Gemini `uses: 1` with a 60-second new-session window, locked server-side session config, sanitized error bodies, and `no-store` headers.

### C2. OpenAI translated audio is silent in Chromium
`src/browser/openai-transport.ts:78-91`

- The remote WebRTC track is fed only into `createMediaStreamSource`. Chromium does not deliver remote WebRTC audio to Web Audio unless the stream is also attached to a media element.
- Verified by experiment in Chromium 156 with a loopback peer connection and a sine source: RMS at the analyser was 0.0000 without a media element and 0.71 with a muted `<audio>` element attached to the same stream.
- Why it matters: on Chrome and Android, every OpenAI turn will receive captions but no audio, wait 12 seconds, and end with "No translated audio arrived". OpenAI is the default provider.
- Fix: in `ontrack`, also assign the stream to a muted `Audio` element held on the transport and released in `close()`. Add a browser test that pushes real audio through a loopback peer connection into this transport.

### C3. Sessions never time out, and the screen is kept awake
`src/core/conversation.ts` (no idle timer anywhere), `src/app/page.tsx:60`, `public/openai-audio-worklet.js:34-51`

- Once connected, both provider sessions stay open until someone taps Pause or End. Wake Lock prevents the screen from sleeping, so the hidden-tab pause never fires on a phone left on a table.
- The OpenAI source worklet streams silence continuously, and OpenAI bills by audio duration. Two sessions idle cost about $4 per hour per forgotten phone.
- Fix: auto-pause after a short idle period with no turn (two to three minutes), using the existing `pause()` path so Resume stays a fresh user action.

---

## Should fix

### S1. Turn completion is a quiet timer that drops and misattributes output
`src/core/conversation.ts:287-300`, `:251-261`, `:234-243`, `:123`

- A turn completes 350 ms after playback drains (or 1,100 ms after the last event). Anything the provider sends after that is discarded because `this.turn` is null. The listener gets a truncated translation with no sign that anything is missing.
- If the same person speaks again, late audio and captions from the previous utterance are accepted into the new turn, because nothing identifies which utterance a delta belongs to.
- Gemini does send `turnComplete`, but the handler only restarts the same timer.
- Fix: for Gemini, complete the turn on `turnComplete`/`generationComplete` and keep the timer only as a fallback. For OpenAI, lengthen the quiet window and discard deltas for a guard period after a turn closes instead of letting them join the next one.

### S2. An accidental tap locks both talk buttons for 12 seconds
`src/core/conversation.ts:150-153`, `:292`

- Releasing with no detected speech still enters "translating" and waits the full `NO_OUTPUT_MS`, then shows "No translated audio arrived".
- Fix: in `release`, if `turn.hasVoice` is false, cancel the turn immediately and return to ready.

### S3. The end of each held utterance is clipped
`public/capture-worklet.js:8-12`, `src/browser/audio.ts:63`, `:73-78`

- On release, the worklet discards its partial 100 ms buffer and the generation bump drops any packet already in flight. Up to about 200 ms of final speech never reaches the provider.
- Why it matters: people release as they finish the last word. Lost word endings change translations.
- Fix: keep capturing for about 250 ms after release (flush the partial buffer) before gating the mic.

### S4. Holding longer than 20 seconds silently stops listening
`src/core/conversation.ts:64`, `:158-163`

- `MAX_TURN_MS` ends input while the button is still held. Hold mode shows no message; the rest of the sentence is dropped.
- Fix: raise the limit for hold mode and show a visible "limit reached" state when it triggers.

### S5. Streamed audio is scheduled with no jitter buffer
`src/browser/audio.ts:89`, `src/browser/openai-transport.ts:94-113`, `public/openai-audio-worklet.js:34-51`

- OpenAI audio arrives in 20 ms frames through the main thread and each is scheduled only 15 ms ahead. Any main-thread delay over 15 ms (a caption render is enough) inserts a gap. The same applies in the other direction: the mic-to-WebRTC queue plays silence whenever a 100 ms packet arrives late.
- Why it matters: OpenAI will sound choppier than Gemini for reasons that are the app's, which biases the provider comparison.
- Fix: buffer 150 to 200 ms before starting playback of a stream, and prime the outbound queue by about 60 ms.

### S6. Gemini conversations die every 10 minutes
`src/providers/gemini.ts:52-61`, `:136`

- Google's ephemeral-token guide says a Live connection lasts about 10 minutes and requires `sessionResumption` to continue. The setup message does not enable it, and `goAway` is treated as a fatal error with the generic "Could not connect" text.
- Fix: enable `sessionResumption` in both the token constraints and setup, and on `goAway` while idle move to the paused state with a clear "session timed out, tap Resume" message.

### S7. No handling of iOS audio interruptions
`src/browser/audio.ts:56-59`

- Only track `ended` is handled. There is no `AudioContext.onstatechange` and no track `mute` handler. A phone call, Siri, or a route change can suspend the context or mute the track while the UI still shows Ready.
- Fix: on context state other than `running`, or on track `mute`, call the controller's pause path.

### S8. The latency numbers do not measure what the provider choice needs
`src/core/conversation.ts:152`, `:228`, `:239`, `:275`, `:318-319`

- "First caption" takes whichever arrives first, source transcript or translated transcript. These are different things and differ by provider. Stale deltas from the previous utterance (S1) can also set it to near zero.
- "End of speech to audio" is measured to playback start, and playback is held until release. When translated audio is already buffered, the number is just how long the person kept holding after their last word plus 15 ms. In Auto it has a fixed 600 ms floor from the VAD hangover. Neither reflects provider speed.
- Fix: record three separate provider-side timestamps per turn (first source caption, first translated caption, first translated audio *received*), each relative to speech onset, and show those on `/debug`. Keep playback onset as a separate column.

### S9. The second person never sees the consent notice or labels they can read
`src/app/page.tsx:91`, `:101`, `:113`

- Consent is stored once per device, in Arabic or English only. The pilgrim handed the phone has their voice sent to a third party with no notice.
- The status text and the hold-button label in each panel use the interface locale, not that panel's language. A Mandarin speaker sees an Arabic button label.
- Fix: render each panel's status and button text in that panel's language, and show a one-line processing notice in the second person's language at session start.

### S10. Several failures show the wrong message
`src/app/page.tsx:24-31`, `:122`, `src/providers/openai.ts:34-37`

- `mic_unavailable` (mic unplugged or taken by another app) shows "Could not connect to the translation service".
- Fallbacks `long_utterance` and `no_translation` both display "Speaker not identified."
- Any OpenAI `error` event, including non-fatal ones, tears down the whole conversation.
- Fix: map `mic_unavailable`, `session_expired`, `long_utterance` and `output_too_long` to their own strings, and only fail the session on OpenAI errors that close it.

### S11. The OpenAI path will not port to React Native as built
`src/providers/openai.ts:30-41`, `src/browser/openai-transport.ts`

- The provider module itself is clean, but it only handles transcript events. The SDP exchange, data channel and the capture of remote audio into PCM all live in the browser transport and depend on AudioWorklet, which React Native does not have.
- Fix: add the documented WebSocket mode to the provider (`session.input_audio_buffer.append`, `session.output_audio.delta`, `session.close`, 24 kHz PCM16) so the same PCM-in, PCM-out contract works on both platforms.

---

## Minor

- `src/core/conversation.ts:329-341`: Pause and backgrounding stop provider sessions but keep the mic stream open (tracks disabled), so the browser's recording indicator stays on while paused.
- `src/server/session.ts:25`: `noise_reduction: near_field` is meant for close microphones. A phone held between two people is closer to `far_field`.
- `src/server/session.ts:40`: OpenAI's guide sends an `OpenAI-Safety-Identifier` header. It is not sent.
- `src/server/session.ts`: no `import 'server-only'` guard on the module that reads keys.
- `src/app/debug/page.tsx`: `/debug` is described as local-only but is reachable on the deployed site. It only touches local storage, so the risk is low.
- `next.config.ts`: no Content-Security-Policy header.
- `src/core/conversation.ts:168`: Auto mode uses a fixed RMS threshold with no noise-floor adaptation.
- `src/browser/audio.ts:98-104`: one `setTimeout` is created per audio frame for the start callback; only the first is needed.

---

## Areas that are fine

- **Secrets in the browser:** none found. Keys are read only in the route; the built client chunks contain no key names and no source maps.
- **Server privacy:** the server sees only provider and language codes. No audio, transcripts or logging.
- **Mic versus playback gating (code logic):** sound in both modes. Capture is gated before any playback or replay, at three layers (track, worklet, controller).
- **Cleanup:** End, unmount, `pagehide`, errors and failed starts all stop tracks, close the context and close provider sessions.
- **OpenAI protocol:** endpoints, client-secret body, data channel name and event names match the current guide and API reference.
- **Gemini protocol:** endpoint, token route, audio formats, `audioStreamEnd` and `languageCode` match the current API reference.
- **One session per direction:** correct for both providers.
- **Provider modules:** no DOM, React, Next.js or Node imports.
- **Consent dialog and live-mic indicator:** both exist and reflect real state.
- **RTL:** each panel sets `dir` from its language; mixed-direction secondary captions use `dir="auto"`.
- **Metric storage:** timings and language codes only, local to the device.

---

## Unverified

- **Gemini setup shape.** The translate guide's raw WebSocket sample puts `inputAudioTranscription` and `outputAudioTranscription` inside `generationConfig`, and its REST token sample uses `liveConnectConstraints`. The code puts them at `setup` level and uses `bidiGenerateContentSetup`, which matches the API reference. One live call is needed to know which is accepted. If the code is wrong, no captions arrive and Auto mode cannot pick a direction.
- **Gemini language code for Mandarin.** `normalizeLanguage` handles `zh-*`. If the service returns `cmn-*`, every Mandarin Auto turn is rejected as ambiguous.
- **Safari and the C2 bug.** Whether Safari delivers remote WebRTC audio to Web Audio without a media element was not tested.
- **iOS playback loudness.** The mic stream stays open for the whole session; iOS commonly lowers or reroutes Web Audio output while capture is active. Needs a real iPhone.
- **Echo tail.** The mic reopens 350 ms after the last buffer ends by the audio clock. Output latency on Bluetooth or some Android devices may exceed that, letting Auto mode hear the end of its own playback.
- **How often S1 truncates.** The drop logic is verified; whether provider pauses actually exceed the quiet window needs live audio.
- **Origin check off Vercel.** `request.nextUrl.origin` behind another reverse proxy may not match the public origin and would reject every request.
- **OpenAI maximum session length.** Not found in the docs read; there is no handling for it either way.
- **Arabic shaping on real phones in the rotated panel.** Still pending, as the repo already states.

---

## Prompt for the builder

```
You are fixing review findings in Tarjimak. Do them in this order. Commit after each. Do not change behavior outside each item. Run build, lint, typecheck, unit and e2e tests before each commit.

1. Protect /api/session (src/app/api/session/route.ts). Add a per-IP and a global rate limit backed by a shared store, and a daily mint budget that returns 503 when exceeded. Add a tester passcode exchanged for a signed HttpOnly cookie, and require that cookie before minting. Keep the existing origin, content-type and size checks.

2. Fix silent OpenAI audio in Chromium (src/browser/openai-transport.ts, ontrack). Also attach the remote stream to a muted Audio element held on the transport, and release it in close(). Add a Playwright test that sends real audio through a loopback RTCPeerConnection into this transport and asserts non-zero samples reach handlers.audio.

3. Add an idle auto-pause to ConversationController: if no turn starts for 2 to 3 minutes while ready, call the existing pause() path. Resume must remain a user action.

4. Fix turn completion (src/core/conversation.ts). For Gemini, complete the turn on turnComplete/generationComplete and keep the quiet timer only as a fallback. For OpenAI, lengthen the quiet window. After a turn closes, discard captions and audio from that session for a guard period so they cannot join the next turn.

5. In release(), if turn.hasVoice is false, cancel the turn at once and return to ready. Do not wait NO_OUTPUT_MS.

6. Stop clipping the end of held speech: keep capturing about 250 ms after release and flush the capture worklet's partial buffer before gating the mic.

7. Raise MAX_TURN_MS for hold mode and show a visible message when the limit ends input.

8. Add a jitter buffer: start stream playback only after 150 to 200 ms is queued (src/browser/audio.ts), and prime the OpenAI outbound source queue by about 60 ms.

9. Gemini: enable sessionResumption in the token constraints and the setup message. On goAway while idle, go to paused with a "session timed out, tap Resume" message instead of the generic error.

10. In BrowserAudio, handle AudioContext statechange (anything other than running) and track mute by triggering the controller's pause path.

11. Metrics: record first source caption, first translated caption and first translated audio received as separate timestamps relative to speech onset. Show them on /debug and in the CSV. Keep playback onset as its own column.

12. Render each conversation panel's status and hold-button text in that panel's language, and show a one-line audio-processing notice in the second person's language at session start.

13. Error text: give mic_unavailable, session_expired, long_utterance and output_too_long their own messages in both locales. Only fail the session on OpenAI error events that close it.

14. Add the documented WebSocket mode to src/providers/openai.ts (session.input_audio_buffer.append, session.output_audio.delta, session.close, 24 kHz PCM16) behind the existing transport injection, so the provider works without WebRTC or AudioWorklet.

Then make one live call per provider and record the result in docs/acceptance.md: confirm Gemini accepts transcription config at setup level with bidiGenerateContentSetup, and note the exact languageCode it returns for Mandarin.
```
