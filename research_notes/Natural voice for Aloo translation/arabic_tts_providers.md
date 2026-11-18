# Arabic (Saudi/Gulf) and English TTS providers for a real-time phone translator

Research date: 2026-11-17. Items marked (aggregator) come from third-party listings and should be checked against the vendor's own page. Items marked (vendor claim) are marketing statements without independent testing.

## Comparison table

| Provider / model | Arabic dialects | Named Arabic voices | Streaming | Time to first audio | Price (per 1M chars unless noted) | Browser / edge | Data retention | Gulf quality evidence |
|---|---|---|---|---|---|---|---|---|
| ElevenLabs Flash v2.5 | "Arabic (Saudi Arabia, UAE)" listed under v2 family; accent comes from the chosen voice | Library has 90+ Arabic voices incl. Saudi-tagged ones (e.g. a "Jeddawi" young male, Saudi narrator); Salesforce lists "Saud" (formal Saudi) | HTTP stream + WebSocket | ~75-100 ms model (vendor); Vapi measured ~197 ms median TTFA | $40 (API page, $0.04/1K) | Server mints; WebSocket from server or single-use token | Zero Retention Mode (`enable_logging=false`) enterprise-only | No independent Saudi listener test found |
| ElevenLabs Multilingual v2 | Arabic (Saudi Arabia, UAE) | same library | HTTP stream + WebSocket | higher than Flash (not quantified) | $80 | same | same | same |
| ElevenLabs Eleven v3 | Arabic (ar), no variants | same library | standard v3 streaming not stated; v3 Conversational has dialogue WebSocket (~165 ms) | v3 Conversational ~165 ms | v3 $80; v3 Conversational $40 | same | same | Habibi paper: SAU NMOS 3.45, DMOS 3.70, WER-O 18.9; UAE NMOS 3.89 |
| ElevenLabs Eleven v4 / v4 Turbo (launched 2026-09-28) | "90+ languages incl. Arabic"; no dialect detail | same library | v4 Turbo WebSocket; v4 via Text-to-Dialogue API | v4 Turbo ~100 ms median generation | v4 $80, v4 Turbo $40 after launch discount ended 2026-10-12 | same | same | None found; Arabic not among highlighted quality gains |
| Azure AI Speech neural | ar-SA, ar-AE, ar-KW, ar-QA, ar-BH, ar-OM, ar-EG, etc. (one locale per country) | ar-SA-HamedNeural, ar-SA-ZariyahNeural; ar-AE-HamdanNeural, ar-AE-FatimaNeural; ar-KW-FahedNeural, ar-KW-NouraNeural | Speech SDK (WebSocket), REST | < 300 ms (Microsoft doc) | ~$15 (aggregator; official page shows placeholder) | Speech SDK for JS runs in browser with short-lived auth token | No vendor statement found in this pass | Vendor-adjacent descriptions only ("Hamed Najdi-leaning, Zariyah Hejazi-friendly", SpeechGen) |
| Azure DragonHD / HD Omni | DragonHD: no Arabic voice. HD Omni: all voices "multilingual" with `<lang>` tag; no Arabic persona listed | none Arabic in DragonHD table | SDK, real-time only | < 300 ms | ~$22 HD (aggregator) | same | same | None |
| Google Chirp 3 HD | ar-XA (generic Arabic only) | ar-XA-Chirp3-HD-{Achernar, Aoede, Kore, Zephyr, ...} | Streaming (PCM/OGG_OPUS/MULAW) | not published | ~$30, first 1M free/month (aggregator) | Server only (service account) | Regional processing; retention not stated | None |
| Google Gemini TTS (2.5 Flash/Pro, 3.1 Flash preview) | ar-EG GA, ar-001 (World) preview; no ar-SA | 30 prebuilt Gemini voices, accent via prompt | Cloud TTS bidi stream (starts after half-close); Vertex unidirectional | "Low latency"; one unverified 180 ms target | $0.50/1M input text tokens + $10/1M output audio tokens (2.5 Flash) | Server only | Regional processing | None; Saudi accent would rely on prompt steering, untested |
| OpenAI gpt-4o-mini-tts / gpt-realtime-mini | Not dialect-specific; instructions can steer accent | 11-13 shared voices (alloy, ash, coral ...) | HTTP chunked; Realtime WebSocket/WebRTC | not found | not found in this pass | Realtime has ephemeral client tokens | Not checked | Forum reports of non-English accent regressions in realtime-mini snapshots |
| Amazon Polly neural | Gulf Arabic ar-AE (also MSA via `arb` lang tag); Zeina = MSA standard only | Hala (F, ar-AE, 2022), Zayd (M, ar-AE, 2023), Zeina (MSA, standard) | HTTP stream | not found | not found in this pass | Server only (SigV4) | Not checked | None found |
| Groq Orpheus Arabic Saudi (Canopy Labs) | Saudi dialect | fahad, sultan, lulwa, noura (some listings also add abdullah, aisha) | Speech endpoint, WAV default | "low latency", no number | $40 | Server only | Groq policy not checked | None found |
| Cartesia Sonic 3 / 3.5 / 3.6 | Arabic among 42 languages; no dialect detail | not found | WebSocket | ~90 ms model, ~190 ms end-to-end (vendor); 166 ms third-party | ~$37-50 (aggregator, conflicting) | Server or token | Not checked | None |
| MiniMax Speech 2.6 | Arabic among 51 languages | "Calm Woman", "Friendly Guy" | yes | < 250 ms (third-party) | not found | Server | Not checked | None |
| Telnyx NaturalHD Arabic (2025-11-04) | Gulf Arabic named; no tashkeel needed | haqq, qadir, layla, shams, sakina | Voice API (telephony) | not found | not found | Telephony-oriented | Not checked | None |
| Munsit (CNTXT AI, Abu Dhabi) | Emirati TTS (Apr 2026); blogs claim Najdi, Hijazi, Fus'ha | not found | "real time" | not quantified | not found | Not checked | Not checked | Vendor self-ranking only |
| SILMA TTS | MSA + Saudi dialect, cloning | not found | not found | not found | not found | Open small/large models on Arena | n/a | In Arabic TTS Arena |
| Open models: Habibi, NAMAA-Saudi-TTS (v1/v2, Chatterbox-based, Najdi), Wittify Fasee7-Najdi-Small (VoxCPM2 LoRA), Lahgtna, Audar-TTS, Arabic F5-TTS, XTTS v2, Fish Speech, MOSS-TTS Saudi fine-tune | Saudi/Najdi fine-tunes exist | cloning | self-host | GPU-dependent | self-host cost | Not on-phone at quality | Full control | Habibi paper and Arabic TTS Arena (below) |

