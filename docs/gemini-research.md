# Gemini Live Translation research — 2026-11-12

The exact requested model exists: `gemini-3.5-live-translate-preview`. It is an audio-only, continuously streaming interpreter rather than a turn-based assistant. It does not accept instructions/tools. It takes PCM16 little-endian mono at 16 kHz and returns PCM16 mono at 24 kHz; Google recommends 100 ms input chunks. `echoTargetLanguage: false` suppresses translated audio for speech already in the destination language. [Translation guide](https://aistudio.google.com/docs/live-api/live-translate), [model page](https://aistudio.google.com/docs/models/gemini-3.5-live-translate-preview).

## Confirmed output language codes

The guide lists 78 language/script/region entries, with two Norwegian codes. All ten Tarjimak languages are included. Use `zh-Hans` for Mandarin with simplified Chinese captions; the documented name is Chinese (Simplified), not a separate Mandarin dialect guarantee. Saudi Hijazi/Najdi quality is not separately certified by the table.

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

**Documentation discrepancy:** transcript enablement fields belong at `setup.inputAudioTranscription` and `setup.outputAudioTranscription`, while `translationConfig` belongs inside `setup.generationConfig`. The translation guide incorrectly nests transcripts under generationConfig. The API schema and [official live converter](https://github.com/googleapis/js-genai/blob/main/src/converters/_live_converters.ts) agree on the correct placement.

## Hold and automatic direction implications

General Live API docs support default server VAD plus `{"realtimeInput":{"audioStreamEnd":true}}` when input pauses. Sending audio later reopens that input stream. With VAD explicitly disabled, use `activityStart:{}` / `activityEnd:{}` instead, never `audioStreamEnd` in that configuration. Those manual controls are documented for general Live models; translation-specific docs describe a continuous pipeline and do not separately guarantee manual VAD compatibility. Safest first build: gate input on hold and flush with `audioStreamEnd`, buffering received translated audio until release so playback never cuts off the held utterance. [VAD guide](https://aistudio.google.com/docs/live-api/capabilities#use-automatic-vad).

Inference for Auto: feed both direction sessions while listening with `echoTargetLanguage:false`, consult returned source `languageCode`, accept only the matching source/destination side, buffer playback until local VAD detects an utterance end, and suppress mic capture until all playback and an echo-tail guard finish. This avoids relying on guesswork from the previous speaker, but doubles sent audio in Auto and must be recorded accurately. If language is ambiguous/unsupported, keep output gated and offer the hold fallback. This is an implementation proposal, not a provider guarantee.

The live research above verifies contract details, not real translation quality, latency, account access, Saudi dialect performance, or mobile hardware behavior. No credential was available to this research agent, so no live provider call was made.

## Review follow-up (12 November 2026)
Re-read the live ephemeral-token guide and Live API reference. Both constraints and setup now include `sessionResumption: {}`. `goAway` pauses with a session-expired reason. Resume is an explicit user action opening fresh sessions; no resumption handle or transcript history is retained. `generationComplete` and `turnComplete` finish output after playback drains, with a bounded fallback for missing signals. This is protocol-fixture evidence, not live service acceptance.
