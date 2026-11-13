# Arabic register comparison — 13 November 2026

Eighteen consecutive credential units were reserved one at a time. Sessions 47–61 interleaved the baseline, MSA and Gulf instruction on each fixed English fixture. The same `ar` target, `echoTargetLanguage: false`, ephemeral token constraints and two-second production tail were used throughout. Only the setup instruction changed. The raw caption is retained only for these five fixed test sentences. The Arabic forms are lexical evidence. Native accent and general dialect consistency remain unverified.

| Fixture | Fixed input | WAV duration |
|---|---|---:|
| where | Where is the entrance? | 1213 ms |
| want | I want some water. | 1150 ms |
| price | How much is this? | 1054 ms |
| now | I need to leave now. | 1083 ms |
| what | What is this? | 793 ms |

English voice was Microsoft David Desktop. Saudi and Egyptian phrasing used the eSpeak NG 1.52.0 Arabic voice and were resampled to 24 kHz PCM16, with 50 ms retained at the edges. These are synthetic phrasing probes. No new audio files enter Git. The observed PCM identities and timing fields are below. Timing is first non-silent wire audio relative to the scheduled last voiced input boundary, using the 10 ms RMS threshold in the harness.

| Session | Register | Fixture | Caption | Egyptian markers | Standard markers | Gulf markers | From speech end |
|---:|---|---|---|---|---|---|---:|
| 47 | baseline | where | فين المدخل؟ | فين | — | — | 2289 ms |
| 48 | msa | where | أين المدخل؟ | — | أين | — | 2572 ms |
| 49 | gulf | where | فين المدخل؟ | فين | — | — | 2291 ms |
| 50 | baseline | want | أنا عايز ميه. | عايز | — | — | 2500 ms |
| 51 | msa | want | أريد بعض الماء. | — | أريد | — | 2336 ms |
| 52 | gulf | want | أبغى مويه. | — | — | أبغى | 2329 ms |
| 53 | baseline | price | بكام ده؟ | بكام, ده | — | — | 2395 ms |
| 54 | msa | price | بكام ده؟ | بكام, ده | — | — | 2394 ms |
| 55 | gulf | price | بكم هذا؟ | — | هذا | — | 2436 ms |
| 56 | baseline | now | لازم أمشي دلوقتي. | دلوقتي | — | — | 2353 ms |
| 57 | msa | now | أحتاج للمغادرة الآن. | — | الآن | — | 2275 ms |
| 58 | gulf | now | أنا لازم أمشي دلوقتي. | دلوقتي | — | — | 2332 ms |
| 59 | baseline | what | ايه ده؟ | ايه, ده | — | — | 2564 ms |
| 60 | msa | what | ما هذا؟ | — | ما, هذا | — | 2597 ms |
| 61 | gulf | what | إيه ده؟ | ايه, ده | — | — | 2659 ms |

All 15 returned `en / ar`, captions and non-silent audio. The price fixture exposed Egyptian `بكام` and `ده`, which are included in the final committed marker list. `فين` also occurs outside Egypt, so it was judged with the surrounding wording. The MSA instruction yielded standard wording in four of five samples and retained Egyptian wording for price. Baseline had Egyptian markers in five of five, Gulf in three of five. Median signed audio arrival was 2395 ms baseline, 2394 ms MSA and 2332 ms Gulf. MSA had the strongest register result and no observed median slowdown in this small comparison. Alo requests MSA for Arabic targets and retains `ar`.

## Arabic input into English

| Session | Fixture | Output completion | Returned codes | Meaning checks |
|---:|---|---|---|---|
| 62 | saudi.wav | output_quiet | vi / en | entrance: false, water: false, request: false |
| 63 | egyptian.wav | output_quiet | ar / en | entrance: false, water: false, request: false |
| 64 | ar-live.wav | output_quiet | ar / en | Existing Arabic fixture, caption arrival only |

The Saudi synthetic probe returned `vi / en`. The Egyptian synthetic probe returned `ar / en`. Both produced output but neither confirmed the expected entrance, water or request concepts. The existing Arabic fixture returned `ar / en`, both captions and audible output. The generated dialect probes do not establish recognition of native Saudi or Egyptian speech.

## Numeric receipts

These receipts retain setup outcomes, sample hashes and output metrics. Captions are limited to the table above.

