# How a conversation works

Two people share one phone. Each picks the language they will speak. Imagine a pilgrim asking in English where the entrance is. On a fresh installation, person A speaks Arabic and person B speaks English. Person B taps English and asks the question. Aloo displays the words, puts the Arabic translation on person A’s side and plays it. Person A can then reply using the Arabic control. The same conversation can be read upright or with the far half rotated for the person across the phone.

This walkthrough follows the version numbered **1.2** in the application source. The detailed request formats, limits and data inventory are in the [API reference](api.md). The runtime enters through [Home](../../src/app/page.tsx) and displays the session through [Conversation](../../src/app/conversation-view.tsx).

## Where the work happens

```mermaid
flowchart LR
    People["Two speakers on one phone"] --> UI["Home and conversation"]
    UI --> C["Turn controller or GPT Voice controller"]
    C <--> Audio["Microphone and playback"]
    C --> API["Aloo server"]
    API --> Access["Tester access and usage counters"]
    API --> Setup["Provider credential or call setup"]
    C <-->|"voice and captions"| Provider["Google or OpenAI"]
    C -->|"translated Arabic text, Saudi voice only"| TTS["Aloo speech route"]
    TTS <-->|"text to speech"| Google["Google speech model"]
    TTS -->|"streamed speech"| Audio
```

| Layer | What it owns | Start reading |
| --- | --- | --- |
| Next.js App Router and React | Home, Settings, Measurements, consent and access dialogs, active-session controls, participant-specific text direction, install, privacy and terms screens | [App routes](../../src/app), [Home](../../src/app/page.tsx), [Settings](../../src/app/settings/page.tsx) |
| Conversation rules | Who is speaking, when a turn ends, which captions and audio belong to whom, replay, fallback and timing measurements | [Turn controller](../../src/core/conversation.ts), [tap decisions](../../src/core/tap.ts), [GPT Voice fragment handling](../../src/core/gpt-live.ts) |
| Provider protocols | Provider-specific setup, audio frames and events. These modules accept host-supplied transport interfaces, so they can be exercised with deterministic fixtures | [Provider contracts](../../src/providers/types.ts), [Gemini](../../src/providers/gemini.ts), [OpenAI](../../src/providers/openai.ts) |
| Browser media | Permission, audio-device access, microphone packets, WebSocket, WebRTC, playback queues, sound levels, interruptions and local preferences | [Browser adapters](../../src/browser), [capture worklet](../../public/capture-worklet.js), [WebRTC worklets](../../public/openai-audio-worklet.js) |
| Server and host | Tester cookie, provider availability, credential issuance and speech relay. On Cloudflare, a private SQLite-backed Durable Object keeps usage counters and GPT Voice close deadlines | [API routes](../../src/app/api), [server implementation](../../src/server), [Worker](../../cloudflare/worker.ts), [Durable Object](../../cloudflare/rate-limit.ts) |

## Pick a language pair and a service

The interface can use Arabic or English independently of the two languages spoken. Swapping languages reverses the two roles. Selecting the other person’s language also swaps them, keeping the pair distinct. Settings and the language picker check support in both directions. The first-visit defaults are Gemini, Arabic ↔ English, Tap, upright layout, dark appearance and Saudi Arabic voice. Returning users keep their saved selections. [Settings and migration](../../src/core/settings.ts) · [Language list](../../src/providers/languages.ts) · [Theme initialization](../../src/app/preferences-script.ts)

| Service in Settings | Supported conversation languages in this build | What happens during a session |
| --- | --- | --- |
| Gemini | Arabic, English, Mandarin Chinese, Urdu, Hindi, Indonesian, Turkish, French, Spanish, Bengali | Two target-specific Google connections. Tap directs the turn to one. Auto can send speech to both, then select the direction from language evidence. Arabic output can use Live or Saudi voice. |
| GPT | English, Mandarin Chinese, Hindi, Indonesian, French, Spanish | Two OpenAI translation connections using WebRTC. Tap chooses the speaker explicitly. Auto requires distinguishable writing systems and can request a manual turn if the direction is uncertain. |
| GPT Voice | The same ten listed for Gemini | A single continuous, hands-free OpenAI interpreter session. Independent instructions name both languages. The controller disables Tap and replay for this path. |

The list describes what this build permits. Real comprehension, natural delivery and accuracy across all pairs still require human evaluation. API availability flags indicate that the server has a key configured. They do not measure provider uptime, quota, permission or model quality. [Pair validation](../../src/providers/languages.ts) · [Availability route](../../src/app/api/access/route.ts)

## From Start to the first translated reply

