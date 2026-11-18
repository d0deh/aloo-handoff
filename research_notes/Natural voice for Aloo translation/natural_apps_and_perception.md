# Natural-sounding voice in real-time translation apps and what makes AI speech feel human

Research date: 2026-11-17. Scope: two-way Arabic (Saudi) <-> English phone translator (Aloo) that currently sounds robotic. Several findings come from search-result summaries rather than full-page reads; those are marked "(search summary)". Vendor blogs are marked as vendor claims.

## 1. Which translation and voice apps are praised for natural voices, what technology they use, and what reviewers say (especially about Arabic)

### Takeaway
The products moving toward natural translated speech have switched from "ASR -> MT -> generic TTS" to native speech-to-speech models (Google Gemini Live Translate, Pixel Voice Translate, Kyutai Hibiki, Meta SeamlessExpressive) that carry over the speaker's pace, intonation and sometimes timbre. Arabic is listed for Google's Gemini translation (app, Meet, API), but I found no independent listening review of how natural any product's Arabic voice sounds, and none for Saudi dialect.

### Cited Findings
**Google Translate "Live translate" (Gemini)**
- Launched Aug 26, 2025 (older info): back-and-forth spoken conversation in the Translate app with audio plus a transcript in both languages, 70+ languages including Arabic. Google says it identifies "conversational pauses, accents and intonations" and uses speech models that isolate voices in noise. No model version, latency figure or voice preservation is mentioned — [Google blog](https://blog.google/products/translate/language-learning-live-translate/)
- Later coverage says the beta headphone mode runs on "Gemini's new, native speech-to-speech translation capabilities", and one reviewer said Arabic output picked up unconventional Iraqi slang (search summary) — [Tom's Guide](https://www.tomsguide.com/computing/software/google-translate-is-bringing-real-time-translations-powered-by-gemini-to-your-headphones); [Google blog, Gemini translation upgrades](https://blog.google/products-and-platforms/products/search/gemini-capabilities-translation-upgrades/)

**Pixel 10 Voice Translate (phone calls, voice-preserving)**
- Runs on-device on Pixel 10 and later and translates your voice while imitating its timbre and tone. Gizmodo framed this as Google "deepfaking your voice" — [Gizmodo](https://gizmodo.com/googles-big-leap-forward-for-real-time-translations-is-deepfaking-your-voice-2000645884); [Android Central how-to](https://www.androidcentral.com/phones/google-pixel/how-use-voice-translate-during-phone-calls)
- Google's support page lists only English pairs with French, German, Hindi, Indonesian, Italian, Japanese, Portuguese, Russian, Spanish and Swedish. Arabic is not listed (search summary, re-check the page) — [Pixel Help](https://support.google.com/pixelphone/answer/16477051?hl=en-GB)

**Gemini 3.5 Live Translate (Google Meet and developer API), the most relevant to Aloo**
- Released June 9, 2026 in public preview as `gemini-3.5-live-translate-preview` through the Live API and AI Studio (search summary) — [MultiLingual](https://multilingual.com/google-launches-gemini-3-5-live-translate-real-time-speech-capabilities/); [AlphaSignal](https://alphasignal.ai/news/google-ships-gemini-3-5-live-translate-across-70-languages-to-developers)
- Official docs: 16 kHz 16-bit PCM in, sent in 100 ms chunks, with 24 kHz PCM out. It covers 70+ languages and Arabic is listed only as generic `ar`, with no `ar-SA`. `translationConfig.targetLanguageCode` and `echoTargetLanguage` are available, and a system instruction can set glossary, terminology and formality, but only at setup. There is no voice-selection parameter. Google says voice replication "can be inconsistent": voices may shift after long pauses, get the wrong gender from how speech starts, or stay on one voice when speakers alternate quickly. Language detection struggles with heavy accents and rapid switching. No latency number is given — [Gemini API docs](https://aistudio.google.com/docs/live-api/live-translate)
- Secondary coverage says Google claims the output keeps the speaker's intonation, pacing and pitch with "a few seconds" of delay. These are Google's figures, not independent benchmarks (search summary) — [lavx news](https://news.lavx.hu/article/gemini-3-5-live-translate-google-s-bid-for-simultaneous-speech-to-speech-translation); [Google Cloud model page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/gemini/3-5-live-translate)
- Google Meet speech translation expanded to 63 languages on Oct 22, 2026, "powered by Gemini 3.5 Live Translate", with any-to-any pairs. Before that it covered only a few English-anchored pairs. Arabic appears in secondary language lists, but Google has not published the full list (search summary) — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/10/real-time-speech-translation-in-google-Meet-expands-to-63-languages-with-automatic-language-detection.html); [Android Authority](https://androidauthority.com/google-meet-real-time-translation-3726963)

**Samsung Galaxy AI Interpreter / Live Translate**
- Arabic is supported (Samsung SA support page). Samsung's own engineering story says Arabic posed "a unique challenge" for the TTS team and that it had to handle MENA dialects that differ in pronunciation, vocabulary and grammar — [Samsung SA support](https://www.samsung.com/sa_en/support/mobile-devices/how-to-set-up-and-use-the-interpreter-app-on-the-galaxy-s24/); [Samsung Newsroom, Arabic dialects](https://news.samsung.com/us/how-to-build-ai-for-diverse-arabic-dialects-samsung-learning-curve-part-2)
- I found no independent review judging the naturalness of its Arabic voice.

**Apple Live Translation (AirPods / iOS 26)**
- Needs iPhone 15 Pro or later with Apple Intelligence. Which? found translations generally accurate but said hearing the speaker and Siri at the same time is distracting. BGR's Japan test said it works reliably but replying is "where the feature runs out of road" (search summary) — [Which?](https://www.which.co.uk/news/article/we-tested-apples-live-translation-feature-does-it-really-work-aClEt6o0zOut); [BGR](https://www.bgr.com/2310629/apple-airpods-live-translation-test-japan/)
- Sources conflict on Arabic support. Which?'s 9-language list omits it, while a retailer guide includes it — [Which?](https://www.which.co.uk/news/article/we-tested-apples-live-translation-feature-does-it-really-work-aClEt6o0zOut); contradicted by [gkomunika](https://gkomunika.com/pages/airpods-live-translation-a-practical-solution-for-language-barriers-while-traveling)

**ChatGPT Advanced Voice as interpreter**
- The June 2025 update (older info) added "subtler intonation, realistic cadence (including pauses and emphasis)" and a persistent translate mode, with Arabic among the listed languages. Coverage notes errors with strong accents or rare sayings — [TechCrunch](https://techcrunch.com/2025/06/09/openai-updates-chatgpts-voice-mode-with-more-natural-sounding-speech); [The Decoder](https://the-decoder.com/chatgpts-voice-is-now-more-natural-and-can-consistently-translate-conversations-in-real-time/); [Tom's Guide](https://www.tomsguide.com/ai/chatgpt/chatgpt-voice-just-got-more-human-and-it-now-translates-in-real-time)
- An earlier user complaint (2024, before the update) called Arabic voice chat "largely incomprehensible" with dialects — [OpenAI Community](https://community.openai.com/t/issue-with-gpt-4-voice-chat-handling-of-arabic-dialects/785941)

**Timekettle W4 / W4 Pro**
- Supports 40–42 languages including Arabic. Arabic is not available offline. Timekettle's product page lists AI voice cloning ("carrying your laughter and sighs") as "Upcoming in 2026", so it was not shipped in the sources found. Reviews are mixed, for example How-To Geek: "Not the sci-fi voice translator of your dreams" (search summary) — [Timekettle](https://timekettle.co/en-ar/products/w4-ai-interpreter-earbuds); [Android Authority](https://www.androidauthority.com/timekettle-w4-ai-interpreter-earbuds-3594353/); [Yahoo/How-To Geek](https://tech.yahoo.com/wearables/articles/timekettle-w4-review-not-sci-110014255.html); [Cybernews](https://cybernews.com/gadgets/timekettle-w4-plus-review/)

**Sesame (benchmark for "human" voice, not a translator)**
- Widely described as unusually human-sounding. Coverage credits deliberate imperfections such as breaths, natural pauses, stumbles and self-corrections, and one reviewer noted a "tiny beat" of pause before replying. These are second-hand impressions — [ISPR/MASA](https://ispr.info/2025/03/04/masa-presence-sesame-ai-chatbot-is-crossing-the-uncanny-valley-of-conversational-voice/); [CO/AI](https://getcoai.com/news/sesames-ai-voice-presence-creates-emotional-bonds-with-human-like-imperfections)

### Inferences
- For Aloo, the market leader's direct path is the same model family the project already uses (Gemini Live Translate). Its documented voice-replication quirks, including gender misreads, voice drift after pauses and one voice sticking across fast turn changes, map directly onto "robotic" or "uncanny" complaints in a two-person conversation.
- A natural translator voice now means prosody carried over from the source speaker, not just a premium TTS voice.

### Gaps
- No search coverage was obtained for Microsoft Translator, iTranslate, SayHi, Waverly Labs, DeepL Voice, Speak, ElevenLabs dubbing/agents, Palabra.ai, KUDO or Wordly. The Timekettle/Palabra query returned no Palabra results, and the others were not searched within the call budget.
- I found no Reddit, X or App Store review thread specifically rating Arabic voice naturalness in any of these apps, and no Arabic tech press listening test.

## 2. Voice-preserving / expressive speech-to-speech translation: API availability, Arabic, latency

### Takeaway
Gemini 3.5 Live Translate is the only option found that is available through an API, supports Arabic, and keeps voice and prosody. It is still in preview, voice preservation is inconsistent, and no latency number is published. The open models (Hibiki-Zero, SeamlessExpressive) do not cover Arabic for expressive output.

### Cited Findings
- **Gemini 3.5 Live Translate:** preview API, generic `ar`, stated to preserve intonation, pacing and pitch, inconsistent voice replication, "few seconds" delay (Google-stated) — [Gemini API docs](https://aistudio.google.com/docs/live-api/live-translate); [lavx](https://news.lavx.hu/article/gemini-3-5-live-translate-google-s-bid-for-simultaneous-speech-to-speech-translation)
- **Pixel Voice Translate:** on-device, voice-mimicking, no Arabic in the listed pairs, not available as an API (search summary) — [Pixel Help](https://support.google.com/pixelphone/answer/16477051?hl=en-GB)
- **Kyutai Hibiki-Zero** (Feb 12, 2026, 3B, open weights): simultaneous speech-to-speech translation from French, Spanish, Portuguese and German into English only. It keeps the speaker's voice and claims about a 30-point speaker-similarity lead over Seamless. ASR-BLEU is 34.6 with about 2.8 s lag on Europarl-ST. It is trained with GRPO and needs no word-level alignment, and the authors say a new input language needs under 1,000 h of data (search summary) — [arXiv 2602.11072](https://arxiv.org/abs/2602.11072); [Hugging Face](https://huggingface.co/kyutai/hibiki-zero-3b-pytorch-bf16); [MarkTechPost](https://www.marktechpost.com/2026/02/13/kyutai-releases-hibiki-zero-a3b-parameter-simultaneous-speech-to-speech-translation-model-using-grpo-reinforcement-learning-without-any-word-level-aligned-data/)
- **Meta SeamlessExpressive** (Dec 2023, older): preserves "pauses and speech rate, in addition to vocal style and emotional tone", but only for about 6 languages, and I could not confirm Arabic among them. Base SeamlessM4T handles speech-to-speech for 35 languages including MSA, not dialect — [Meta AI](https://ai.meta.com/research/seamless-communication/); [Maginative](https://www.maginative.com/article/metas-new-ai-models-aim-to-make-communication-seamless-across-languages/); [Arab News](https://www.arabnews.com/node/2359651/amp)
- **Saudi/Najdi open TTS** (an alternative to the cascade): NAMAA Saudi TTS V2 (voice cloning from a 5–8 s reference, Najdi-flavored output), Wittify Fasee7 Najdi (conversational Najdi, unnatural on MSA-style text), and a Magpie TTS Saudi fine-tune. The Habibi paper releases a multi-dialect Arabic TTS benchmark with over 11k utterances across 7 dialects — [NAMAA](https://huggingface.co/NAMAA-Space/NAMAA-Saudi-TTS-V2); [Fasee7](https://huggingface.co/Wittify/Fasee7-Najdi-Small); [Magpie Saudi](https://huggingface.co/AhmedEladl/Magpie-TTS-Saudi-Arabic); [Habibi arXiv 2601.13802](https://arxiv.org/html/2601.13802v1)

### Inferences
- Hibiki-Zero's claim that a new input language needs under 1,000 h makes an Arabic fine-tune plausible in principle, but nothing exists today, and its output is English only, so it could not cover the English -> Arabic direction.
- If Aloo stays on Gemini Live Translate, the only steering available is the setup system instruction, for example asking for Saudi colloquial register and informal formality. Google warns that instructions that change formatting or ask for non-translation tasks "may be ignored or degrade output", so this needs testing.

### Gaps
- No public numeric latency or MOS figures for Gemini Live Translate, and no independent tests of its Arabic output.
- I could not confirm SeamlessExpressive's exact language list, and I did not reach Google's Meet voice-transfer details.

## 3. Perceptual factors that make synthetic speech sound robotic

### Takeaway
Research and practitioner writing agree that single-sentence naturalness is basically solved (MOS/CMOS at about human level). What still sounds robotic is prosody that ignores the context, unnatural timing and turn-taking, choppy chunk-by-chunk synthesis, and register mismatch (MSA where Gulf colloquial is expected).

### Cited Findings
- Sesame's CSM evaluation: with no context, listeners split about 50:50 between CSM and human recordings (CMOS "saturated"). Given 90 s of prior conversation, listeners consistently preferred the human recording as the more appropriate continuation. WER and speaker similarity are also "saturated". The remaining gap is contextual prosody — [Sesame research](https://sesame.com/research)
- Sesame defines "voice presence" as emotional intelligence, conversational dynamics (timing, pauses, interruptions, emphasis), contextual awareness, and a consistent personality. It says a flat, monotone assistant becomes "exhausting", and that CSM still lacks a model of turn-taking and pacing (it proposes full-duplex models) — [Sesame research](https://sesame.com/research)
- Sesame's CSM trains on about 1M hours of mostly English audio, and its multilingual output "performs poorly", which is a warning that expressive English models may not carry over to Arabic — [Sesame research](https://sesame.com/research)
- Chunking trade-off: synthesizing from partial clauses lowers time-to-first-audio but makes prosody choppy. Waiting for a clause or sentence boundary improves prosody. Without continuation context, TTS drops pitch at the end of a chunk so a mid-thought pause "sounds like the end of a sentence". Cartesia recommends "continuations" to keep prosody and voice consistent across chunks (vendor and practitioner claims, search summary) — [Cartesia prompting tips](https://docs.cartesia.ai/build-with-cartesia/sonic-3/prompting-tips); [Soniox wiki](https://soniox.com/wiki/streaming-tts); [ITNEXT](https://itnext.io/give-a-voice-to-your-llm-99f6b70d55bc)
- A missing final period makes TTS run thoughts together without a breath pause. Unnormalized numbers and currency read oddly, and very long (~40-word) sentences strain TTS (search summary) — [Bland](https://www.bland.ai/blog/how-to-make-text-to-speech-sound-more-natural); [Simba](https://simbavoice.ai/resources/streaming-llm-outputs-to-voice-the-engineering)
- "Studio sounds fine; phone exposes issues": test on phone audio, because a voice can pass on a test sentence and still fail in real conversation (search summary, vendor) — [Simba](https://simbavoice.ai/resources/streaming-llm-outputs-to-voice-the-engineering); [Parloa](https://www.parloa.com/knowledge-hub/prosodic-speech/)
- ElevenLabs: voices trained on smaller data or older architectures sound less natural, and too much variance in pitch or emphasis "may begin to produce artifacts". Its tactics are punctuation for pacing, SSML breaks, per-passage rate and pitch, audio tags such as [long pause], and context-rich text (vendor) — [ElevenLabs blog](https://elevenlabs.io/en/blog/how-to-make-text-to-speech-sound-less-robotic)
- Turn-taking more than timbre: human gaps are about 200–300 ms. A 150 ms response "sounds great on a benchmark and feels robotic on a call". A fixed 700 ms silence endpoint cuts in on mid-sentence pauses. Backchannels ("uh-huh") should not trigger an interruption. Phone echo leaking into the microphone confuses VAD. These are practitioner blogs and the figures are unverified (search summary) — [tianpan.co, turn-taking budget](https://tianpan.co/blog/2026-04-27-voice-agent-turn-taking-latency-budget); [tianpan.co, 250ms threshold](https://tianpan.co/blog/2026-05-10-voice-agent-turn-taking-250ms-threshold-reshapes-architecture); [AAIF](https://aaif.io/blog/where-voice-agents-fail-in-production-part-1-latency-turns-and-interruptions); [HackerNoon](https://hackernoon.com/the-voice-agent-latency-playbook-stt-turn-detection-and-the-tradeoffs-nobody-talks-about)
- Register: Saudi voices are used when a neutral الفصحى (MSA) reading "feels too formal for Gulf ears" (vendor claim). Najdi-tuned TTS sounds unnatural on MSA-style text, so text register and voice dialect must match — [SpeechGen](https://speechgen.io/en/tts-arabic-saudi-arabia/); [Fasee7](https://huggingface.co/Wittify/Fasee7-Najdi-Small)
- Consistency: the Gemini Live Translate docs note voices may shift after long pauses or get the wrong gender, and Sesame lists "consistent personality" as core to presence — [Gemini API docs](https://aistudio.google.com/docs/live-api/live-translate); [Sesame](https://sesame.com/research)

### Inferences
- In Aloo's setup, the likely robotic triggers are: (a) MSA-register Arabic output for Saudi users, (b) translated voice drifting or switching gender between turns, (c) output that starts too soon or is fragmented (pitch drops at chunk ends), and (d) playback loudness or routing through the earpiece instead of the speaker. Point (d) is inferred: I found no source with measured numbers for it.

### Gaps
- I found no peer-reviewed MOS study isolating over-compression or loudness, speaking rate, or narrowband (8 kHz) routing as robotic-perception factors. The Simba "Why voices sound robotic in 2026" page returned 404.
- I found no Arabic-specific perceptual study comparing MSA and dialect naturalness for translated speech.
- I did not retrieve Hume's or Cartesia's long-form perception writing.

## 4. Practical tactics voice-agent builders recommend for "not sounding robotic"

### Takeaway
The recurring advice is: fix timing first (endpointing, gaps of about 200–300 ms, ignore backchannels), synthesize at clause or sentence boundaries with continuation context, feed the TTS clean and well-punctuated text in the right register, keep one voice per speaker, and judge results on real phone audio in real conversations.

### Cited Findings
- Chunk at clause or sentence boundaries, and use continuations so chunks share prosody and voice — [Cartesia](https://docs.cartesia.ai/build-with-cartesia/sonic-3/prompting-tips); [Soniox](https://soniox.com/wiki/streaming-tts)
- Produce speakable text: full sentences, final punctuation, no markdown, normalized numbers — [Cartesia](https://docs.cartesia.ai/build-with-cartesia/sonic-3/prompting-tips); [Simba](https://simbavoice.ai/resources/streaming-llm-outputs-to-voice-the-engineering)
- Use model-based or semantic end-of-turn detection instead of a fixed silence threshold. Require 2+ recognized words before treating speech as an interruption, and keep ignore lists for backchannels. Do not answer faster than about 200 ms. Use echo cancellation on phones. Turn-taking is "architectural, you cannot prompt your way out of it" (search summary) — [AAIF](https://aaif.io/blog/where-voice-agents-fail-in-production-part-1-latency-turns-and-interruptions); [tianpan.co](https://tianpan.co/blog/2026-04-23-voice-agents-half-duplex-tax-turn-negotiation); [HackerNoon](https://hackernoon.com/the-voice-agent-latency-playbook-stt-turn-detection-and-the-tradeoffs-nobody-talks-about)
- Short fillers hide latency rather than removing it — [growwstacks](https://growwstacks.com/blog/why-voice-agents-feel-awkward)
- Pick an expressive voice trained on large data, tune stability, speed and style, add SSML breaks, and use emotion or pause tags sparingly to avoid artifacts — [ElevenLabs](https://elevenlabs.io/en/blog/how-to-make-text-to-speech-sound-less-robotic); [Inworld best practices](https://docs.inworld.ai/docs/tts/best-practices)
- Sesame-style realism includes breaths, short "thinking" beats and self-corrections. A human interpreter does not usually stumble, so this applies only partly to translation (coverage of Sesame) — [CO/AI](https://getcoai.com/news/sesames-ai-voice-presence-creates-emotional-bonds-with-human-like-imperfections); [ISPR](https://ispr.info/2025/03/04/masa-presence-sesame-ai-chatbot-is-crossing-the-uncanny-valley-of-conversational-voice/)

### Inferences
- For a translator, the most transferable tactics are: keep a stable voice per participant across turns, use Saudi colloquial register for Arabic output (system instruction or a dialect TTS), avoid fragmentary chunk playback, and have Aloo start speaking after a natural short gap rather than instantly.
- Tactics built around fillers or emotional performance suit assistants more than interpreters, because adding words a speaker never said hurts translation fidelity.

### Gaps
- No direct Reddit (r/LocalLLaMA, r/ChatGPT, r/saudiarabia) or X threads were retrieved. The practitioner advice above comes from engineering and vendor blogs, not community threads.
- pipecat and LiveKit official best-practice pages were not fetched.