## Which providers do native Saudi/Gulf speakers rate natural vs robotic?

### Takeaway
I found no Reddit, X or YouTube threads in which native Saudi or Gulf speakers compare commercial TTS voices. The only structured evidence is one academic MOS study (Habibi, Jan 2026), which rates ElevenLabs v3 at about 3.45/5 naturalness for Saudi speech against 3.89 for UAE and 4.20 for MSA. Saudi is the weakest Gulf variety for every system tested. Everything else is a vendor claim, so the project needs its own blind listening test with Saudi listeners.

### Cited Findings
- Habibi benchmark, human MOS. **Saudi (SAU):** ElevenLabs v3-alpha DMOS 3.70, SMOS 3.16, NMOS 3.45. Habibi specialized model 3.77 / 3.69 / 3.56. **UAE:** ElevenLabs 4.01 / 3.60 / 3.89. **MSA:** ElevenLabs 4.12 / 3.53 / 4.20. **EGY:** ElevenLabs NMOS 3.99. — [Habibi, arXiv 2601.13802v2](https://arxiv.org/html/2601.13802v2)
- Habibi objective scores. **Saudi:** ElevenLabs v3 WER-O 18.94 and UTMOS 2.80. **UAE:** ElevenLabs WER-O 7.61. Saudi output is much harder for ASR to transcribe than UAE output. The authors say ElevenLabs "may prioritize output naturalness over faithful reproduction" of the reference voice, and that it scored the highest UTMOS on every dialect. — [Habibi, arXiv](https://arxiv.org/html/2601.13802v2)
- The Habibi authors claim their open model matches or beats Eleven v3 on most dialect metrics. ElevenLabs stays stronger on Saudi DMOS and WER-S. — [Habibi, arXiv](https://arxiv.org/html/2601.13802v1)
- Navid (Riyadh) launched the Arabic TTS Arena on Hugging Face on 2026-03-25, using Bradley-Terry ranking of pairwise votes. About 14-15 systems are listed, mostly open (Arabic F5-TTS, Spark, Chatterbox, Fish Speech, Habibi, Hamsa, KaniTTS, Lahgtna, MOSS-TTS, OuteTTS, SILMA small/large, SpeechT5, XTTS v2). — [Middle East AI News](https://www.middleeastainews.com/p/saudi-ai-firm-launches-community); [Space](https://huggingface.co/spaces/Navid-AI/Arabic-TTS-Arena/blob/main/app.py)
- Arena integrity audit: an audit began after a vote surge on July 23 in which Audar-TTS-V1-Pro won 91 of 92 battles. The rankings may have been manipulated. — [Plushcap mirror of HF blog](https://www.plushcap.com/content/huggingface/blog/huggingface-on-the-integrity-of-the-arabic-tts-arena-leaderboard)
- HUMAIN and SDAIA published SawtArabi, an Arabic-English dialectal and code-switched TTS benchmark, at Interspeech 2025 (older). — [Middle East AI News](https://www.middleeastainews.com/p/humain-sawtarabi-arabic-tts-benchmark)
- On ElevenLabs Arabic, a 2026 practitioner guide says "the model reads the language; the accent comes from the voice." Pick a voice that already speaks the dialect, and write the script in dialect, not MSA. — [Mohamed Metwally](https://www.mohamedmetwally.art/en/blog/arabic-ai-voice-over)
- Competitor views (biased): Munsit says ElevenLabs has no Gulf dialect-specific model. Hakim says ElevenLabs Arabic is competent for MSA but does not differentiate dialects. — [Munsit](https://www.munsit.com/blog/elevenlabs-alternatives); [Hakim](https://tryhakim.ai/en/alternatives/elevenlabs)
- Azure ar-SA voices are described as Hamed "Najdi-leaning" and Zariyah "Hejazi-friendly". The source is a reseller description. — [SpeechGen](https://speechgen.io/en/tts-arabic-saudi-arabia/)
- Gemini TTS lists only ar-EG (GA) and ar-001 (preview) for Arabic. There is no Saudi locale. — [Google Cloud docs](https://docs.cloud.google.com/text-to-speech/docs/gemini-tts)
- Google Chirp 3 HD has only generic ar-XA. — [Google Cloud voices](https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd)
- Polly Hala and Zayd are Gulf Arabic (ar-AE) neural voices that can also speak MSA. — [AWS 2023 news](https://aws.amazon.com/about-aws/whats-new/2023/08/amazon-polly-gulf-arabic-male-ntts-voice); [Polly voices](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html)
- Groq hosts a dedicated Saudi-dialect model, canopylabs/orpheus-arabic-saudi, with four voices. Groq describes it as "authentic Saudi Arabic" (vendor claim). — [Groq blog](https://groq.com/blog/canopy-labs-orpheus-tts-is-live-on-groqcloud); [Groq model card](https://console.groq.com/docs/model/canopylabs/orpheus-arabic-saudi)
- Open Saudi models: NAMAA-Saudi-TTS is Chatterbox-based and Najdi; its V2 card warns it "will produce Najdi-flavored output even for other Arabic dialect inputs". Wittify Fasee7-Najdi-Small is a VoxCPM2 LoRA. — [NAMAA](https://huggingface.co/NAMAA-Space/NAMAA-Saudi-TTS); [NAMAA V2](https://huggingface.co/NAMAA-Space/NAMAA-Saudi-TTS-V2); [Fasee7](https://huggingface.co/Wittify/Fasee7-Najdi-Small)
- OpenAI realtime: community reports describe regressions in accent quality for non-English languages between gpt-realtime-mini snapshots (anecdotal). — [OpenAI forum](https://community.openai.com/t/realtime-regression-in-non-english-production-voice-agents-gpt-realtime-mini-vs-gpt-realtime-mini-2025-10-06/1380643/6)
- Telnyx NaturalHD Arabic voices claim "natural pauses and stress in Gulf Arabic" and need no tashkeel (vendor claim, 2025-11-04). — [Telnyx](https://telnyx.com/release-notes/arabic-tts-naturalhd)
- Munsit Emirati TTS launched in April 2026, with no published benchmarks. — [The Arabian Post](https://thearabianpost.com/munsit-sharpens-arabic-voice-race/)

### Inferences
- For this app's Saudi-accented spoken Arabic, the realistic shortlist is ElevenLabs (Flash v2.5 or v4 Turbo with a Saudi library voice), Azure ar-SA Hamed/Zariyah (stable, cheap, older-sounding neural), and Groq Orpheus Arabic Saudi (purpose-built Saudi, $40/1M). Google and OpenAI have no Saudi-specific voice.
- The translator will likely output MSA-leaning text. Dialect voices read MSA text with an accent, not true dialect. Habibi's Saudi WER suggests even good models struggle with Saudi dialect text itself.
- The arena data is mostly open models and has had integrity problems, so it does not settle the commercial choice.

### Gaps
- No Reddit, X or YouTube native-speaker comparisons were found (searches returned vendor pages only).
- No independent test of Azure ar-SA, Polly Hala/Zayd, Groq Orpheus Saudi or ElevenLabs v4 on Saudi speech.
- The current Arabic TTS Arena leader and the outcome of its audit were not retrieved.
- Lahajati, Intella, Kalimat/Mawdoo3, SDAIA/ALLaM voice, Hume Octave, Fish Audio, Speechify, PlayHT and Resemble: no Arabic dialect details found in this pass.

## Latency to first audio, sentence-level synthesis, and context parameters

### Takeaway
Fast streaming tiers advertise roughly 75-190 ms to first audio: ElevenLabs Flash v2.5 and v4 Turbo, Cartesia Sonic, Azure neural, and MiniMax. Network and app overhead push real measurements to about 170-200 ms. Among the providers covered, only ElevenLabs documents explicit cross-request context: `previous_text`/`next_text`, or up to 3 `previous_request_ids`/`next_request_ids`. That is what keeps per-sentence synthesis prosody continuous.

### Cited Findings
- ElevenLabs Flash v2.5 is ~75 ms (vendor). Independent Vapi testing measured ~197 ms median to first audio. — [WebSearch summary of ElevenLabs/Vapi](https://humannessindex.vapi.ai/models/elevenlabs-flash-v2-5); [ElevenLabs models](https://elevenlabs.io/docs/models)
- The ElevenLabs models page gives Flash v2.5 "~100ms" excluding app and network, with a 40,000-character limit. Turbo v2.5 is deprecated in favour of Flash. Multilingual v2 has higher latency and a 10k limit. v3 has a 5k limit. v3 Conversational is ~165 ms. — [ElevenLabs models](https://elevenlabs.io/docs/models)
- Eleven v4 Turbo has a median generation latency of ~100 ms and supports WebSocket. v4 accepts up to 10,000 characters per request. — [Origami.sa, 2026-09-29](https://origami.sa/en/blog/elevenlabs-eleven-v4-voice-ai-arabic/); [ElevenLabs blog](https://elevenlabs.io/blog/eleven-v4)
- ElevenLabs stream endpoint parameters:
  - `previous_text`/`next_text` "improve continuity when concatenating generations".
  - Up to 3 `previous_request_ids`/`next_request_ids`; when sent, these take precedence over the text parameters.
  - `language_code` is not supported on multilingual_v2.
  - `optimize_streaming_latency` is deprecated.
  - `apply_text_normalization` accepts auto/on/off.
  — [ElevenLabs API reference](https://elevenlabs.io/docs/api-reference/text-to-speech/stream)
- Azure HD and non-HD neural voices both have latency "Less than 300 ms". Azure OpenAI HD voices are "Greater than 500 ms". — [Microsoft Learn HD voices](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/high-definition-voices)
- Azure DragonHD has no Arabic persona. HD Flash supports only zh-CN and en-US. Dragon HD Omni voices are multilingual through `<lang>` but list no Arabic persona. — [Microsoft Learn](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/high-definition-voices)
- Cartesia Sonic 3 is ~90 ms model and ~190 ms end-to-end (vendor), 166 ms third-party. Sonic 3.5 is under 90 ms. Sonic 3.6 is now GA. — [invideo blog](https://invideo.io/blog/cartesia-sonic-ai-voice/); [Cartesia docs](https://docs.cartesia.ai/build-with-cartesia/tts-models/sonic-3-5.md)
- Gemini TTS streaming: the Cloud TTS bidi API "starts only after the client sends a half-close", which limits incremental text streaming. Vertex is unidirectional. — [Google Cloud docs](https://docs.cloud.google.com/text-to-speech/docs/gemini-tts)
- MiniMax Speech 2.6 is under 250 ms end-to-end (third-party). — [CometAPI](https://www.cometapi.com/ar/minimax-releases-minimax-speech-2-6/)

### Inferences
- With one finished translated sentence per request, any of the fast tiers stays under ~300 ms of added latency.
- To protect prosody, send each sentence with `previous_request_ids` (ElevenLabs), or synthesize with the prior sentence as context.
- Azure supports multi-sentence SSML but has no cross-request context parameter (none was found).
- Speaking each sentence independently is likely fine for a translator. Each turn is short, and natural pauses happen between turns.

### Gaps
- No measured Arabic-specific TTFA for any provider. Arabic may tokenize differently from English, so latency could differ.
- No published latency for Groq Orpheus Arabic Saudi, Polly, or OpenAI gpt-4o-mini-tts.
- Whether Azure, Google, or Groq accept previous/next context was not confirmed (none found).

## Price, free tiers and commercial and privacy terms

### Takeaway
The fast tiers cost roughly $15-50 per 1M characters:

| Option | Price per 1M chars |
|---|---|
| Azure neural | ~$15 |
| Chirp 3 HD | ~$30 (1M/month free) |
| ElevenLabs Flash / v4 Turbo | $40 |
| Groq Orpheus Saudi | $40 |
| Cartesia | ~$37-50 |
| ElevenLabs higher-quality models | $80 |

At about 1,000 characters per minute of speech, this works out to roughly $0.015-0.08 per minute. ElevenLabs' no-logging mode is enterprise-only.

### Cited Findings
- ElevenLabs API pricing: Flash/Turbo $0.04/1K; Multilingual v2 and v3 $0.08/1K; v3 Conversational $0.04/1K. Plans run from Free/PAYG and Starter $6 through Creator $22, Pro $99, Scale $299 and Business $990. Startup Grants give 33M characters over 12 months. — [ElevenLabs API pricing](https://elevenlabs.io/pricing/api)
- Eleven v4 is $0.08/1K and v4 Turbo $0.04/1K after the launch discount ($0.022/$0.011) ended on 2026-10-12. Origami estimates ~1,000 characters per minute of speech. — [Origami.sa](https://origami.sa/en/blog/elevenlabs-eleven-v4-voice-ai-arabic/)
- ElevenLabs Zero Retention Mode is set with `enable_logging=false`. It is "available to select enterprise customers", covers `/v1/text-to-speech/*` and the TTS WebSocket, and restricts logging of TTS text input and audio output. — [ElevenLabs ZRM](https://elevenlabs.io/docs/developer-guides/zero-retention-mode)
- Azure neural is ~$15/1M and Neural HD ~$22/1M (aggregator, 2026-10-18). The official page shows the HD rate as a placeholder. — [developersdigest](https://www.developersdigest.tech/models/speech/azure); [Azure pricing](https://azure.microsoft.com/en-in/pricing/details/speech)
- Google Chirp 3 HD is ~$30/1M with the first 1M characters free each month (aggregator). — [developersdigest](https://www.developersdigest.tech/models/speech/google-cloud)
- Gemini 2.5 Flash TTS costs $0.50 per 1M input text tokens and $10 per 1M output audio tokens. — [Google pricing (de)](https://cloud.google.com/text-to-speech/pricing?hl=de)
- Groq Orpheus Arabic Saudi is $40/1M characters. — [Groq blog](https://groq.com/blog/canopy-labs-orpheus-tts-is-live-on-groqcloud)
- Cartesia is credit-based. Estimates range from about $50/1M at the entry Pro plan to $37-39/1M on larger plans, and the sources conflict. — [eesel](https://www.eesel.ai/blog/cartesia-sonic-3-pricing)
- Gemini processing happens in the region where the request is made. The page makes no retention statement. — [Google Cloud docs](https://docs.cloud.google.com/text-to-speech/docs/gemini-tts)

### Inferences
- For a hobby or early-stage translator, Azure ar-SA is the cheapest Saudi-labelled option. ElevenLabs Flash or v4 Turbo with a Saudi library voice is the likely quality pick at about 2.7x the price. Groq Orpheus Saudi sits at the same price as ElevenLabs and is worth a blind A/B.
- Under the project's AGENTS.md rules, only ephemeral provider credentials may reach clients. ElevenLabs and Azure both support server-side minting or short-lived tokens. Google, Polly and Groq would need a server proxy.

### Gaps
- Official Azure, OpenAI, Polly and Cartesia per-character prices were not confirmed from the vendors' own pages.
- Retention defaults for Azure TTS, Groq, Cartesia and OpenAI TTS were not checked in this pass.
- Commercial-use licence terms for open Saudi models (NAMAA, Fasee7, Habibi) were not checked.