1. Home loads the saved choices and checks tester access and provider availability. Start opens the tester gate if needed. First use asks for consent to external processing. GPT Voice has its own consent record. An unavailable service has a Settings action so the user chooses any change.
2. The Start or Resume gesture unlocks browser audio and starts microphone acquisition before the app obtains paid session credentials. The browser requests mono audio with echo cancellation, noise suppression and automatic gain control. It initially holds the track disabled. Device permissions and available browser audio features determine whether setup can finish.
3. In Gemini or GPT, the controller requests two target-specific credentials, starts both directions and enters Ready. If B presses English, B’s connection is the one targeting A’s Arabic. Tap mode keeps idle capture off. Auto listens for a voiced onset and keeps a short local buffer to preserve the first consonant.
4. Caption events and audio can arrive while someone is still speaking. On the turn-based path, the controller buffers translated audio until the source finishes and the direction is known. It closes capture before sending the chosen reply to playback. Each caption has language/direction metadata where available. Person B’s English source and person A’s Arabic translation can both be read correctly in an Arabic or an English interface.
5. After playback drains, a short guard lets speaker sound die away. A deliberate Tap/Hold press may interrupt a reply. The controller stops queued audio, detaches the old connection and ties new callbacks to the current turn. A late packet from the interrupted reply cannot become the next speaker’s words. Replay uses the most recent completed turn’s in-memory audio with capture off.

[Home and consent](../../src/app/page.tsx) · [Browser audio](../../src/browser/audio.ts) · [Turn state machine](../../src/core/conversation.ts) · [Conversation rendering](../../src/app/conversation-view.tsx)

## Tap, Hold and Auto

**Tap.** A press shorter than 800 ms latches the microphone on lift. A second tap ends the turn. The controller also checks source words and microphone energy against a rolling room-noise floor. By default it waits 2.5 seconds when both words and energy stop, or 4 seconds after an unfinished ending such as “because” or “عشان”. A six-second no-new-words limit after speech prevents room noise keeping a turn open. Seven seconds with no speech or 30 seconds of continuous speech ends the latch. Settings can change the ordinary and unfinished pauses independently. [Tap timing and word list](../../src/core/tap.ts) · [Choices and defaults](../../src/core/tuning.ts)

**Hold.** A longer press releases on lift, with a 60-second turn ceiling. Releasing flushes the worklet’s partial packet and leaves a 250 ms capture tail for the last syllable. A fully silent gesture sends no input. For an actual used direction, a completed Hold turn can immediately request one replacement credential in the background. This saves setup time when that speaker talks again and counts toward the credential budget. If fresh setup is still needed, the controller buffers up to 10.5 seconds while enforcing a 10-second setup deadline. The unused opposite connection can remain ready. [Input, release and replacement ownership](../../src/core/conversation.ts)

**Auto.** An energy threshold starts capture of a turn with up to three recent 100 ms frames. Auto sends input to both target connections. Gemini can supply source-language metadata. The GPT translation path can infer a direction when the pair uses different scripts. The app discards the other direction’s pending audio, asks for a manual direction when evidence conflicts and limits a turn to 20 seconds. The default silence threshold is 600 ms. After a completed Auto turn, the controller discards late output for 800 ms. Five consecutive empty Auto turns pause capture. [Auto direction and completion](../../src/core/conversation.ts) · [Timing settings](../../src/core/tuning.ts)

**Pauses and recovery.** The ready-idle limits are ten minutes in Hold and three minutes in Auto. An independent ten-minute timer counts screen interaction so ambient speech cannot keep a session alive indefinitely. Hiding the page, losing network access or an audio interruption pauses the conversation. Closing the page ends it. During an active conversation, the app requests a screen wake lock where available. Pause releases the mic and connections. Resume or recovery starts from an explicit action. The turn-based conversation preserves earlier text through recovery and clears it on End. [Lifecycle](../../src/app/page.tsx) · [Recovery messages](../../src/core/conversation-copy.ts)

## Audio and language processing

**Gemini.** A browser worklet produces short chunks of device-rate mono samples. A portable converter resamples to 16 kHz PCM16 and sends base64 audio over the constrained WebSocket. One socket targets each language. For Mandarin, the wire target is `zh-Hans`. The same setup is used to constrain the server-issued token and start the socket. The prompt gives the Hajj and Umrah context, requests natural equivalents for idioms and exact names, numbers, prices and times. Arabic targets receive everyday Riyadh guidance. Other targets receive guidance on familiar religious expressions. These are instructions to a model, so a reader should assess the actual output separately. [Gemini setup and prompts](../../src/providers/gemini-instruction.ts) · [Transport](../../src/providers/gemini.ts)

A released Gemini turn gets a paced 1.6-second silence tail by default. The adaptive setting sends between one and three seconds, watching incoming text to decide when to end. These are digital input frames sent to the provider, distinct from the phone's 250 ms microphone tail. The controller accepts explicit provider completion or uses a quiet fallback after output. It has a 12-second no-output guard. Gemini carries both caption streams and PCM replies, typically at 24 kHz. [Wire handling](../../src/providers/gemini.ts) · [Completion rules](../../src/core/conversation.ts)