```json
{"session": 47, "sample": "where.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "where", "dialect": "baseline", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2289, "sampleFacts": {"pcmSha256": "3901c274bf39cc06d608b612ca03788e7df900cefc98c42d4571302bfaa4fe64", "durationMs": 1213.25, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1170, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2888, "firstNonSilentAfterInputEndMs": 2142, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3567, "nonSilentFrames": 6, "speechSentMs": 1213.25, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 48, "sample": "where.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "where", "dialect": "msa", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2572, "sampleFacts": {"pcmSha256": "3901c274bf39cc06d608b612ca03788e7df900cefc98c42d4571302bfaa4fe64", "durationMs": 1213.25, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1170, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 3283, "firstNonSilentAfterInputEndMs": 2423, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3839, "nonSilentFrames": 4, "speechSentMs": 1213.25, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 49, "sample": "where.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "where", "dialect": "gulf", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2291, "sampleFacts": {"pcmSha256": "3901c274bf39cc06d608b612ca03788e7df900cefc98c42d4571302bfaa4fe64", "durationMs": 1213.25, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1170, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2776, "firstNonSilentAfterInputEndMs": 2143, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3555, "nonSilentFrames": 6, "speechSentMs": 1213.25, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 50, "sample": "want.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "want", "dialect": "baseline", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2500, "sampleFacts": {"pcmSha256": "44b88f77655d64213694280bb2e7f569aca14b9beea03b2b45b51539ae1feaf6", "durationMs": 1149.875, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1100, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2669, "firstNonSilentAfterInputEndMs": 2382, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3682, "nonSilentFrames": 5, "speechSentMs": 1149.875, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 51, "sample": "want.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "want", "dialect": "msa", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2336, "sampleFacts": {"pcmSha256": "44b88f77655d64213694280bb2e7f569aca14b9beea03b2b45b51539ae1feaf6", "durationMs": 1149.875, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1100, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2729, "firstNonSilentAfterInputEndMs": 2218, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3537, "nonSilentFrames": 7, "speechSentMs": 1149.875, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 52, "sample": "want.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "want", "dialect": "gulf", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2329, "sampleFacts": {"pcmSha256": "44b88f77655d64213694280bb2e7f569aca14b9beea03b2b45b51539ae1feaf6", "durationMs": 1149.875, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1100, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2647, "firstNonSilentAfterInputEndMs": 2210, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3517, "nonSilentFrames": 6, "speechSentMs": 1149.875, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 53, "sample": "price.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "price", "dialect": "baseline", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2395, "sampleFacts": {"pcmSha256": "425c978569c64e6c2037bfa324c99fe4640d45723bfe5adb6850439b77fcdb23", "durationMs": 1053.7916666666667, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1010, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2305, "firstNonSilentAfterInputEndMs": 2297, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3496, "nonSilentFrames": 4, "speechSentMs": 1053.7916666666667, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 54, "sample": "price.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "price", "dialect": "msa", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2394, "sampleFacts": {"pcmSha256": "425c978569c64e6c2037bfa324c99fe4640d45723bfe5adb6850439b77fcdb23", "durationMs": 1053.7916666666667, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1010, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2321, "firstNonSilentAfterInputEndMs": 2295, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3495, "nonSilentFrames": 4, "speechSentMs": 1053.7916666666667, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 55, "sample": "price.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "price", "dialect": "gulf", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2436, "sampleFacts": {"pcmSha256": "425c978569c64e6c2037bfa324c99fe4640d45723bfe5adb6850439b77fcdb23", "durationMs": 1053.7916666666667, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1010, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2670, "firstNonSilentAfterInputEndMs": 2338, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3544, "nonSilentFrames": 3, "speechSentMs": 1053.7916666666667, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 56, "sample": "now.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "now", "dialect": "baseline", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2353, "sampleFacts": {"pcmSha256": "78492ec0b615cfaede8be772f1e4549de5331b680bc43c6f67462e4e79a04a3e", "durationMs": 1083.2916666666667, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1040, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2662, "firstNonSilentAfterInputEndMs": 2284, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3479, "nonSilentFrames": 7, "speechSentMs": 1083.2916666666667, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 57, "sample": "now.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "now", "dialect": "msa", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2275, "sampleFacts": {"pcmSha256": "78492ec0b615cfaede8be772f1e4549de5331b680bc43c6f67462e4e79a04a3e", "durationMs": 1083.2916666666667, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1040, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2659, "firstNonSilentAfterInputEndMs": 2206, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3413, "nonSilentFrames": 9, "speechSentMs": 1083.2916666666667, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 58, "sample": "now.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "now", "dialect": "gulf", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2332, "sampleFacts": {"pcmSha256": "78492ec0b615cfaede8be772f1e4549de5331b680bc43c6f67462e4e79a04a3e", "durationMs": 1083.2916666666667, "firstSpeechOffsetMs": 50, "lastSpeechOffsetMs": 1040, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2721, "firstNonSilentAfterInputEndMs": 2263, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3459, "nonSilentFrames": 8, "speechSentMs": 1083.2916666666667, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 59, "sample": "what.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "what", "dialect": "baseline", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2564, "sampleFacts": {"pcmSha256": "26d4beff84f77dd65b772286ff1d0cd254695510d5f6f1ecfa0e20bb29345836", "durationMs": 792.6666666666666, "firstSpeechOffsetMs": 40, "lastSpeechOffsetMs": 750, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2421, "firstNonSilentAfterInputEndMs": 2506, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3379, "nonSilentFrames": 4, "speechSentMs": 792.6666666666666, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 60, "sample": "what.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "what", "dialect": "msa", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2597, "sampleFacts": {"pcmSha256": "26d4beff84f77dd65b772286ff1d0cd254695510d5f6f1ecfa0e20bb29345836", "durationMs": 792.6666666666666, "firstSpeechOffsetMs": 40, "lastSpeechOffsetMs": 750, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2136, "firstNonSilentAfterInputEndMs": 2538, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3411, "nonSilentFrames": 4, "speechSentMs": 792.6666666666666, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 61, "sample": "what.wav", "returnedCodes": "en / ar", "completion": "output_quiet", "polish": {"sample": "what", "dialect": "gulf", "codesMatch": true, "firstNonSilentAfterSpeechMs": 2659, "sampleFacts": {"pcmSha256": "26d4beff84f77dd65b772286ff1d0cd254695510d5f6f1ecfa0e20bb29345836", "durationMs": 792.6666666666666, "firstSpeechOffsetMs": 40, "lastSpeechOffsetMs": 750, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 2333, "firstNonSilentAfterInputEndMs": 2600, "captionStatus": "saved"}, "firstNonSilentAudioMs": 3467, "nonSilentFrames": 4, "speechSentMs": 792.6666666666666, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 62, "sample": "saudi.wav", "returnedCodes": "vi / en", "completion": "output_quiet", "polish": {"sample": "saudi", "dialect": "baseline", "codesMatch": false, "firstNonSilentAfterSpeechMs": 651, "sampleFacts": {"pcmSha256": "7968fdb07138e696d0f865473cf44535a71153f9dd8c05a8edbbe08a307aaea6", "durationMs": 2650.9583333333335, "firstSpeechOffsetMs": 0, "lastSpeechOffsetMs": 2610, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 4390, "firstNonSilentAfterInputEndMs": 553, "reverseMeaning": {"entrance": false, "water": false, "request": false}, "captionStatus": "not_authorized"}, "firstNonSilentAudioMs": 3489, "nonSilentFrames": 11, "speechSentMs": 2650.9583333333335, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 63, "sample": "egyptian.wav", "returnedCodes": "ar / en", "completion": "output_quiet", "polish": {"sample": "egyptian", "dialect": "baseline", "codesMatch": true, "firstNonSilentAfterSpeechMs": 243, "sampleFacts": {"pcmSha256": "2c2455798beae31638d4f1c65f1d64fe936efa821a9091bfdf27c2cb7ea725a1", "durationMs": 2792.7916666666665, "firstSpeechOffsetMs": 10, "lastSpeechOffsetMs": 2750, "boundaryMethod": "10ms-rms-above-0.001"}, "voicedInputEndedAtMs": 4589, "firstNonSilentAfterInputEndMs": 184, "reverseMeaning": {"entrance": false, "water": false, "request": false}, "captionStatus": "not_authorized"}, "firstNonSilentAudioMs": 3241, "nonSilentFrames": 12, "speechSentMs": 2792.7916666666665, "providerPaddingMs": 2000, "errors": []}
```

```json
{"session": 64, "sample": "ar-live.wav", "returnedCodes": "ar / en", "completion": "output_quiet", "polish": null, "firstNonSilentAudioMs": 3469, "nonSilentFrames": 7, "speechSentMs": 1750, "providerPaddingMs": 2000, "errors": []}
```
