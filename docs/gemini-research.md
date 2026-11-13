# Gemini Live Translation research — 2026-11-12

The exact model is `gemini-3.5-live-translate-preview`, an audio-only, continuously streaming interpreter. It takes PCM16 little-endian mono at 16 kHz and returns PCM16 mono at 24 kHz. Google recommends 100 ms input chunks. `echoTargetLanguage: false` suppresses translated audio for speech already in the destination language. The current guide documents translation instructions at setup, including register. See the 13 November update below. [Translation guide](https://aistudio.google.com/docs/live-api/live-translate) · [Model page](https://aistudio.google.com/docs/models/gemini-3.5-live-translate-preview)

## Confirmed output language codes

The guide lists 78 language/script/region entries, with two Norwegian codes. All ten Alo languages are included. Use `zh-Hans` for Mandarin with simplified Chinese captions; the documented name is Chinese (Simplified), not a separate Mandarin dialect guarantee. Saudi Hijazi/Najdi quality is not separately certified by the table.

| Code | Language | Code | Language |
|---|---|---|---|
| af | Afrikaans | kk | Kazakh |
| ak | Akan | km | Khmer |
| sq | Albanian | rw | Kinyarwanda |
| am | Amharic | ko | Korean |
| ar | Arabic | lo | Lao |
| hy | Armenian | lv | Latvian |
| az | Azerbaijani | lt | Lithuanian |
| eu | Basque | mk | Macedonian |
| be | Belarusian | ms | Malay |
| bn | Bengali | ml | Malayalam |
| bg | Bulgarian | mr | Marathi |
| my | Burmese | mn | Mongolian |
| ca | Catalan | ne | Nepali |
| zh-Hans | Chinese (Simplified) | no, nb | Norwegian |
| zh-Hant | Chinese (Traditional) | fa | Persian |
| hr | Croatian | pl | Polish |
| cs | Czech | pt-BR | Portuguese (Brazil) |
| da | Danish | pt-PT | Portuguese (Portugal) |
| nl | Dutch | pa | Punjabi |
| en | English | ro | Romanian |
| et | Estonian | ru | Russian |
| fil | Filipino | sr | Serbian |
| fi | Finnish | sd | Sindhi |
| fr | French | si | Sinhala |
| gl | Galician | sk | Slovak |
| ka | Georgian | sl | Slovenian |
| de | German | es | Spanish |
| el | Greek | su | Sundanese |
| gu | Gujarati | sw | Swahili |
| ha | Hausa | sv | Swedish |
| he | Hebrew | ta | Tamil |
| hi | Hindi | te | Telugu |
| hu | Hungarian | th | Thai |
| is | Icelandic | tr | Turkish |
| id | Indonesian | uk | Ukrainian |
| it | Italian | ur | Urdu |
| ja | Japanese | uz | Uzbek |
| jv | Javanese | vi | Vietnamese |
| kn | Kannada | zu | Zulu |

Source: [complete language table](https://aistudio.google.com/docs/live-api/live-translate#supported-languages).

## Server credential provisioning

`POST https://generativelanguage.googleapis.com/v1beta/auth_tokens`

Server header: `x-goog-api-key: GEMINI_API_KEY`. Return only the response `name` token to the client. Default one session use; default new-session deadline 60 seconds; default message deadline 30 minutes. Create one token per direction. Credentials are ephemeral but still visible to their browser holder. [Ephemeral-token guide](https://aistudio.google.com/docs/live-api/ephemeral-tokens).

Raw REST payload (supported schema, different from SDK shape):

```json
{
  "uses": 1,
  "expireTime": "<ISO timestamp 30 minutes ahead>",
  "newSessionExpireTime": "<ISO timestamp 60 seconds ahead>",
  "bidiGenerateContentSetup": {
    "model": "models/gemini-3.5-live-translate-preview",
    "generationConfig": {
      "responseModalities": ["AUDIO"],
      "translationConfig": {"targetLanguageCode": "en", "echoTargetLanguage": false}
    },
    "inputAudioTranscription": {},
    "outputAudioTranscription": {}
  }
}
```

Verified in Google's [current discovery schema](https://generativelanguage.googleapis.com/$discovery/rest?version=v1beta), revision `20261111`, saved selectively as `discovery-relevant.json`. When `bidiGenerateContentSetup` is supplied with no field mask, it entirely determines setup. The docs' REST sample uses `liveConnectConstraints`, which is actually an SDK input field; the [SDK token converter](https://github.com/googleapis/js-genai/blob/main/src/converters/_tokens_converters.ts) transforms it to `bidiGenerateContentSetup`.

## Browser transport and events

For ephemeral tokens the [official SDK implementation](https://github.com/googleapis/js-genai/blob/main/src/live.ts) selects:

`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=<encoded token.name>`

The normal API-key endpoint instead uses `BidiGenerateContent?key=...`; do not put a long-lived key in a browser URL. Current guides mandate `v1beta`; old SDK comments/Context7 excerpts claiming `v1alpha` only are stale. Send `{ "setup": <same setup as above> }` first. Wait for `setupComplete` before audio. [WebSocket reference](https://aistudio.google.com/api-reference/live/bidi-generate-content).

Audio frame:

```json
{"realtimeInput":{"audio":{"data":"<base64 PCM16>","mimeType":"audio/pcm;rate=16000"}}}
```

Read all applicable fields in a response: `serverContent.inputTranscription.{text,languageCode}`, `serverContent.outputTranscription.{text,languageCode}`, and every `serverContent.modelTurn.parts[].inlineData.{data,mimeType}`. Do not use an `else if` chain that loses co-occurring audio/captions. `turnComplete` and `generationComplete` are control signals; `interrupted` clears queued playback. Caption/audio ordering is not guaranteed. `goAway` signals impending disconnection. [Live API schema](https://aistudio.google.com/api-reference/live).

Transcript enablement fields belong at `setup.inputAudioTranscription` and `setup.outputAudioTranscription`, while `translationConfig` belongs inside `setup.generationConfig`. The current translation guide corrected the earlier example that nested transcripts under `generationConfig`. [WebSocket setup example](https://aistudio.google.com/docs/live-api/live-translate#setup-message-configuration) · [Official Live converter](https://github.com/googleapis/js-genai/blob/main/src/converters/_live_converters.ts)

## Hold and automatic direction implications

General Live API docs support default server VAD plus `{"realtimeInput":{"audioStreamEnd":true}}` when input pauses. Sending audio later reopens that input stream. With VAD explicitly disabled, use `activityStart:{}` / `activityEnd:{}` instead, never `audioStreamEnd` in that configuration. Those manual controls are documented for general Live models; translation-specific docs describe a continuous pipeline and do not separately guarantee manual VAD compatibility. The initial immediate-flush proposal was superseded by the measured two-second synthetic input tail below. Capture still stops before playback; received translated audio stays buffered until release. [VAD guide](https://aistudio.google.com/docs/live-api/capabilities#use-automatic-vad).

Inference for Auto: feed both direction sessions while listening with `echoTargetLanguage:false`, consult returned source `languageCode`, accept only the matching source/destination side, buffer playback until local VAD detects an utterance end, and suppress mic capture until all playback and an echo-tail guard finish. This avoids relying on guesswork from the previous speaker, but doubles sent audio in Auto and must be recorded accurately. If language is ambiguous/unsupported, keep output gated and offer the hold fallback. This is an implementation proposal, not a provider guarantee.

The original research above verified contract details only, without provider credentials. Later authorized live measurements are recorded below; they do not establish Saudi dialect quality or mobile hardware behavior.

## Review follow-up (12 November 2026)
Re-read the live ephemeral-token guide and Live API reference. Both constraints and setup now include `sessionResumption: {}`. `goAway` pauses with a session-expired reason. Resume is an explicit user action opening fresh sessions; no resumption handle or transcript history is retained. `generationComplete` and `turnComplete` finish output after playback drains, with a bounded fallback for missing signals. This is protocol-fixture evidence, not live service acceptance.

## LIVE_FIX measurements and current implementation — 12 November 2026

The reproduced failure was short input followed by immediate `audioStreamEnd`: three unchanged English→Arabic attempts received setup acknowledgment but no captions or audio within the bounded drain. A 6.9945-second English sample produced Arabic with the same token/setup shape. Adding two seconds of paced synthetic PCM silence to the original 1.9995-second sample then produced captions and speech twice consecutively. This isolates input duration/final flushing as the actionable failure mode; it does not establish Google's internal cause or a universally sufficient silence duration. See [sessions 1–6 and 11–12](live-check.md).

Production `endInput()` now follows the measured sequence in both Hold and Auto: gate real microphone capture, send twenty 100 ms zero-filled PCM frames over two seconds, then send `audioStreamEnd`. Hold retains its 250 ms release/partial-buffer flush; Auto retains local VAD. New input, turn completion, Pause, Stop, failure and interruption cancel pending tails. Sent-audio metrics count only frames actually sent, including both Auto destinations and partial tails. The official [translation guide](https://aistudio.google.com/docs/live-api/live-translate#sending-audio) specifies 100 ms PCM chunks; the two-second tail is a locally tested workaround, not a documented protocol requirement.

The second failure was completion detection: after speech, the service kept emitting exact-zero PCM packets about every 250 ms. Sessions 5–6 contained 45/67 and 42/66 entirely zero frames. Treating each packet as playable output kept extending playback/quiet detection. The provider now drops leading and terminal exact-zero frames, retains at most six seconds of an interior zero run, and flushes that run before the next nonzero frame. Even ±1 PCM16 least-significant-bit samples are preserved. The controller credits silence that already elapsed after playback drained, while replay retains the interior pause. `finishTurn()` clears both providers' pending buffers and gates delivery until new captured input. [Measured packet evidence](live-check.md), [sanitized sequence fixture](../tests/fixtures/gemini-live-tail.json).

No server `generationComplete` or `turnComplete` was observed in these successful streams. The app uses its six-second quiet fallback after relevant output and waits for playback to drain; the harness uses the same quiet duration inside a bounded 12-second drain after the wire end event. `output_quiet` means local quiet was observed, not that the server acknowledged completion. That distinction matches the [translation guide's continuous-stream model](https://aistudio.google.com/docs/live-api/live-translate#live-agent-vs-live-translation); generic [completion fields](https://aistudio.google.com/api-reference/live#BidiGenerateContentServerContent) must not be assumed to arrive for each local utterance.

| Session | Default production path | Returned source / output codes | First non-silent audio from input start |
|---|---|---|---|
| 13 | Short English → Arabic | en / ar | 3423 ms |
| 14 | Short English → Mandarin | en / zh-Hans | 3524 ms |
| 15 | Actual 1.75 s Arabic → English | ar / en | 3448 ms |
| 16 | Actual 1.50 s Mandarin → English | zh / en | 3520 ms |

All four used the default provider path without experimental flags and ended as `output_quiet`. Sessions 13–14 saved the complete short-question captions and translated WAVs; their provenance is in the [speech manifest](../tests/fixtures/speech/manifest.json). These replace the longer, incomplete excerpts from Step 3, which remain in commit `125e6c4`; those excerpts must not be described as complete long-utterance translations. The [live report](live-check.md#step-4-app-behavior-verified) contains the configuration and timing evidence. These measurements establish sample translation and recognition, not sub-second latency or real-phone acceptance.

No credential/schema workaround was required in LIVE_FIX. Constrained ephemeral transport, raw `bidiGenerateContentSetup`, setup-root transcript fields, `generationConfig.translationConfig`, `echoTargetLanguage:false`, and `sessionResumption:{}` remained unchanged. The 13 November review below supersedes earlier descriptions of the translation guide.

## Arabic register controls — 13 November 2026

| Control | Current documented scope |
|---|---|
| `generationConfig.translationConfig.targetLanguageCode` | The translation table lists `ar` for Arabic. It lists region variants for some other languages but supplies no Saudi, Egyptian, Gulf or MSA Arabic code. [Supported languages](https://aistudio.google.com/docs/live-api/live-translate#supported-languages) |
| `setup.systemInstruction.parts[].text` | Guides terminology, formality/register, and speaker/addressee context. It must match the configured target and be set at session start. Use the same setup in the ephemeral token's `bidiGenerateContentSetup` and WebSocket message. [Translation instructions](https://aistudio.google.com/docs/live-api/live-translate#system-instructions) · [Token constraints](https://aistudio.google.com/docs/live-api/ephemeral-tokens) |
| `echoTargetLanguage` | Enables or suppresses parroting when input already matches the target language. It does not select an output register. Alo keeps it false. [Translation configuration](https://aistudio.google.com/docs/live-api/live-translate#setup-message-configuration) |
| Voice and style | The model guide describes voice replication and its limitations. Named prebuilt voices and speech configuration appear in the general Live agent API. The translation guide does not document a supported named-voice, dialect, accent or speed field for this model. The generic transcription language hints affect recognition. [Translation limitations](https://aistudio.google.com/docs/live-api/live-translate#limitations) · [Live speech configuration](https://aistudio.google.com/docs/live-api/capabilities#change-the-voice) · [WebSocket API reference](https://aistudio.google.com/api-reference/live) |

Only documented register instructions were varied. The model, `ar` target, transcription fields, no-echo policy and input timing were held constant. Marker results are a lexical comparison and do not establish a speaker's accent or reliability across spontaneous speech.

The [live comparison](polish-dialect.md) returned `en / ar` and audio for all 15 English probes. MSA produced standard wording on four of five, versus no baseline phrases and two Gulf-instruction phrases without Egyptian markers. The price question remained Egyptian under MSA. Median first non-silent audio from the voiced boundary was 2394 ms with MSA and 2395 ms at baseline. The production browser and token mint now share one setup, with the MSA instruction only for `ar` targets. A separate dialect picker would need stronger evidence across native speakers and phrases. The two synthetic reverse probes did not confirm their intended meanings. The earlier Arabic fixture again returned `ar / en`, captions and audio.
