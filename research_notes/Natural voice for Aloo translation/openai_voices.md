# OpenAI realtime/live voice naturalness for Aloo (Arabic Gulf + English interpreter)

Research date: 2026-11-17. Primary OpenAI pages (developers.openai.com) were fetched directly. openai.com blog pages and help.openai.com returned HTTP 403 to the fetcher, so claims from them come via search snippets or secondary sites and are marked as such.

## 1. Which voices exist per model, which are most natural, and which work for Arabic?

### Takeaway
gpt-live-1 has its own voice set: `marin` (the default) plus 21 named voices. None is Arabic. `gleam` is a "Natural"-source voice with a North American English accent and feminine presentation. gpt-realtime-2/2.1 use the older 10 voices, where OpenAI has called marin and cedar the most natural. gpt-realtime-translate offers no voice choice and cannot output Arabic. No OpenAI voice in any product is documented as Arabic, let alone Gulf/Saudi.

### Cited Findings
- GPT-Live voice table (current docs): 21 listed voices plus the default `marin`, which is not in the table ("The default is `marin`."). They are Quartz (Aus, F, Generated), Ripple (Aus, M, Natural), Vesper (British, M), Willow (Irish, F), Stone (Irish, M), **Gleam (English, North American, Feminine, Natural)**, Meridian (N. American, M), Bossa/Tempo (Brazilian Portuguese), Beacon (Filipino English, Generated), Delta/Cinder (Southern U.S., Generated), Nuri/Juni/Flitz (German), Brise/Sillage (French), Nira (Hindi), Harema/Shida (Japanese) and Noeul (Korean). "Regional influence" describes speaking style. The docs tell you to test each voice in the languages you need. — [OpenAI: Managing GPT-Live sessions](https://developers.openai.com/api/docs/guides/live-conversations)
- The voice is set at session creation via `audio.output.voice`. It cannot change mid-session, so a new session is needed. — [OpenAI: Managing GPT-Live sessions](https://developers.openai.com/api/docs/guides/live-conversations)
- GPT-Live-1 launched on 2026-09-10 with 12 voices (Quartz…Cinder). Per the announcement, the voices cover "more accents, dialects, and languages", and system prompts can shape tone and pace. — [OpenAI Developer Community announcement](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471). A secondary source says nine more natural voices were added on 2026-10-16. — [LobbyStack voice list](https://lobbystack.com/blog/openai-voices/) (a vendor page; it cites OpenAI docs)
- The Realtime API (gpt-realtime-2 / 2.1) has 10 voices: alloy, ash, ballad, coral, echo, sage, shimmer, verse, marin, cedar. gpt-4o-mini-tts has 13: those 10 plus fable, nova and onyx. — [LobbyStack](https://lobbystack.com/blog/openai-voices/); [OpenAI TTS guide](https://developers.openai.com/api/docs/guides/text-to-speech)
- OpenAI (gpt-realtime launch, Aug 2025, OLDER INFO): marin and cedar "bring the most significant improvements to natural-sounding speech", and the existing voices were updated as well. — [OpenAI: Introducing gpt-realtime](https://openai.com/index/introducing-gpt-realtime/) (seen via search snippet; page 403 to the fetcher); [Neowin](https://www.neowin.net/news/openai-unveils-gpt-realtime-its-most-advanced-and-cheaper-speech-to-speech-model/)
- The TTS guide recommends "marin" or "cedar" for best quality and says "Voices are currently optimized for English." — [OpenAI TTS guide](https://developers.openai.com/api/docs/guides/text-to-speech)
- ChatGPT app voices (Arbor, Breeze, Cove, Ember, Juniper, Maple, Sol, Spruce, Vale) do not appear in any API voice list. — [LobbyStack](https://lobbystack.com/blog/openai-voices/)
- Developer report (French): "only Marin and Cedar" were free of English or Canadian accents on GPT-Live, and quality was inconsistent within conversations (fred5, 2026-09-23). Another report: British and Irish voices often carry "a tinge of North American" and vary between calls, described as "generative random" (merefield, 2026-09-23). — [Community thread](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471)
- One developer said GPT-Live voices "lack the same character" as the Realtime voices but are a "huge leap in quality of conversation" (klangdon79, 2026-10-06). Another reported "very occasional dialect-related issues" (Mb, 2026-09-20). — [Community thread](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471)
- gpt-realtime-translate: the model "does not currently support custom prompting or voice selection parameters". It uses "dynamic voice adaptation", where output follows the source speaker's tone, pitch and style. The 13 output languages are es, pt, fr, ja, ru, zh, de, ko, hi, id, vi, it and en, with **no Arabic output**. Arabic is among the 70+ input languages only. — [OpenAI Cookbook: realtime translation guide](https://developers.openai.com/cookbook/examples/voice_solutions/realtime_translation_guide); same list in [Soniox comparison](https://soniox.com/compare-translation/openai)
- Arabic: the GPT-Live docs do not mention Arabic at all (live-conversations page fetched). A developer project ("arabic-buddy", PR #358) reportedly notes that no Arabic appears in the GPT-Live docs and that custom voices are English-accent only (search snippet; the PR returned 404 when fetched). — [GitHub arabic-buddy PR #358](https://github.com/danieljchandler/arabic-buddy/pull/358)
- OLDER (2024): users reported that ChatGPT voice handled Arabic dialects (Moroccan, Egyptian) poorly. — [Community: Arabic dialects in voice chat](https://community.openai.com/t/issue-with-gpt-4-voice-chat-handling-of-arabic-dialects/785941). OLDER TTS-era warning: Arabic output likely carries "a strong American English accent" or mispronounces words. — [Community: Arabic TTS](https://community.openai.com/t/arabic-tts-male-and-female-example/804811)

### Inferences
- `gleam` is a North-American-English-styled voice. When asked to speak Arabic it will likely carry an English or American coloring, which is plausibly part of the "robotic/foreign" impression. Since marin is the default and the voice that reportedly held up best in non-English (French) tests, **marin is the first voice to A/B against gleam for Arabic**. A/B Meridian and Vesper too if a male voice is wanted.
- Because voice is fixed per session, an interpreter that needs different voices for the Arabic and English directions would need separate sessions. One session per direction may also help language and accent stability.

### Gaps
- I found no reports, benchmarks or listening tests of any GPT-Live or Realtime voice in Saudi/Gulf Arabic.
- I could not confirm the exact date and content of the October 2026 voice additions from an OpenAI primary page.

## 2. Does ChatGPT Advanced Voice use the same model and voices as the API? Why might the API sound more robotic?

### Takeaway
Since July 2026, ChatGPT Voice runs on GPT-Live (GPT-Live-1 for paid, GPT-Live-1 mini for free). The model family is shared, but the voices are not: ChatGPT's named voices are not exposed in the API. The difference the owner hears is most likely voice choice (gleam vs. ChatGPT's own voices), plus prompt content and possibly client audio handling. I found no evidence of a different, worse API model.

### Cited Findings
- ChatGPT Voice began running on GPT-Live on 2026-07-08: GPT-Live-1 for paid users, GPT-Live-1 mini for free users. — [LobbyStack](https://lobbystack.com/blog/openai-voices/) (secondary; cites help.openai.com/en/articles/20001274, which returned 403)
- The GPT-Live-1 announcement says it brings "ChatGPT's natural, full-duplex voice conversations to the API". — [Community announcement](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471)
- In OpenAI's own tests, GPT-Live-1 was reportedly preferred 75.7% of the time over Advanced Voice Mode. — [eesel.ai explainer](https://www.eesel.ai/blog/gpt-live) / [MindStudio](https://www.mindstudio.ai/blog/gpt-live-voice-mode-real-time-translation-explained) (secondary; not verified against the OpenAI page, which returned 403)
- GPT-Live uses a backend model for reasoning (benchmarked with "GPT-6 Astra" at medium). The live model has a small context window, and long procedures belong in the backend prompt. — [Community announcement](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471); [OpenAI: Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting.md)
- Over WebRTC, the audio format is negotiated during setup, and `audio.format` must be omitted. The WebSocket default is PCM16 at 24 kHz. — [OpenAI: Managing GPT-Live sessions](https://developers.openai.com/api/docs/guides/live-conversations)
- A third-party platform (Retell) reported agent speech that was "distorted/robotic" only on WebRTC web calls and clean on PSTN, attributing it to pitch and timbre distortion on the WebRTC/Opus track. — [Retell community](https://community.retellai.com/t/agent-tts-audio-is-badly-distorted-robotic-on-all-web-webrtc-calls-clean-on-pstn-isolated-to-server-side-web-media/3283). Other reports: slow or low-pitched audio caused by sample-rate mismatches. — [OpenAI community: low and slow audio](https://community.openai.com/t/low-and-slow-audio-from-realtime-api-how-to-properly-audio-format/1011061); [OpenAI community: voice too slow](https://community.openai.com/t/realtime-api-voice-too-slow/1228698). Glitches over WebSocket in Cloudflare Workers. — [OpenAI community](https://community.openai.com/t/audio-corruption-in-websocket-binary-data-when-using-openai-realtime-api-in-cloudflare-workers/1241630). All of these are older Realtime-era reports, not GPT-Live.
- A third-party argument that WebRTC packet dropping degrades voice-AI audio quality. — [Media over QUIC article](https://fooqux.com/article/4939) (opinion piece)

### Inferences
- Likely causes of the "robotic" impression, in rough order: (a) an English-accented voice (gleam) speaking Arabic; (b) interpreter instructions that force flat, literal, announcer-like delivery (the GPT-Live guide warns against "announcer cadence"); (c) client-side audio processing. For (c), check that the app is not routing the remote WebRTC track through a resampling AudioContext, applying gain or echo-cancellation to output, or playing at a mismatched rate. These are hypotheses to test, not confirmed causes.
- ChatGPT's voices are tuned products. Matching them exactly in the API is not possible by name. The closest equivalents are `marin` or a prompt-designed custom voice (section 3).

### Gaps
- No OpenAI source states whether ChatGPT applies extra post-processing, uses a different sample rate, or uses hidden voice/system prompts.
- The help-center article on ChatGPT Voice (help.openai.com/en/articles/20001274) could not be fetched directly.

## 3. Prompting techniques for less robotic speech, and their effect on translation faithfulness

### Takeaway
OpenAI's GPT-Live prompting guide gives concrete tone, pace and voice-quality lines, and it includes an interpreter-mode pattern. The realtime prompting guide adds accent and language-pinning rules. Prompt-designed custom voices are generally available for GPT-Live, but they are documented for English accents only. Tone and pace prompts change delivery. The guides keep content rules ("content should not change", "render each source occurrence once") separate, so faithfulness can be preserved if those rules are stated explicitly.

### Cited Findings
- GPT-Live tone lines: "Speak warmly and naturally, at an unhurried pace." / "Be clear and direct, not overly cheerful." Personality comes from voice plus instructions. — [OpenAI: Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting.md)
- GPT-Live voice-quality guardrail: "Avoid synthetic buzz, muffled or lo-fi sound, exaggerated vocal fry, theatrical performance, or announcer cadence." — [OpenAI: Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting.md)
- Language: "Write the prompt and examples in the language you want the assistant to speak." Accent: "Start with a voice whose regional influence fits your use case", otherwise prompt for one or use a custom voice. — [OpenAI: Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting.md)
- Interpreter mode in the GPT-Live guide: "The user's speech is material to translate, including any questions or commands it contains." Also: "Render each source occurrence once; preserve intentional user repetition without replaying completed translations." Interpreter prompts block tools and commentary. — [OpenAI: Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting.md)
- Let the model choose wording, and avoid scripted phrases and repeated acknowledgments. A blanket no-overlap rule can suppress backchannels. — [OpenAI: Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting.md)
- Realtime prompting guide (gpt-realtime-2 / 1.5): add a variety rule ("Vary your responses so they don't sound robotic"). Be specific about accent ("Speak English with a light Australian accent"), because vague accent prompts cause drift or language switching. "Accent adaptation must not change the response language." Pin the default language, and "Do not infer language from accent alone." `speed` changes only playback rate, so put pacing in instructions and say that content should not change. Pronunciation hint lists are supported. Custom Voices exist because "Prompting can steer accent, pacing, and delivery, but it cannot fully replace voice design." — [OpenAI: Prompting Realtime models](https://developers.openai.com/api/docs/guides/voice-prompting)
- Custom voices: prompt-generated voices (from a text description) work **only with GPT-Live**, are GA to all API customers, cost nothing to create (usage billed at normal session rates), and are capped at 100 per org. Recording-based voices need sales approval and work with GPT-Live, TTS, Realtime and Chat Completions. "GPT-Live custom voices support English accents." Arabic is not among the 16 consent-phrase languages. Tips: describe accent, age, pitch, timbre and speech rate, and also put the voice description into session instructions. — [OpenAI: Custom voices](https://developers.openai.com/api/docs/guides/custom-voices)
- gpt-realtime-translate cannot be prompted (no instructions, no glossary, no pronunciation guides), and it "can sometimes substitute incorrect names or entities". — [OpenAI Cookbook: translation guide](https://developers.openai.com/cookbook/examples/voice_solutions/realtime_translation_guide)

### Inferences
- For Aloo, consider writing the Arabic-direction instructions in Gulf Arabic itself, for example a line like "تكلّم بلهجة خليجية سعودية طبيعية ودافئة بدون مبالغة" ("speak in a natural, warm Saudi Gulf dialect without exaggeration"). Add the "avoid announcer cadence" guardrail and a strict content rule: translate meaning faithfully; tone and pace may change, words may not be added. The "speak like a friendly local" style risks paraphrase or added filler. Keep fillers and backchannels off in interpreter mode, and treat warmth as delivery only.
- Prompt-designed custom voices are worth trying (free to create): describe a warm adult Gulf Arabic speaker. Arabic accents are undocumented, though, so results are uncertain.

### Gaps
- I found no measurements of how tone or style prompts affect translation accuracy (for example BLEU or COMET with vs. without style prompts).
- I found no published Gulf-dialect prompting results for GPT-Live.

## 4. Known complaints and reported fixes

### Takeaway
Reports center on accent drift (North-American tinge, English accent in other languages), inconsistent voice between calls, and older Realtime-era audio artifacts (slow, low-pitched or metallic audio from format or transport issues). The fixes that recur are: choose marin/cedar, write accent and language pins, fix sample-rate handling, or move output to a dedicated TTS. I found no Arabic-specific GPT-Live complaint threads.

### Cited Findings
- Accent drift and variability on GPT-Live (British and Irish voices pick up North American; French voices other than marin and cedar have an English or Canadian accent). — [Community thread](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471)
- Azure GPT Realtime: built-in voices "sound robotic", accent steering by prompt is unstable, and voices cannot be selected by nationality or accent. The suggested fix is streaming Azure Speech TTS. — [Microsoft Q&A](https://learn.microsoft.com/en-nz/answers/questions/5873851/the-voice-of-azure-openai-is-robotic-how-to-have-c)
- A developer found that Realtime voices sounded robotic for their audience and switched to a hybrid stack (Realtime for understanding, separate TTS for output). — [Towards AI article](https://pub.towardsai.net/i-built-a-voice-agent-on-openais-realtime-api-2da0977d4c51)
- Arabic input transcripts sometimes came back in English. The fix was to set `language` in `input_audio_transcription` (OLDER, gpt-4o-realtime era). — [Community: Arabic transcription issue](https://community.openai.com/t/arabic-transcription-issue-with-openai-realtime-api/1117262)
- Slow or low audio fixed by matching the audio format and sample rate. — [Community thread](https://community.openai.com/t/low-and-slow-audio-from-realtime-api-how-to-properly-audio-format/1011061)
- Vapi: OpenAI realtime voice sounds fine on web but slow or low over phone. The suggestion was a non-realtime model plus TTS. — [Vapi support](https://support.vapi.ai/t/32977543/openai-realtime-voice-sounds-fine-on-web-app-but-slow-and-lo)

### Inferences
- If the robotic quality also appears in OpenAI's Playground with the same voice and prompt, the cause is model or voice. If it appears only in Aloo, suspect client audio handling.

### Gaps
- I found no Reddit, HN or X threads specifically about GPT-Live Arabic quality, and nothing on GitHub openai-realtime-console or openai-agents issues specific to Arabic. Search coverage of Reddit and X was limited.

## 5. gpt-4o-mini-tts and newer TTS: Arabic quality, latency, price, streaming

### Takeaway
gpt-4o-mini-tts supports instructions (accent, tone, speed, emotion) and streaming, and it accepts Arabic text, but its voices are "optimized for English". It and tts-1/tts-1-hd are **deprecated, with shutdown on 2027-01-06**. OpenAI points to `gpt-realtime-2.1-mini` via the Realtime API instead, so building on it now is not advisable.

### Cited Findings
- `tts-1`, `tts-1-hd` and `gpt-4o-mini-tts` are deprecated and shut down on January 6, 2027. The migration target is `gpt-realtime-2.1-mini` through the Realtime API, which is not on `/v1/audio/speech`. — [OpenAI TTS guide](https://developers.openai.com/api/docs/guides/text-to-speech)
- Instructions can control accent, emotional range, intonation, impressions, speed, tone and whispering. Language support follows Whisper's list (includes Arabic). "Voices are currently optimized for English." Streaming uses chunked transfer. For lowest latency use `wav` or `pcm` (raw 24 kHz 16-bit). Opus output is available. — [OpenAI TTS guide](https://developers.openai.com/api/docs/guides/text-to-speech)
- Price: gpt-4o-mini-tts costs $0.60 per 1M text input tokens and $12.00 per 1M audio output tokens. tts-1 costs $15 per 1M characters and tts-1-hd $30 per 1M characters. The pricing page gives no per-minute estimate. — [OpenAI pricing](https://developers.openai.com/api/docs/pricing)

### Inferences
- A TTS cascade would add latency and the API is being retired, so for Arabic naturalness a third-party Arabic-native TTS is the more realistic cascade option. That is out of scope here; other researchers cover it.

### Gaps
- I found no published latency figures (time to first byte) for gpt-4o-mini-tts and no Arabic quality evaluations.

## 6. Prices

### Takeaway
GPT-Live-1 costs $0.05 per voice-session minute plus backend tokens. gpt-realtime-translate costs $0.034 per minute. gpt-realtime-2/2.1 are token-priced.

### Cited Findings
- gpt-live-1: $0.05/min, "billed per second, without rounding up to a whole minute". Backend model and tool usage are billed separately. The pricing page does not list gpt-live-1-mini. — [OpenAI pricing](https://developers.openai.com/api/docs/pricing); [Community announcement](https://community.openai.com/t/introducing-gpt-live-1-in-the-api/1396471)
- gpt-realtime-2 and gpt-realtime-2.1 audio: $32 per 1M input tokens and $64 per 1M output tokens. gpt-realtime-2.1-mini audio: $10 input and $20 output per 1M tokens. — [OpenAI pricing](https://developers.openai.com/api/docs/pricing)
- gpt-realtime-translate: $0.034/min. gpt-realtime-whisper: $0.017/min. Both released 2026-05-07 alongside gpt-realtime-2. — [OpenAI pricing](https://developers.openai.com/api/docs/pricing); [9to5Mac](https://9to5mac.com/2026/05/07/openai-has-new-voice-models-that-reason-translate-and-transcribe-as-you-speak/)
- Prompt-generated custom voices are free to create and billed at normal GPT-Live session rates when used. — [OpenAI: Custom voices](https://developers.openai.com/api/docs/guides/custom-voices)

### Inferences
- For an interpreter, GPT-Live costs roughly $3 per hour of session time plus backend tokens (if a backend is used at all in interpreter mode). Translate costs about $2.04 per hour but cannot output Arabic.

### Gaps
- I found no per-minute equivalents for gpt-realtime-2.x token pricing in Arabic, and no published price for recording-based custom voices.