**GPT translation.** The phone opens two WebRTC peers with ephemeral target-specific credentials. Audio travels via media tracks. The data channel carries input and output transcript deltas. A muted media element activates incoming remote audio for Web Audio. Worklets supply only the selected mic frames and expose received audio to the same gated playback and replay pipeline. The continuous translation protocol has no utterance-complete event. Its 2.5-second output-quiet rule is local to Aloo. A portable authenticated-WebSocket PCM implementation also exists for a potential host such as React Native. The browser selects WebRTC. [Browser WebRTC](../../src/browser/openai-transport.ts) · [Protocol and portable transport](../../src/providers/openai.ts)

**Saudi Arabic voice.** When selected for a Gemini turn targeting Arabic, a second Google model reads the translated wording with a Saudi delivery. The client processes sentence boundaries, cumulative captions and corrections. A short completed reply can use one request. Requests run in order and stream 24 kHz PCM back. The controller holds a bounded copy of the original Gemini reply until Saudi audio begins. If Saudi fails before it speaks, the original voice can play. A failure after partial Saudi playback keeps the text visible and reports partial speech, avoiding a repeated opening. Two failures suppress further Saudi attempts in the conversation. A daily-limit response suppresses them for the rest of the UTC day on that device. [Sentence handling](../../src/core/speech-sentences.ts) · [Client streaming](../../src/browser/arabic-speech.ts) · [Voice fallback and replay](../../src/core/conversation.ts)

**GPT Voice.** The server creates one call for the language pair. The browser sends the microphone track directly over WebRTC and uses the remote track for sound. The native WebRTC jitter buffer handles delivery. A separate analysis branch detects audible replies and closes capture to reduce feedback. After 300 ms of quiet output, a further 250 ms guard precedes reopening. Timestamped transcript fragments form exchanges. An explicit output-language code takes precedence, followed by a script comparison where the two languages can be distinguished. An unresolved side can appear as neutral text in the upright thread. One minute without detected input transcript activity or the five-minute session cap pauses the call. Gleam is the default voice. Marin adds warm, unhurried delivery instructions. [Direct controller](../../src/browser/gpt-live-controller.ts) · [Turn grouping and timers](../../src/core/gpt-live.ts) · [Interpreter instructions](../../src/server/gpt-live.ts)

**Playback quality.** For the turn-based paths, the audio engine schedules frames against the device audio clock, adjusts buffering after interruptions in delivery, resamples using a windowed-sinc playback filter and drains the filter’s tail. Its optional leveller targets −18 dBFS, limits gain increase to 6 dB and soft-limits peaks near −3 dBFS. The app prepares each frame once so replay preserves its gain. “Even out volume” is a per-device choice. GPT Voice's direct remote audio follows a separate playback path. Software onset and signal levels describe browser scheduling and digital samples. Acoustic delay and perceived loudness need a physical speaker and microphone. [Playback engine](../../src/browser/audio.ts) · [Audio levels](../../src/browser/playback-level.ts) · [PCM conversion](../../src/providers/pcm.ts)

## How to investigate a problem

| Observation | First place to look |
| --- | --- |
| Start is disabled or an expected language disappears | Configuration-presence response, both-direction support for the current pair and the current service choice. [Availability](../../src/app/api/access/route.ts) · [Language matrix](../../src/providers/languages.ts) |
| A first or last word is cut off | Gesture onset, mic packet flushing, pre-roll, Gemini protocol silence, provider completion and the matching regression scenario. [Capture worklet](../../public/capture-worklet.js) · [Replay regression cases](../../tests/turn-replay.test.ts) |
| A reply is heard twice or from the wrong side | Check the session owning the callbacks, target direction, partial Saudi fallback and replay gating. GPT Voice has a separate fragment-attribution path. [Turn controller tests](../../tests/conversation.test.ts) · [GPT Voice tests](../../tests/gpt-live-core.test.ts) |
| The screen says no microphone, paused or expired | Distinguish browser permission, interrupted audio context, disconnected provider, expired access cookie and denied counters. Use the on-screen action to resume, reconnect or return to the tester gate. [Audio adapter](../../src/browser/audio.ts) · [Error messages](../../src/core/messages.ts) |
| A timing looks unexpectedly good or poor | Open Settings → Measurements for turn-based sessions. Compare source-caption, translation-caption, received-audio and playback-onset timings separately. Sample count, mute state, language pair, speaking mode and selected voice affect comparisons. [Measurement definitions](../../src/core/metrics.ts) · [Measurements screen](../../src/app/debug/page.tsx) |
