# Gemini speech output quality for Aloo (live-translate + Gemini TTS, Arabic / Gulf)

Research date: 2026-11-17. Sources dated where known. Several doc pages on ai.google.dev now 301-redirect to aistudio.google.com/docs/...; the redirected pages were fetched. Doc text was read through a summarizing fetch tool, so short quotes are as returned by that tool.

## Which Gemini audio models exist now, which sound most natural, and which config changes naturalness?

### Takeaway
As of Nov 2026, Google's current speech models are Gemini 3.8 Live and 3.8 Live Extended Thinking (native audio, Sept 15 2026), `gemini-3.5-live-translate-preview` (June 2026), and Gemini 3.8 Flash TTS and Flash-Lite TTS (GA Sept 22–23 2026). The two models Aloo uses, `gemini-3.1-flash-tts-preview` and live-translate, are respectively a superseded preview and a model with no voice selection. Live-translate copies the speaker's voice, and Google's own docs say that copying "can be inconsistent". The config knobs that change naturalness are mostly on the TTS side (short style strings, voice design, inline tags). Live-translate exposes almost nothing.

### Cited Findings
**Live-translate (`gemini-3.5-live-translate-preview`)**
- Config fields: `responseModalities: AUDIO`, `inputAudioTranscription`/`outputAudioTranscription`, `translationConfig.targetLanguageCode` (BCP-47, default English), `translationConfig.echoTargetLanguage` (default false = stay silent when input is already in the target language), and an optional `systemInstruction` for "terminology, formality, and speaker context" that can only be set in the setup message. The page does **not** mention `speechConfig` or any voice selection — [Live translate docs](https://aistudio.google.com/docs/live-api/live-translate.md.txt)
- Audio: input is "Raw 16-bit PCM at 16kHz (mono, little-endian)", sent in "chunks of 100ms". Output is "Raw 16-bit PCM at 24kHz (mono, little-endian)" — [Live translate docs](https://aistudio.google.com/docs/live-api/live-translate.md.txt)
- Arabic is listed only as `ar`, with no regional variants — [Live translate docs](https://aistudio.google.com/docs/live-api/live-translate.md.txt)
- Documented limitation: "Voice replication can be inconsistent". Voices may shift after long pauses, get the wrong gender from how speech starts, or get stuck on one voice during rapid multi-speaker exchanges. Background noise can cause artifacts when echo is on — [Live translate docs](https://aistudio.google.com/docs/live-api/live-translate.md.txt)
- Model card: "Thinking: not supported". Outputs are audio plus a text transcript. Input limit 131,072 tokens, output 65,536. Latest update June 2026. Affective dialog is not mentioned — [Model page](https://aistudio.google.com/docs/models/gemini-3.5-live-translate-preview.md.txt)
- Launch coverage says it preserves the speaker's pacing, intonation and emotional tone, "rather than the robotic, synthetic voices" of the standard Google Translate app (June 9 2026) — [SiliconANGLE](https://siliconangle.com/2026/06/09/googles-gemini-3-5-live-translate-enables-realistic-real-time-translation-speed-natural-conversations/). A competitor (LiveLingo) called it the strongest natural-sounding option it tested — [LiveLingo guide](https://www.livelingo.io/guides/gemini-3-5-live-translate). Both are vendor-side claims, not blind tests.

**Live API conversational models (not translation-specific)**
- Current list: Gemini 3.8 Live (`gemini-3.8-live`, native audio, thinking not configurable), 3.8 Live Extended Thinking, Gemini 3.1 Flash Live Preview, and Gemini 2.5 Flash Live (`gemini-2.5-flash-native-audio-preview-12-2025`) — [Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities.md.txt)
- Native-audio models "support any of the voices available for our Text-to-Speech (TTS) models" via `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName`. They "don't support explicitly setting the language code"; you restrict languages through the system instruction — [Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities.md.txt)
- Affective dialog is "Supported on Gemini 2.5 Flash Live only" and was removed from 3.8 Live. Proactive audio is permanently on for 3.8 Live. "Audio output always uses a sample rate of 24kHz" — [Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities.md.txt)
- 3.8 Live was released Sept 15 2026. Artificial Analysis Speech-to-Speech Index: Extended Thinking 82.6, standard 76.0. Input audio about $0.84/h (standard) and $3.50/h (Extended), per OrcaRouter as reported by LetsDataScience — [LetsDataScience](https://letsdatascience.com/news/google-releases-gemini-38-live-voice-models-0813f855)
- A developer reports `gemini-3.1-flash-live-preview` stalls at temperature 0.0–0.1 — [forum](https://discuss.ai.google.dev/t/gemini-3-1-flash-live-preview-stalls-at-low-temperature-0-0-0-1/174126). js-genai #1578 reports native-audio output degrading at low temperature, tied to a 1011 error — [GitHub js-genai #1578](https://github.blesdmm.dns-dynamic.net/googleapis/js-genai/issues/1578) (found via search mirror; not opened directly)

**TTS**
- Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`, 130+ languages) is for "maximum acoustic fidelity, nuanced acting, and expressive control". Gemini 3.8 Flash-Lite TTS (100+ languages) is the cheaper option for voice agents and read-aloud. Gemini 3.1 Flash TTS Preview and 2.5 Pro Preview TTS are older and lack voice design, replication and remixing — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Google's deprecations page names the 3.8 models as replacements for the 3.1 Flash TTS preview and the 2.5 TTS previews, with no shutdown date yet — [Digital Applied, Sept 23 2026](https://www.digitalapplied.com/blog/gemini-3-8-flash-tts-voice-cloning-price-doubles-january)
- Vendor-claimed: first on Hume AI Voice Design Benchmark (71.4), and near the top of Voice Arena blind tests including Modern Standard Arabic. "Google's own claims and have not been independently replicated" — [Digital Applied](https://www.digitalapplied.com/blog/gemini-3-8-flash-tts-voice-cloning-price-doubles-january); [arwriterai](https://arwriterai.com/en/blog/gemini-3-8-flash-tts-voice-studio-2026/)
- Output: unary WAV 24 kHz mono 16-bit. Streaming (`stream: true`) gives headerless raw PCM (`audio/l16`). Sample rate can be 24000, 16000 or 8000. The docs do not mention a temperature setting — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Chirp 3 HD (Cloud TTS) has `ar-XA` voices with the same star names (for example ar-XA-Chirp3-HD-Kore, Puck, Zephyr, Achernar, Zubenelgenubi). It supports text-streaming input for "low-latency real-time" use and PCM/Opus output — [Cloud TTS voices](https://docs.cloud.google.com/text-to-speech/docs/voices); [Chirp 3 HD](https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd)

### Inferences
- Aloo can't fix live-translate's voice from config. There is no voice parameter, no thinking, and no temperature or affective setting documented for it. The only levers are the system instruction (formality, dialect wording) and clean, steady 16 kHz input in 100 ms chunks.
- Because live-translate mimics the input speaker, a phone mic in a noisy room, pauses between turns and two people alternating are exactly the cases where Google documents voice drift and wrong-gender output. That matches Aloo's two-person, turn-taking use.
- For the Arabic TTS path, moving from `gemini-3.1-flash-tts-preview` to `gemini-3.8-flash-tts` (or Flash-Lite for latency) is the documented upgrade. 3.8 also adds voice design, which a Riyadh accent likely needs. One Iraqi-dialect developer test (below) still preferred 3.1, so A/B with a native listener.

### Gaps
- No official naturalness ranking between live-translate, 3.8 Live and 3.8 TTS.
- No documented temperature or seed control for Gemini TTS on the current speech-generation page.
- Couldn't confirm whether live-translate ever accepts a `speechConfig` voice; the docs are silent.

## Developer and user complaints: robotic, metallic, choppy. Client bug or model limit? What fixed them?

### Takeaway
Complaints are common and fall into two groups. **Model-side** problems include speaker drift into a robotic or raspy tone, accent morphing, flatter prosody in newer versions, and voice shifts in live-translate after pauses. Google mostly hasn't answered these publicly. **Client-side** problems include crackle from buffer underruns, chipmunk or octave-up playback from 24 kHz vs 48 kHz handling, and Chrome-specific buzzing. The standard diagnostic is to save the raw PCM to a WAV file: if the WAV sounds clean, the bug is in playback.

### Cited Findings
**Model-side**
- A live-translate user (Sept 23 2026) says the voice "changes after a short break of the speaker" and the output is "hard to follow" and unnatural. No replies or staff answer — [Forum: Improve live translate API voice](https://discuss.ai.google.dev/t/improve-live-translate-api-voice/184520.md)
- Turkish, Apr 29 2026: on `gemini-2.5-flash-native-audio-preview-12-2025`, "after generating about 3-4 sentences, the voice suffers from severe speaker drift and turns into a mechanical, robotic, and raspy tone". 3.1 Flash Live fixes the drift but mispronounces and skips words. No staff fix; the thread auto-closed Nov 5 2026 — [Forum thread](https://discuss.ai.google.dev/t/turkish-voice-degrades-to-robotic-tone-in-12-2025-model-and-3-1-preview-has-phonetic-skipping-errors-e-g-emre-emir/142851)
- Related titles in the same forum: "Turkish speech flatter than 2.5 native audio in Gemini 3.8 Live" (Nov 13 2026), "Gemini 3.8 TTS voice consistency issue" (Nov 8 2026), "Voice slowly changing on longer TTS requests in Gemini 3.1 Flash Live" (Aug 2026), and a Polish pronunciation regression in 3.1 Flash Live (Aug 2026) — [Forum thread, related list](https://discuss.ai.google.dev/t/turkish-voice-degrades-to-robotic-tone-in-12-2025-model-and-3-1-preview-has-phonetic-skipping-errors-e-g-emre-emir/142851)
- Consumer Gemini Live (9to5Google, Mar 30 2026): speech became slower, voices drift into other accents and end up "morphing into a hybrid-sounding voice", and crackles, pops and hisses are "quite prominent". The voice preview "sounds almost nothing like the actual experience". The article links this to the 3.1 Flash Live update, and Google had not responded — [9to5Google](https://9to5google.com/2026/03/30/gemini-lives-voices-dont-sound-like-they-should/)
- Older (2025): "Live Api quality has become really bad overnight?", with users reporting more robotic output and unnatural pauses between sentences — [Forum](https://discuss.ai.google.dev/t/live-api-quality-has-become-really-bad-overnight/85749); "Live API Audio Talk Worse After the Update" — [Forum](https://discuss.ai.google.dev/t/live-api-audio-talk-worse-after-the-update/79141)
- High-pitched, dial-up-like distortion on 3.1 Flash Live Preview — [Forum](https://discuss.ai.google.dev/t/gemini-3-1-flash-live-preview-persistent-high-pitched-dial-up-like-audio-distortion/180487) (title only seen)

**Client or transport side**
- Vertex europe-west4: crackling in about half of calls, from irregular chunk delivery. The developer logged buffer-underrun pad events, and raising the jitter buffer from 250 ms to 400 ms did not fix it — [Forum](https://discuss.ai.google.dev/t/gemini-live-api-on-vertex-ai-europe-west4-irregular-audio-chunk-delivery-causing-crackling-mid-call/183450) (via search summary)
- Chrome 152 arm64: 1–2 s buzzing during streamed playback, reproducible in AI Studio. The same PCM saved to WAV is clean, so the cause is the real-time playback path, not the data — [Forum](https://discuss.ai.google.dev/t/chrome-152-arm64-1-2-second-buzzing-artifacts-during-gemini-live-api-playback-reproducible-in-ai-studio-not-on-earlier-chrome-or-safari/181671) (via search summary)
- 24 kHz output plays an octave higher or sped up on 48 kHz browser hardware despite AudioWorklet resampling. Unresolved — [Forum](https://discuss.ai.google.dev/t/gemini-live-native-audio-24-khz-plays-one-octave-higher-sped-up-on-48-khz-browser-hardware-despite-rate-locking-unified-paths-and-audioworklet-resampling/119756)
- Static output on iOS AVAudioEngine — [Forum](https://discuss.ai.google.dev/t/static-audio-output-from-gemini-live-api-google-genai-sdk-on-ios-with-avaudioengine/81881); LiveKit Gemini plugin stutters and cuts words short — [LiveKit community](https://community.livekit.io/t/audio-glitches-with-gemini-live-plugin/260)
- Google's Vertex troubleshooting page suggests streaming client audio in 20–40 ms chunks — [Vertex Live API troubleshooting](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/live-api/troubleshooting) (via search summary)

### Inferences
- "Metallic" or "AM radio" usually comes from the model, through drift or voice-cloning artifacts. Crackle, pops, chipmunk pitch and buzz usually come from the client: sample-rate mismatch (an AudioContext at 48 kHz playing 24 kHz buffers without a correct sampleRate), gaps between scheduled buffers, or Int16 handling errors (byte order, wrong signed-to-float conversion). Aloo can rule out its own pipeline by saving the received PCM to WAV and listening to it.
- Flat or robotic prosody that stays the same across many turns, with no clicks, is a model limitation. Switching model or voice, or moving to the TTS path, matters more than client fixes.

### Gaps
- None of the threads found have an official Google fix. Reports of prosody regressions are anecdotal.
- No GitHub issue from google-gemini/live-api-web-console with a confirmed "robotic" fix was found within this research budget.
- No Reddit, X or HN threads comparing Gemini with ChatGPT voice surfaced in these searches.

## Gemini TTS: does sentence-by-sentence synthesis hurt prosody? Best practices; voices for Arabic and Gulf

### Takeaway
Google's own 3.8 guidance endorses one TTS call per turn, with a short, constant style string. It warns that long "Director's Notes" or persona blocks are "the most common cause of voice drift", and that re-sending a persona every call is wrong. Splitting a single utterance into separate sentence calls is not documented as good practice. Each call is generated without the previous call's prosody, so independently generated sentences tend to sound reset and flat at each boundary. Google lists no Gulf or Saudi Arabic (only Standard Arabic and Egyptian). A Riyadh accent therefore relies on prompting or voice design, and no public review compares Sulafat with the other voices for Arabic.

### Cited Findings
- 3.8 TTS treats input text as "a verbatim transcript". Sustained delivery goes in `speech_metadata.style`, and momentary sounds go in inline tags. "Use angle brackets (`<...>`) for highest audio quality" (`<sigh>`, `<laugh>`, `<short pause>`, `<long pause>`) — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Pacing comes from punctuation, ellipses, pause tags or a turn-level pace such as "speaking slowly". Emphasis comes from capitals. Backchannels go in pipes (`|oh hmm|`) — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Long "Audio Profile" or "Director's Notes" blocks "are the most common cause of voice drift". Design the persona once with voice design and keep style strings short. "Do not include instructions telling the model to hold the voice steady." Avoid putting permanent traits such as age, gender or accent in `style` — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Agents: "Make one TTS call per turn as LLM text chunks arrive"; "never re-send a long character persona on each turn"; leave `style` empty or use one short constant string; "Split long agent responses into shorter turns rather than reaching for stronger style prompts". The docs give no general chunk-size guidance — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Streaming TTS: `stream: true` returns headerless PCM chunks as they are generated — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Voice design ("custom vocal persona from a natural-language description") and voice replication (from reference and consent audio) work through AI Studio or `POST /v1beta/voices`. They are available on 3.8 only. Stateful custom voices are capped at 200 per project with a 1-year TTL — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- The 30 prebuilt voices with Google's descriptors: Zephyr Bright, Puck Upbeat, Charon Informative, Kore Firm, Fenrir Excitable, Leda Youthful, Orus Firm, Aoede Breezy, Callirrhoe Easy-going, Autonoe Bright, Enceladus Breathy, Iapetus Clear, Umbriel Easy-going, Algieba Smooth, Despina Smooth, Erinome Clear, Algenib Gravelly, Rasalgethi Informative, Laomedeia Upbeat, Achernar Soft, Alnilam Firm, Schedar Even, Gacrux Mature, Pulcherrima Forward, Achird Friendly, Zubenelgenubi Casual, Vindemiatrix Gentle, Sadachbia Lively, Sadaltager Knowledgeable, Sulafat Warm. An "Extended Voice Library" adds hundreds more, filterable by language and accent — [Speech generation docs](https://aistudio.google.com/docs/speech-generation)
- Arabic entries: Standard Arabic (Arabic script), Standard Arabic (Latin script) and Egyptian Arabic. There is no Gulf, Saudi or Levantine entry — [Speech generation docs](https://aistudio.google.com/docs/speech-generation). Cloud Gemini-TTS lists Arabic (Egypt) and Arabic (World, preview) — [Cloud Gemini-TTS](https://docs.cloud.google.com/text-to-speech/docs/gemini-tts)
- An Oct 2026 guide suggests describing a Saudi or Emirati accent through voice design and checking it with a native listener. It names no recommended Arabic voices — [arwriterai](https://arwriterai.com/en/blog/gemini-3-8-flash-tts-voice-studio-2026/)
- Developer evidence (Iraqi dialect): a per-dialect style prompt ("natural Iraqi Baghdadi accent, friendly young man") gave natural output. 3.1 Flash TTS was judged "natural Iraqi", 2.5 "clear", and 3.8 "Clear, but more formal and slower (10 s)". The developer ordered models 3.1 first for that reason. The old Edge voice was choppy because it "stumbles on dialect text" (گ, چ, and text without vowel marks) — [GitHub almajhool-ai PR #25](https://github.com/almajhool-dev/almajhool-ai/pull/25)
- A Gulf-dialect assistant uses Gemini TTS with Charon or Kore and a Gulf-dialect style prompt. This is a developer's choice, not a benchmark — [GitHub omran-ai-builder PR #1315](https://github.com/OMRAN77/omran-ai-builder/pull/1315) (via search summary)
- Practical tips from the 3.8 launch coverage: short, speakable sentences with deliberate pauses, non-verbal tags, and re-generating a single line's delivery — [arwriterai](https://arwriterai.com/en/blog/gemini-3-8-flash-tts-voice-studio-2026/)

### Inferences
- Aloo's current pattern adds risk: a Riyadh-dialect delivery instruction sent with each sentence, one call per sentence. That combination of a persona or accent in the style, repeated per call, with short isolated units is the documented cause of drift and flat delivery. A better pattern is one call per translated turn, not per sentence. Use streaming (`stream: true`) to keep time to first audio low instead of splitting sentences. Keep the style string short and constant (or empty). Put the accent into a designed voice on 3.8, not into the style.
- Input text matters for dialect. A translation written in Saudi colloquial wording, possibly with key diacritics, will likely do more for a Riyadh sound than an instruction applied to MSA text. The Iraqi PR shows text-form issues drive quality.
- Sulafat ("Warm") is a reasonable female choice, but no evidence ranks it for Arabic. Candidates worth a blind A/B with Saudi listeners: Sulafat, Achird (Friendly), Zubenelgenubi (Casual), Kore, Charon, plus a voice-designed "Najdi/Riyadh" voice on 3.8 Flash TTS.

### Gaps
- No published listening reviews of Sulafat, Achird, Zephyr, Kore or Puck in Arabic, and no Reddit threads on this were found.
- No official statement on whether a style string can give a reliable Gulf accent. Google lists no Gulf locale.
- No measured comparison of per-sentence vs per-turn prosody for Gemini TTS. The claim that sentence-level calls hurt prosody is inferred from Google's per-turn guidance and how independent generation works.

## Latency and cost of each option

### Takeaway
Live-translate streams continuously, so its latency is lowest by design, but Google publishes no time-to-first-audio figures for any of these models. On cost, 3.8 Flash TTS is less than half the price of the 3.1 preview Aloo uses now ($9 vs $20 per million output tokens through Dec 31 2026). The 3.8 prices double on Jan 1 2027.

### Cited Findings
- Live-translate: "continuous stream processing", which doesn't wait for speaker turns. Input is audio-only "to meet strict real-time latency thresholds" — [Live translate docs](https://aistudio.google.com/docs/live-api/live-translate.md.txt)
- Live-translate price: aggregators list $3.50 per 1M input and $21 per 1M output tokens, with estimates around $0.037 per minute of bidirectional audio. Figures conflict, and one notes no separate preview pricing was announced — [cloudprice](https://cloudprice.net/models/gemini-3.5-live-translate-preview); [aireiter](https://aireiter.com/blog/gemini-3-5-live-translate); [chatforest](https://chatforest.com/builders-log/gemini-3-5-live-translate-speech-to-speech-70-languages-live-api-builder-guide/). A developer reports websocket `usageMetadata` doesn't match billed usage — [Forum](https://discuss.ai.google.dev/t/gemini-3-5-live-translate-preview-usagemetadata-from-the-websocket-doesnt-match-actual-billing-shown-in-cloud-console-ai-studio-how-is-per-turn-cost-really-calculated/174060)
- TTS pricing per 1M tokens (input/output), Standard tier: 3.8 Flash TTS $0.50/$9.00 until Dec 31 2026, then $1.00/$18.00. 3.8 Flash-Lite $0.50/$6.00, then $1.00/$12.00. 3.1 Flash TTS Preview $1.00/$20.00. Batch/Flex is half price and Priority about 1.8x. Audio is 25 tokens per second, so Flash TTS is about $0.0135/min now and $0.027/min from Jan 1 — [Digital Applied](https://www.digitalapplied.com/blog/gemini-3-8-flash-tts-voice-cloning-price-doubles-january). About $0.81/h (Flash) and $0.54/h (Flash-Lite) at launch rates — [arwriterai](https://arwriterai.com/en/blog/gemini-3-8-flash-tts-voice-studio-2026/)
- TTS latency: "No latency figure has been published" — [Digital Applied](https://www.digitalapplied.com/blog/gemini-3-8-flash-tts-voice-cloning-price-doubles-january). Flash-Lite is positioned for "real-time voice agent cascades" — [arwriterai](https://arwriterai.com/en/blog/gemini-3-8-flash-tts-voice-studio-2026/). One Iraqi-dialect test saw 3.8 Flash TTS take about 10 s for a reply (unclear whether streamed) — [GitHub PR #25](https://github.com/almajhool-dev/almajhool-ai/pull/25)
- 3.8 Live input audio: about $0.84/h standard, $3.50/h Extended Thinking — [LetsDataScience](https://letsdatascience.com/news/google-releases-gemini-38-live-voice-models-0813f855)
- Chirp 3 HD: streaming for "low-latency real-time" use. No price or latency figure was found in this research — [Chirp 3 HD docs](https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd)

### Inferences
- A cascade (speech-to-text, then text translation, then streamed 3.8 Flash or Flash-Lite TTS per turn) adds a turn-end wait plus TTS time to first audio. It trades latency for voice control and dialect wording. Live-translate is faster but gives no control over the voice.
- At the current translation volume, any TTS option costs cents per hour of speech. Quality, not cost, should drive the choice.

### Gaps
- No official or independent time-to-first-audio figures for live-translate, 3.8 TTS, Flash-Lite TTS or Chirp 3 HD.
- No official per-minute price for live-translate. Chirp 3 HD price per million characters was not retrieved.
