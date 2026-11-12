# LIVE_FIX progress — 12 November 2026

## Final check — Step 5

`npm run live:check` ran once against the final provider/core code at 06:42 UTC (09:42 local), exited **0**, and passed all four Gemini directions. It used task sessions 17–20. Total task consumption: **20/40**, including every failed baseline and diagnostic; no automatic retry, OpenAI call, push or deployment. The earlier authorized run/incident is separate historical evidence below.

| Session | Direction | Literal source / output code | First wire audio | First non-silent audio | Outcome |
|---|---|---|---|---|---|
| 17 | English → Arabic | en / ar | 3411 ms | 3539 ms | output_quiet |
| 18 | Arabic → English | ar / en | 3560 ms | 3560 ms | output_quiet |
| 19 | English → Mandarin | en / zh-Hans | 3682 ms | 3682 ms | output_quiet |
| 20 | Mandarin → English | zh / en | 3506 ms | 3506 ms | output_quiet |

All four received source/translated captions and non-silent audio. Each sent exactly 2000 ms of synthetic PCM after its sample; the original credential/setup shape remained unchanged. Short speech previously lacked enough post-speech input to flush the continuous translator, and continuous exact-zero output prevented packet-based completion. The measured fixes are a bounded synthetic tail and silence-aware local completion with per-turn cleanup.

No quota/billing error was returned. Usage numbers are retained where received; this report does not establish account spend or billing configuration. Native-phone behavior, broad translation/dialect/overlap quality, acoustic latency and OpenAI live acceptance remain unverified. The first non-silent threshold is RMS > 0.001 for measurement only; production preserves every nonzero PCM sample, including quiet tails. No server utterance-complete event is claimed.

## Step 4: app behavior verified

| Task session | Default production path | Returned source / output codes | First non-silent audio | Result |
|---|---|---|---|---|
| 13 | Short English → Arabic | en / ar | 3423 ms | Complete sample caption saved: فين المدخل؟ |
| 14 | Short English → Mandarin | en / zh-Hans | 3524 ms | Complete sample caption saved: 入口在哪里？ |
| 15 | Actual 1.75 s Arabic sample → English | ar / en | 3448 ms | Captions and speech; output_quiet |
| 16 | Actual 1.50 s Mandarin sample → English | zh / en | 3520 ms | Captions and speech; output_quiet |

These runs used the updated `GeminiProvider.endInput()` directly, with no experimental input flag. The wire records confirm 2000 ms of provider-generated PCM silence before audioStreamEnd. Capture remains gated; Hold retains its 250 ms release/flush and Auto its local VAD. The provider suppresses terminal exact-zero output, preserves bounded interior pauses and nonzero word tails, and clears both directions on turn completion. Quiet completion is the app's six-second fallback, not a server completion event. The 12-second no-output guard remains sufficient for these measurements.

Current `ar-live.wav` and `zh-live.wav` now contain the complete short question with sessions 13–14 provenance. The longer excerpts reported in Step 3 remain available in commit `125e6c4`. Sent-audio metrics count actual synthetic padding, including cancelled partial tails. Real-provider fixtures and browser tests cover both modes, pause/error/cancellation, replay pause timing, mute, idle/empty-turn guards and synchronous send failures. The budget ledger also handles reproduced Windows atomic-rename contention with at most 150 ms of file-only retries; provider calls never retry automatically. Checks: **208 unit tests and 37 E2E tests**, build/lint/typecheck passed. Budget: **16/40**.

## Step 4: short-input confirmation before app changes

| Task session | Change from the short baseline | Returned codes | First non-silent audio | Result |
|---|---|---|---|---|
| 11 | 2000 ms of paced synthetic silence, then audioStreamEnd | en / ar | 3243 ms | Captions and speech observed |
| 12 | Identical repeat | en / ar | 3365 ms | Captions and speech observed |

The original 1.9995-second English fixture now produces Arabic in two consecutive sessions with the existing credential/setup shape. This supports adding a bounded synthetic tail after capture stops; it does not justify leaving the microphone open. Continuous zero-filled output still arrived afterward in both runs, independently confirming the completion problem. Budget at this checkpoint: **12/40**.

## Step 3: real speech inputs

| Task session | Input → target | Returned source / output codes | First non-silent audio | Saved evidence |
|---|---|---|---|---|
| 7 | English long → Arabic | en / ar | 3446 ms | ar-live.wav, 5.7632 s |
| 8 | English long → Mandarin | en / zh-Hans | 3428 ms | zh-live.wav, 5.4376 s |
| 9 | Actual Arabic fixture → English | ar / en | 3289 ms | Captions and non-silent output observed |
| 10 | Actual Mandarin fixture → English | zh / en | 3289 ms | Captions and non-silent output observed |

All four runs used the production setup. The WAVs are PCM16 mono at 24 kHz, with model/date/session/source-fixture and literal returned codes in `tests/fixtures/speech/manifest.json`. They came from translated audio, with digital-zero edges trimmed and interior silence/quiet samples preserved; no extra TTS call or account was needed. Original fallback WAV files remain unchanged. The captured captions end partway through the final phrase, so these are short speech excerpts, not evidence of complete utterance translation. Final-phrase flushing and short-input behavior remain for Step 4. No provider completion event was observed. Budget at this checkpoint: **10/40**.

Automated checks now also block unmocked external browser HTTP/WebSocket connections and external test-server/Playwright API requests, in addition to the existing unit/CLI guards. The negative network test and all 37 browser tests passed.

## Step 2: isolation

Step 2 stopped after the first prescribed variant passed twice consecutively. Only English sample length changed, from the original short phrase to 6.9945 seconds of two natural sentences. Production credentials/setup, 100 ms chunk pacing, immediate audioStreamEnd and the 12-second drain stayed unchanged.

| Task session | Experiment | Source / translated codes | First audio / first non-silent audio | Result |
|---|---|---|---|---|
| 1 | Unchanged baseline 1 | none / none | none | Setup only; no output |
| 2 | Unchanged baseline 2 | none / none | none | Setup only; no output |
| 3 | Unchanged baseline 3 | none / none | none | Setup only; no output |
| 4 | Longer speech 1 | en / ar | 3474 ms / not instrumented | Captions and audio arrived; original harness reported timeout because packets continued |
| 5 | Longer speech 2 | en / ar | 3371 / 3371 ms | Captioned non-silent output observed; completion unconfirmed |
| 6 | Longer speech 3 | en / ar | 3501 / 3501 ms | Captioned non-silent output observed; completion unconfirmed |

Sessions 5 and 6 each contained 19 non-silent frames, followed by ongoing zero-filled PCM. Their 45/67 and 42/66 entirely zero frames explain why packet-based quiet detection never finished. The diagnostic harness now distinguishes non-silent output from silence and reports bounded output observation without claiming a server completion event. The historical session 4 result is preserved unchanged below. No credential/schema change was needed to produce Arabic.

The later prescribed variants were not run because the stop criterion was reached. Short-utterance padding and application completion remain for Step 4; longer speech does not prove that a short hold works. Budget: **6/40**. No quota/billing error was returned; numeric usage evidence is retained per message below.

---

# Earlier authorized Gemini run, 12 November 2026

Mode: **live**. Sessions attempted: 4/12.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Command: npm run live:check. Gemini live traffic was explicitly authorized by the owner. OpenAI was deliberately disabled for this invocation. The run finished around 07:36 local time (UTC+03:00) with exit code **1**.

Gemini accepted the production token constraints and socket setup in all four sessions. English→Arabic and English→Mandarin returned no captions or audio within the bounded drain window. The reverse tests used English fallback speech and remain inconclusive. No schema rejection occurred, so no alternative shape was attempted and no provider code changed.

Only en language codes were observed. The 3007 ms audio observation is from English fallback input, not successful Arabic/Mandarin translation latency. Mandarin source-code normalization remains unverified.
Budget reached: no.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | production / production | true | false / false | false / — | — / — | drain_timeout |
| 2 | gemini ar→en | production / production | true | true / false | true / 3007 | en / en | inconclusive_same_language_fallback |
| 3 | gemini en→zh probe | production / production | true | false / false | false / — | — / — | drain_timeout |
| 4 | gemini zh→en probe | production / production | true | false / false | false / — | — / — | inconclusive_same_language_fallback |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T05:05:23.255Z",
    "newSessionExpireTime": "2026-11-12T04:36:23.255Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [
    {
      "stage": "stream",
      "code": "drain_timeout",
      "fields": [],
      "schemaRejection": false,
      "message": "[omitted: provider free text]"
    }
  ]
}
```

### Attempt 2

```json
{
  "sample": {
    "requestedLanguage": "ar",
    "spokenLanguage": "en",
    "fallback": true,
    "file": "ar.wav"
  },
  "configuredTarget": "en",
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T05:05:38.939Z",
    "newSessionExpireTime": "2026-11-12T04:36:38.939Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": []
}
```

### Attempt 3

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "zh-Hans",
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T05:05:55.509Z",
    "newSessionExpireTime": "2026-11-12T04:36:55.509Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [
    {
      "stage": "stream",
      "code": "drain_timeout",
      "fields": [],
      "schemaRejection": false,
      "message": "[omitted: provider free text]"
    }
  ]
}
```

### Attempt 4

```json
{
  "sample": {
    "requestedLanguage": "zh",
    "spokenLanguage": "en",
    "fallback": true,
    "file": "zh.wav"
  },
  "configuredTarget": "en",
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T05:06:11.183Z",
    "newSessionExpireTime": "2026-11-12T04:37:11.183Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": []
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — baseline-1 — 2026-11-12T06:00:44.852Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 1/40 consumed; 39 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | production / production | true | false / false | false / — | — / — | drain_timeout |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 1,
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:30:44.858Z",
    "newSessionExpireTime": "2026-11-12T06:01:44.858Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [
    {
      "stage": "stream",
      "code": "drain_timeout",
      "fields": [],
      "schemaRejection": false,
      "message": "[omitted: provider free text]"
    }
  ],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1248,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 15451
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — baseline-2 — 2026-11-12T06:01:52.725Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 2/40 consumed; 38 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | production / production | true | false / false | false / — | — / — | drain_timeout |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 2,
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:31:52.729Z",
    "newSessionExpireTime": "2026-11-12T06:02:52.729Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [
    {
      "stage": "stream",
      "code": "drain_timeout",
      "fields": [],
      "schemaRejection": false,
      "message": "[omitted: provider free text]"
    }
  ],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1485,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 15694
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — baseline-3 — 2026-11-12T06:02:19.859Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 3/40 consumed; 37 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | production / production | true | false / false | false / — | — / — | drain_timeout |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 3,
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:32:19.864Z",
    "newSessionExpireTime": "2026-11-12T06:03:19.864Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [
    {
      "stage": "stream",
      "code": "drain_timeout",
      "fields": [],
      "schemaRejection": false,
      "message": "[omitted: provider free text]"
    }
  ],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1480,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 15671
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).

## Step 1 conclusion — 12 November 2026

Task sessions 1–3 used the unchanged English sample, production constraints/setup, immediate audioStreamEnd and 12-second drain. Each received only setupComplete (1248, 1485 and 1480 ms from attempt start), then no serverContent, usageMetadata or provider close before the client ended the attempt (15451, 15694 and 15671 ms). This reproduces server silence; no content-bearing message was discarded by the provider adapter in these three runs. No quota/billing signal was returned. Budget: 3/40.


---

# Live check — long-1 — 2026-11-12T06:08:20.424Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 4/40 consumed; 36 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | long-speech; production / production | true | true / true | true / 3474 | en / ar | drain_timeout |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en-long.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 4,
  "experiment": "long-speech",
  "inputPattern": {
    "sampleDurationMs": 6994.5,
    "speechSentMs": 6994.5,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12009,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1389,
    "speechEndedAtMs": 8959,
    "endInputAtMs": 8960
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:38:20.431Z",
    "newSessionExpireTime": "2026-11-12T06:09:20.431Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [
    {
      "stage": "stream",
      "code": "drain_timeout",
      "fields": [],
      "schemaRejection": false,
      "message": "[omitted: provider free text]"
    }
  ],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1389,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4613,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4772,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 4,
        "atMs": 4837,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4837,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4862,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 7,
        "atMs": 4924,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 4992,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5306,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5439,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 12,
        "atMs": 5542,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5542,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 5688,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 5988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6239,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6343,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 6570,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 6571,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 24,
        "atMs": 6584,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 6738,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 6988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7431,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7467,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 7621,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 32,
        "atMs": 7790,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 7790,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 7804,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 7989,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8504,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8622,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 8637,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 41,
        "atMs": 8767,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 8767,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 8781,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 8988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 9238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 9490,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 9529,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 9739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 9988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 10238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 10489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 10739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 10997,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 11238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 11488,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 11738,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 11995,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 12239,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 12489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 12739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 12999,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 13239,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 13489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 13738,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 13988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 14239,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 14488,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 14745,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 14989,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 15239,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 15488,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 15739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 15997,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 16238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 16488,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 16738,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 16988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 17239,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 17489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 17738,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 17988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 18238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 83,
        "atMs": 18490,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 84,
        "atMs": 18738,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 85,
        "atMs": 18989,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 86,
        "atMs": 19238,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 87,
        "atMs": 19489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 88,
        "atMs": 19739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 89,
        "atMs": 19988,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 90,
        "atMs": 20240,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 91,
        "atMs": 20489,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 92,
        "atMs": 20739,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 20969
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — long-2 — 2026-11-12T06:11:40.063Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 5/40 consumed; 35 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | long-speech; production / production | true | true / true | true / 3371 | en / ar | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en-long.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 5,
  "experiment": "long-speech",
  "inputPattern": {
    "sampleDurationMs": 6994.5,
    "speechSentMs": 6994.5,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12002,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1413,
    "speechEndedAtMs": 9006,
    "endInputAtMs": 9006
  },
  "audioOutput": {
    "frameCount": 67,
    "durationMs": 16750,
    "nonSilentFrameCount": 19,
    "exactZeroFrameCount": 45,
    "firstNonSilentAudioMs": 3371,
    "lastNonSilentAudioAtMs": 9427,
    "lastNonZeroAtMs": 9677,
    "maxRms": 0.1798729381304311,
    "peak": 0.769073486328125
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:41:40.068Z",
    "newSessionExpireTime": "2026-11-12T06:12:40.068Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1413,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4611,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4759,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 4759,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4782,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4785,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 4824,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 4927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5308,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5456,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5456,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5468,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5478,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 15,
        "atMs": 5547,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 5927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6385,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6428,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6513,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 22,
        "atMs": 6564,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 6753,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 6754,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 6765,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 6927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7388,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7542,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 7660,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 32,
        "atMs": 7715,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 7715,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 7726,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 7927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8575,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8710,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 8710,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 8721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 8722,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 43,
        "atMs": 8907,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 8927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 9177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 9427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 9677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 9851,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 9927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 10177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 10427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 10678,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 10927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 11178,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 11429,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 11677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 11927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 12177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 12428,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 12677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 12927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 13177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 13427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 13678,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 13927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 14177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 14427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 14677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 14927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 15177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 15427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 15678,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 15928,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 16177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 16427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 16677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 16927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 17178,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 17428,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 17677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 17927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 18221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 83,
        "atMs": 18428,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 84,
        "atMs": 18677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 85,
        "atMs": 18928,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 86,
        "atMs": 19177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 87,
        "atMs": 19427,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 88,
        "atMs": 19678,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 89,
        "atMs": 19927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 90,
        "atMs": 20177,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 91,
        "atMs": 20428,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 92,
        "atMs": 20677,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 93,
        "atMs": 20927,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 21008
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — long-3 — 2026-11-12T06:13:00.412Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 6/40 consumed; 34 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | long-speech; production / production | true | true / true | true / 3501 | en / ar | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en-long.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 6,
  "experiment": "long-speech",
  "inputPattern": {
    "sampleDurationMs": 6994.5,
    "speechSentMs": 6994.5,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12009,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1419,
    "speechEndedAtMs": 9015,
    "endInputAtMs": 9015
  },
  "audioOutput": {
    "frameCount": 66,
    "durationMs": 16500,
    "nonSilentFrameCount": 19,
    "exactZeroFrameCount": 42,
    "firstNonSilentAudioMs": 3501,
    "lastNonSilentAudioAtMs": 9797,
    "lastNonZeroAtMs": 10297,
    "maxRms": 0.24174789578406053,
    "peak": 0.73870849609375
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:43:00.418Z",
    "newSessionExpireTime": "2026-11-12T06:14:00.418Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1419,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4688,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4895,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 4895,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4918,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4921,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 4975,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5329,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5341,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5477,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 12,
        "atMs": 5589,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5589,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5602,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 5797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5956,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6296,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6461,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6563,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6563,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 6576,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 6606,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 24,
        "atMs": 6797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 6984,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 7046,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7626,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7748,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 31,
        "atMs": 7791,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 7840,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 7840,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 7853,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 8047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8548,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8579,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8738,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 40,
        "atMs": 8767,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 8836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 8836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 8849,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 9047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 9297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 9547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 9750,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 9797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 10047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 10297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 10547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 10797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 11047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 11297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 11548,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 11797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 12047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 12297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 12548,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 12797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 13047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 13298,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 13547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 13797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 14047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 14297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 14547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 14797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 15047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 15296,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 15547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 15797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 16047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 16297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 16547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 16797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 17047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 17297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 17547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 17797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 18047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 18297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 83,
        "atMs": 18546,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 84,
        "atMs": 18797,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 85,
        "atMs": 19047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 86,
        "atMs": 19297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 87,
        "atMs": 19547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 88,
        "atMs": 19798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 89,
        "atMs": 20047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 90,
        "atMs": 20297,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 91,
        "atMs": 20547,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 92,
        "atMs": 20796,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 21024
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — capture-ar — 2026-11-12T06:20:14.349Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 7/40 consumed; 33 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | long-speech; production / production | true | true / true | true / 3446 | en / ar | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

Explicit sample saving was requested. Only a verified, bounded translated WAV and its short caption/provenance in the speech manifest may be saved; each capture outcome and artifact path is recorded below. No audio or caption content appears in this report.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en-long.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 7,
  "experiment": "long-speech",
  "inputPattern": {
    "sampleDurationMs": 6994.5,
    "speechSentMs": 6994.5,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12011,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1623,
    "speechEndedAtMs": 9195,
    "endInputAtMs": 9196
  },
  "audioOutput": {
    "frameCount": 67,
    "durationMs": 16750,
    "nonSilentFrameCount": 20,
    "exactZeroFrameCount": 44,
    "firstNonSilentAudioMs": 3446,
    "lastNonSilentAudioAtMs": 9915,
    "lastNonZeroAtMs": 10163,
    "maxRms": 0.1874768089221922,
    "peak": 0.79046630859375
  },
  "capture": {
    "status": "saved",
    "file": "ar-live.wav",
    "durationSeconds": 5.763166666666667,
    "manifest": "tests/fixtures/speech/manifest.json"
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:50:14.355Z",
    "newSessionExpireTime": "2026-11-12T06:21:14.355Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1623,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4831,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 5043,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 5044,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 5068,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 5070,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 5121,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5173,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5414,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5568,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5746,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5746,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5747,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 14,
        "atMs": 5760,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 5912,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5940,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6162,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6678,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6691,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6810,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 22,
        "atMs": 6982,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 6991,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 6992,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 7004,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 7162,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7663,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7741,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7986,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 7992,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 7992,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 8005,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 8006,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 35,
        "atMs": 8162,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8663,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8905,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8918,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 9041,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 41,
        "atMs": 9195,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 9218,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 9218,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 9230,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 9418,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 9663,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 9914,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 10163,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 10220,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 10412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 10662,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 10912,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 11176,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 11413,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 11662,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 11913,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 12164,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 12412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 12662,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 12914,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 13164,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 13413,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 13663,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 13913,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 14163,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 14412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 14662,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 14912,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 15164,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 15414,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 15668,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 15920,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 16169,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 16412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 16663,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 16912,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 17163,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 17412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 17666,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 17920,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 18162,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 18412,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 83,
        "atMs": 18670,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 84,
        "atMs": 18912,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 85,
        "atMs": 19162,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 86,
        "atMs": 19415,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 87,
        "atMs": 19674,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 88,
        "atMs": 19915,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 89,
        "atMs": 20163,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 90,
        "atMs": 20413,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 91,
        "atMs": 20663,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 92,
        "atMs": 20912,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 93,
        "atMs": 21162,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 21208
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — capture-zh — 2026-11-12T06:20:58.002Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 8/40 consumed; 32 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→zh | long-speech; production / production | true | true / true | true / 3428 | en / zh-Hans | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

Explicit sample saving was requested. Only a verified, bounded translated WAV and its short caption/provenance in the speech manifest may be saved; each capture outcome and artifact path is recorded below. No audio or caption content appears in this report.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en-long.wav"
  },
  "configuredTarget": "zh-Hans",
  "taskSession": 8,
  "experiment": "long-speech",
  "inputPattern": {
    "sampleDurationMs": 6994.5,
    "speechSentMs": 6994.5,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12012,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1564,
    "speechEndedAtMs": 9126,
    "endInputAtMs": 9126
  },
  "audioOutput": {
    "frameCount": 66,
    "durationMs": 16500,
    "nonSilentFrameCount": 21,
    "exactZeroFrameCount": 44,
    "firstNonSilentAudioMs": 3428,
    "lastNonSilentAudioAtMs": 9890,
    "lastNonZeroAtMs": 9890,
    "maxRms": 0.19252411770439234,
    "peak": 0.823455810546875
  },
  "capture": {
    "status": "saved",
    "file": "zh-live.wav",
    "durationSeconds": 5.437625,
    "manifest": "tests/fixtures/speech/manifest.json"
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:50:58.008Z",
    "newSessionExpireTime": "2026-11-12T06:21:58.008Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1564,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4777,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4965,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 4966,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4990,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4993,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 5047,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5501,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5667,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5667,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5682,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5683,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 15,
        "atMs": 5843,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6563,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6719,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 22,
        "atMs": 6764,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 6962,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 6962,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 6977,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 7140,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7613,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7769,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 31,
        "atMs": 7871,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 7964,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 7964,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 7979,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 8140,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8727,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8918,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 8918,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 8933,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 8934,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 43,
        "atMs": 8996,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 9139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 9389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 9639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 9889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 10070,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 10139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 10389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 10639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 10889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 11139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 11389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 11642,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 11889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 12139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 12389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 12639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 12889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 13139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 13389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 13639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 13889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 14139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 14390,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 14639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 14889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 15139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 15389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 15639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 15889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 16139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 16389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 16639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 16889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 17140,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 17389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 17639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 17889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 18139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 18389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 83,
        "atMs": 18695,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 84,
        "atMs": 18889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 85,
        "atMs": 19139,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 86,
        "atMs": 19389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 87,
        "atMs": 19639,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 88,
        "atMs": 19889,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 89,
        "atMs": 20140,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 90,
        "atMs": 20389,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 91,
        "atMs": 20640,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 92,
        "atMs": 20888,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 21139
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — arabic-source — 2026-11-12T06:22:00.057Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 9/40 consumed; 31 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini ar→en | baseline; production / production | true | true / true | true / 3289 | ar / en | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "ar",
    "spokenLanguage": "ar",
    "fallback": false,
    "file": "ar-live.wav"
  },
  "configuredTarget": "en",
  "taskSession": 9,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 5763.166666666667,
    "speechSentMs": 5763.166666666667,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12009,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1449,
    "speechEndedAtMs": 7754,
    "endInputAtMs": 7754
  },
  "audioOutput": {
    "frameCount": 62,
    "durationMs": 15500,
    "nonSilentFrameCount": 18,
    "exactZeroFrameCount": 43,
    "firstNonSilentAudioMs": 3289,
    "lastNonSilentAudioAtMs": 8587,
    "lastNonZeroAtMs": 8837,
    "maxRms": 0.1941503952810438,
    "peak": 0.724151611328125
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:52:00.063Z",
    "newSessionExpireTime": "2026-11-12T06:23:00.063Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1449,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4484,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4712,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 4713,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4736,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4739,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 4796,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 4844,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5250,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5408,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 13,
        "atMs": 5629,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5629,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 5644,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5707,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 5835,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6368,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6382,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6482,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 22,
        "atMs": 6642,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 6643,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 6656,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 6836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 6988,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7454,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7657,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 7657,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 7657,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 33,
        "atMs": 7671,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 7822,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 7836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8805,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 8836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 9086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 9336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 9586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 9836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 10086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 10336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 10587,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 10836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 11086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 11336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 11586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 11836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 12086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 12336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 12588,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 12836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 13086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 13336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 13586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 13837,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 14086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 14336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 14587,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 14838,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 15086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 15336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 15586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 15836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 16086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 16336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 16586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 16836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 17086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 17336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 17586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 17836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 18086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 18336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 18586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 18836,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 19086,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 19336,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 83,
        "atMs": 19586,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 19764
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — mandarin-source — 2026-11-12T06:22:55.517Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 10/40 consumed; 30 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini zh→en | baseline; production / production | true | true / true | true / 3289 | zh / en | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "zh",
    "spokenLanguage": "zh",
    "fallback": false,
    "file": "zh-live.wav"
  },
  "configuredTarget": "en",
  "taskSession": 10,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 5437.625,
    "speechSentMs": 5437.625,
    "silenceSentMs": 0,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12017,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1544,
    "speechEndedAtMs": 7506,
    "endInputAtMs": 7506
  },
  "audioOutput": {
    "frameCount": 61,
    "durationMs": 15250,
    "nonSilentFrameCount": 18,
    "exactZeroFrameCount": 43,
    "firstNonSilentAudioMs": 3289,
    "lastNonSilentAudioAtMs": 8721,
    "lastNonZeroAtMs": 8721,
    "maxRms": 0.23044248694158906,
    "peak": 0.80914306640625
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:52:55.523Z",
    "newSessionExpireTime": "2026-11-12T06:23:55.523Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1544,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4606,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4810,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 4810,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4810,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 6,
        "atMs": 4831,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 7,
        "atMs": 4885,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 4972,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5223,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5420,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5505,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5505,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5517,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5543,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 15,
        "atMs": 5708,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 5971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6432,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6475,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6541,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 6584,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 23,
        "atMs": 6762,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 6762,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 6775,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 6971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 7221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 7454,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 7471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 7556,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 7684,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 32,
        "atMs": 7753,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 7753,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 7765,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 7971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 8221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 8471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 8604,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 8721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 8973,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 9221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 9471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 9721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 9972,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 10222,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 10471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 10720,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 10971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 11221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 11471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 11721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 11971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 12221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 12471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 12721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 12971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 13221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 13473,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 13722,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 13971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 14221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 14471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 14721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 14971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 15221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 66,
        "atMs": 15471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 67,
        "atMs": 15722,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 68,
        "atMs": 15971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 69,
        "atMs": 16221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 70,
        "atMs": 16470,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 71,
        "atMs": 16722,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 72,
        "atMs": 16973,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 73,
        "atMs": 17221,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 74,
        "atMs": 17471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 75,
        "atMs": 17721,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 76,
        "atMs": 17971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 77,
        "atMs": 18220,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 78,
        "atMs": 18471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 79,
        "atMs": 18773,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 80,
        "atMs": 18971,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 81,
        "atMs": 19222,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 82,
        "atMs": 19471,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 19523
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — short-padding-1 — 2026-11-12T06:24:16.349Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 11/40 consumed; 29 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | trailing-silence; production / production | true | true / true | true / 3243 | en / ar | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 11,
  "experiment": "trailing-silence",
  "inputPattern": {
    "sampleDurationMs": 1999.5,
    "speechSentMs": 1999.5,
    "silenceSentMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12030,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1513,
    "speechEndedAtMs": 3692,
    "endInputAtMs": 5855
  },
  "audioOutput": {
    "frameCount": 54,
    "durationMs": 13500,
    "nonSilentFrameCount": 6,
    "exactZeroFrameCount": 47,
    "firstNonSilentAudioMs": 3243,
    "lastNonSilentAudioAtMs": 5649,
    "lastNonZeroAtMs": 5898,
    "maxRms": 0.18463586559894568,
    "peak": 0.644439697265625
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:54:16.355Z",
    "newSessionExpireTime": "2026-11-12T06:25:16.355Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1512,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4523,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4683,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 4,
        "atMs": 4729,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4729,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4754,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 7,
        "atMs": 4810,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 4898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5192,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5386,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5386,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5399,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5401,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 15,
        "atMs": 5649,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5651,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 5898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6501,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 6898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 7148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 7398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 7650,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 7899,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 8148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 8398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 8648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 8898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 9148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 9400,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 9653,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 9898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 10148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 10457,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 10648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 10898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 11148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 11398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 11648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 11898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 12148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 12399,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 12648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 12898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 13148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 13398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 13648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 13898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 14148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 14398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 14648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 14898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 15150,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 15399,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 15648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 15898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 16148,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 16398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 16648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 16898,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 17149,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 17398,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 17648,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 17885
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — short-padding-2 — 2026-11-12T06:25:46.026Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 12/40 consumed; 28 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | trailing-silence; production / production | true | true / true | true / 3365 | en / ar | output_observed_at_deadline |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 12,
  "experiment": "trailing-silence",
  "inputPattern": {
    "sampleDurationMs": 1999.5,
    "speechSentMs": 1999.5,
    "silenceSentMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 12013,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 2072,
    "speechEndedAtMs": 4254,
    "endInputAtMs": 6404
  },
  "audioOutput": {
    "frameCount": 54,
    "durationMs": 13500,
    "nonSilentFrameCount": 7,
    "exactZeroFrameCount": 46,
    "firstNonSilentAudioMs": 3365,
    "lastNonSilentAudioAtMs": 6552,
    "lastNonZeroAtMs": 6803,
    "maxRms": 0.2031077055518735,
    "peak": 0.760986328125
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T06:55:46.031Z",
    "newSessionExpireTime": "2026-11-12T06:26:46.031Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 2071,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 5153,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 5330,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 4,
        "atMs": 5406,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 5406,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 5435,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 7,
        "atMs": 5483,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5784,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5992,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 12,
        "atMs": 6038,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 6038,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 6052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 6213,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 6302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 7052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 7138,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 7302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 7553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 7803,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 8052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 8302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 8553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 8802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 9052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 9302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 9552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 9802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 10052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 10302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 10552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 10802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 11052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 11302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 11552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 11802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 12052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 12302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 12552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 12802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 44,
        "atMs": 13052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 45,
        "atMs": 13302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 46,
        "atMs": 13552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 47,
        "atMs": 13802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 48,
        "atMs": 14053,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 49,
        "atMs": 14302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 50,
        "atMs": 14552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 51,
        "atMs": 14802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 52,
        "atMs": 15052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 53,
        "atMs": 15302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 54,
        "atMs": 15552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 55,
        "atMs": 15802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 56,
        "atMs": 16052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 57,
        "atMs": 16302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 58,
        "atMs": 16552,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 59,
        "atMs": 16802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 60,
        "atMs": 17052,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 61,
        "atMs": 17302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 62,
        "atMs": 17553,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 63,
        "atMs": 17802,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 64,
        "atMs": 18053,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 65,
        "atMs": 18302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 18417
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — app-short-ar — 2026-11-12T06:38:36.205Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 13/40 consumed; 27 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Frame/zero/RMS counts measure wire PCM; delivered counts measure provider callbacks after filtering. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound. Input reports distinguish harness speech/silence from provider padding and record the actual wire end event; the drain begins after that event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | baseline; production / production | true | true / true | true / 3423 | en / ar | output_quiet |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

Explicit sample saving was requested. Only a verified, bounded translated WAV and its short caption/provenance in the speech manifest may be saved; each capture outcome and artifact path is recorded below. No audio or caption content appears in this report.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 13,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1999.5,
    "speechSentMs": 1999.5,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3999.5,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 6221,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1553,
    "speechEndedAtMs": 3733,
    "endInputCalledAtMs": 3733,
    "endInputAtMs": 5896
  },
  "audioOutput": {
    "frameCount": 31,
    "durationMs": 7750,
    "deliveredFrameCount": 7,
    "deliveredDurationMs": 1750,
    "nonSilentFrameCount": 6,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3423,
    "lastNonSilentAudioAtMs": 5866,
    "lastNonZeroAtMs": 6115,
    "maxRms": 0.2089503972679948,
    "peak": 0.713592529296875
  },
  "capture": {
    "status": "saved",
    "file": "ar-live.wav",
    "durationSeconds": 1.75,
    "manifest": "tests/fixtures/speech/manifest.json"
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:08:36.212Z",
    "newSessionExpireTime": "2026-11-12T06:39:36.212Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1552,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4731,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4898,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 4,
        "atMs": 4949,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4950,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4974,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 7,
        "atMs": 5026,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5115,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5328,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5365,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5529,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 12,
        "atMs": 5603,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5603,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5615,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 5801,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5865,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6115,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6365,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6616,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6787,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6865,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 7116,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 7366,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 7616,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 7865,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 8115,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 8365,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 8617,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 8866,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 9115,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 9365,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 9615,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 9865,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 10117,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 10365,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 10670,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 10865,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 11115,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 11366,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 11619,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 11866,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 12116,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 12134
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — app-short-zh — 2026-11-12T06:39:12.796Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 14/40 consumed; 26 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Frame/zero/RMS counts measure wire PCM; delivered counts measure provider callbacks after filtering. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound. Input reports distinguish harness speech/silence from provider padding and record the actual wire end event; the drain begins after that event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→zh | baseline; production / production | true | true / true | true / 3524 | en / zh-Hans | output_quiet |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

Explicit sample saving was requested. Only a verified, bounded translated WAV and its short caption/provenance in the speech manifest may be saved; each capture outcome and artifact path is recorded below. No audio or caption content appears in this report.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "zh-Hans",
  "taskSession": 14,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1999.5,
    "speechSentMs": 1999.5,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3999.5,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 6074,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1897,
    "speechEndedAtMs": 4067,
    "endInputCalledAtMs": 4067,
    "endInputAtMs": 6212
  },
  "audioOutput": {
    "frameCount": 29,
    "durationMs": 7250,
    "deliveredFrameCount": 6,
    "deliveredDurationMs": 1500,
    "nonSilentFrameCount": 6,
    "exactZeroFrameCount": 23,
    "firstNonSilentAudioMs": 3524,
    "lastNonSilentAudioAtMs": 6299,
    "lastNonZeroAtMs": 6299,
    "maxRms": 0.17732588881338068,
    "peak": 0.736480712890625
  },
  "capture": {
    "status": "saved",
    "file": "zh-live.wav",
    "durationSeconds": 1.5,
    "manifest": "tests/fixtures/speech/manifest.json"
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:09:12.803Z",
    "newSessionExpireTime": "2026-11-12T06:40:12.803Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1896,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 5187,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 5395,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 5396,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 5420,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 5422,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 5477,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5549,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5712,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5924,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 12,
        "atMs": 6034,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 6034,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 6049,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 6299,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 6335,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6549,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 7048,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 7298,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 7327,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 7550,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 7798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 8049,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 8298,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 8549,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 8799,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 9048,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 9298,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 9549,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 9798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 10048,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 10299,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 10548,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 10798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 11048,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 11298,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 11548,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 11798,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 12048,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 12316
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — app-arabic-source — 2026-11-12T06:39:58.081Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 15/40 consumed; 25 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Frame/zero/RMS counts measure wire PCM; delivered counts measure provider callbacks after filtering. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound. Input reports distinguish harness speech/silence from provider padding and record the actual wire end event; the drain begins after that event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini ar→en | baseline; production / production | true | true / true | true / 3448 | ar / en | output_quiet |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "ar",
    "spokenLanguage": "ar",
    "fallback": false,
    "file": "ar-live.wav"
  },
  "configuredTarget": "en",
  "taskSession": 15,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1750,
    "speechSentMs": 1750,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3750,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 6692,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1340,
    "speechEndedAtMs": 3304,
    "endInputCalledAtMs": 3304,
    "endInputAtMs": 5482
  },
  "audioOutput": {
    "frameCount": 32,
    "durationMs": 8000,
    "deliveredFrameCount": 8,
    "deliveredDurationMs": 2000,
    "nonSilentFrameCount": 7,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3448,
    "lastNonSilentAudioAtMs": 5921,
    "lastNonZeroAtMs": 6171,
    "maxRms": 0.18715261201861255,
    "peak": 0.71783447265625
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:09:58.088Z",
    "newSessionExpireTime": "2026-11-12T06:40:58.088Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1340,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4581,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 4761,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 4762,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 4787,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 4789,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 4847,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 4925,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5172,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5302,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5410,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 12,
        "atMs": 5410,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5424,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5507,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 15,
        "atMs": 5656,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5671,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 5921,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6171,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6426,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6618,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 6671,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 6921,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 7171,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 7421,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 7671,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 7921,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 8171,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 8421,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 8671,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 8921,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 9171,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 9422,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 9672,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 9923,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 10171,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 10424,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 10672,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 10921,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 11171,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 11421,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 11671,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 11923,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 12172,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 12189
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — app-mandarin-source — 2026-11-12T06:40:42.365Z

Mode: **live**. Sessions attempted: 1/1.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 16/40 consumed; 24 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Frame/zero/RMS counts measure wire PCM; delivered counts measure provider callbacks after filtering. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound. Input reports distinguish harness speech/silence from provider padding and record the actual wire end event; the drain begins after that event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini zh→en | baseline; production / production | true | true / true | true / 3520 | zh / en | output_quiet |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "zh",
    "spokenLanguage": "zh",
    "fallback": false,
    "file": "zh-live.wav"
  },
  "configuredTarget": "en",
  "taskSession": 16,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1500,
    "speechSentMs": 1500,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3500,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 7083,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1569,
    "speechEndedAtMs": 3202,
    "endInputCalledAtMs": 3202,
    "endInputAtMs": 5380
  },
  "audioOutput": {
    "frameCount": 32,
    "durationMs": 8000,
    "deliveredFrameCount": 8,
    "deliveredDurationMs": 2000,
    "nonSilentFrameCount": 7,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3520,
    "lastNonSilentAudioAtMs": 6225,
    "lastNonZeroAtMs": 6473,
    "maxRms": 0.18922921681712637,
    "peak": 0.608428955078125
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:10:42.373Z",
    "newSessionExpireTime": "2026-11-12T06:41:42.373Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": [],
  "diagnostics": {
    "messages": [
      {
        "sequence": 1,
        "atMs": 1569,
        "topLevelKeys": [
          "setupComplete"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 2,
        "atMs": 4895,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 3,
        "atMs": 5062,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 4,
        "atMs": 5062,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 5,
        "atMs": 5088,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 6,
        "atMs": 5090,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 50,
          "responseTokenCount": 50,
          "totalTokenCount": 100,
          "promptTokensDetails[0].tokenCount": 50,
          "responseTokensDetails[0].tokenCount": 50
        }
      },
      {
        "sequence": 7,
        "atMs": 5146,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 8,
        "atMs": 5224,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 9,
        "atMs": 5474,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 10,
        "atMs": 5476,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "inputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 11,
        "atMs": 5690,
        "topLevelKeys": [
          "serverContent",
          "usageMetadata"
        ],
        "serverContentKeys": [],
        "usageNumbers": {
          "promptTokenCount": 25,
          "responseTokenCount": 25,
          "totalTokenCount": 50,
          "promptTokensDetails[0].tokenCount": 25,
          "responseTokensDetails[0].tokenCount": 25
        }
      },
      {
        "sequence": 12,
        "atMs": 5711,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "outputTranscription"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 13,
        "atMs": 5712,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 14,
        "atMs": 5726,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 15,
        "atMs": 5921,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 16,
        "atMs": 5977,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 17,
        "atMs": 6225,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 18,
        "atMs": 6473,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 19,
        "atMs": 6723,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 20,
        "atMs": 6974,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 21,
        "atMs": 7126,
        "topLevelKeys": [
          "sessionResumptionUpdate"
        ],
        "serverContentKeys": [],
        "usageNumbers": {}
      },
      {
        "sequence": 22,
        "atMs": 7224,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 23,
        "atMs": 7473,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 24,
        "atMs": 7724,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 25,
        "atMs": 7975,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 26,
        "atMs": 8224,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 27,
        "atMs": 8473,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 28,
        "atMs": 8723,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 29,
        "atMs": 8973,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 30,
        "atMs": 9225,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 31,
        "atMs": 9477,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 32,
        "atMs": 9724,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 33,
        "atMs": 9978,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 34,
        "atMs": 10235,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 35,
        "atMs": 10477,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 36,
        "atMs": 10724,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 37,
        "atMs": 10975,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 38,
        "atMs": 11225,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 39,
        "atMs": 11477,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 40,
        "atMs": 11724,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 41,
        "atMs": 11974,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 42,
        "atMs": 12224,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      },
      {
        "sequence": 43,
        "atMs": 12477,
        "topLevelKeys": [
          "serverContent"
        ],
        "serverContentKeys": [
          "modelTurn"
        ],
        "usageNumbers": {}
      }
    ],
    "closes": [],
    "clientClosedAtMs": 12478
  }
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).


---

# Live check — standard — 2026-11-12T06:42:10.891Z

Mode: **live**. Sessions attempted: 4/12.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: none.
Budget reached: no.

Task budget: 20/40 consumed; 20 remain. No automatic live retry.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Audio metrics contain numbers only. Frame/zero/RMS counts measure wire PCM; delivered counts measure provider callbacks after filtering. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound. Input reports distinguish harness speech/silence from provider padding and record the actual wire end event; the drain begins after that event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | baseline; production / production | true | true / true | true / 3411 | en / ar | output_quiet |
| 2 | gemini ar→en | baseline; production / production | true | true / true | true / 3560 | ar / en | output_quiet |
| 3 | gemini en→zh probe | baseline; production / production | true | true / true | true / 3682 | en / zh-Hans | output_quiet |
| 4 | gemini zh→en probe | baseline; production / production | true | true / true | true / 3506 | zh / en | output_quiet |

## Configuration and sanitized errors

Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.

No audio or transcripts are saved.

### Attempt 1

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "ar",
  "taskSession": 17,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1999.5,
    "speechSentMs": 1999.5,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3999.5,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 6163,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1418,
    "speechEndedAtMs": 3602,
    "endInputCalledAtMs": 3602,
    "endInputAtMs": 5781
  },
  "audioOutput": {
    "frameCount": 31,
    "durationMs": 7750,
    "deliveredFrameCount": 7,
    "deliveredDurationMs": 1750,
    "nonSilentFrameCount": 5,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3539,
    "lastNonSilentAudioAtMs": 5952,
    "lastNonZeroAtMs": 5952,
    "maxRms": 0.12053761531491654,
    "peak": 0.688018798828125
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:12:10.897Z",
    "newSessionExpireTime": "2026-11-12T06:43:10.897Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "ar",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": []
}
```

### Attempt 2

```json
{
  "sample": {
    "requestedLanguage": "ar",
    "spokenLanguage": "ar",
    "fallback": false,
    "file": "ar-live.wav"
  },
  "configuredTarget": "en",
  "taskSession": 18,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1750,
    "speechSentMs": 1750,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3750,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 6794,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1510,
    "speechEndedAtMs": 3465,
    "endInputCalledAtMs": 3465,
    "endInputAtMs": 5645
  },
  "audioOutput": {
    "frameCount": 32,
    "durationMs": 8000,
    "deliveredFrameCount": 8,
    "deliveredDurationMs": 2000,
    "nonSilentFrameCount": 6,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3560,
    "lastNonSilentAudioAtMs": 6190,
    "lastNonZeroAtMs": 6439,
    "maxRms": 0.18557481052764752,
    "peak": 0.76385498046875
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:12:22.877Z",
    "newSessionExpireTime": "2026-11-12T06:43:22.877Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": []
}
```

### Attempt 3

```json
{
  "sample": {
    "requestedLanguage": "en",
    "spokenLanguage": "en",
    "fallback": false,
    "file": "en.wav"
  },
  "configuredTarget": "zh-Hans",
  "taskSession": 19,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1999.5,
    "speechSentMs": 1999.5,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3999.5,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 6693,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1493,
    "speechEndedAtMs": 3672,
    "endInputCalledAtMs": 3672,
    "endInputAtMs": 5836
  },
  "audioOutput": {
    "frameCount": 32,
    "durationMs": 8000,
    "deliveredFrameCount": 8,
    "deliveredDurationMs": 2000,
    "nonSilentFrameCount": 8,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3682,
    "lastNonSilentAudioAtMs": 6544,
    "lastNonZeroAtMs": 6544,
    "maxRms": 0.1977108862550474,
    "peak": 0.733673095703125
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:12:35.336Z",
    "newSessionExpireTime": "2026-11-12T06:43:35.336Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "zh-Hans",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": []
}
```

### Attempt 4

```json
{
  "sample": {
    "requestedLanguage": "zh",
    "spokenLanguage": "zh",
    "fallback": false,
    "file": "zh-live.wav"
  },
  "configuredTarget": "en",
  "taskSession": 20,
  "experiment": "baseline",
  "inputPattern": {
    "sampleDurationMs": 1500,
    "speechSentMs": 1500,
    "silenceSentMs": 0,
    "wireAudioSentMs": 3500,
    "providerPaddingMs": 2000,
    "endInput": "sent",
    "drainLimitMs": 12000,
    "drainElapsedMs": 7343,
    "chunkMs": 100,
    "paceMs": 100,
    "speechStartedAtMs": 1287,
    "speechEndedAtMs": 2920,
    "endInputCalledAtMs": 2920,
    "endInputAtMs": 5084
  },
  "audioOutput": {
    "frameCount": 33,
    "durationMs": 8250,
    "deliveredFrameCount": 9,
    "deliveredDurationMs": 2250,
    "nonSilentFrameCount": 8,
    "exactZeroFrameCount": 24,
    "firstNonSilentAudioMs": 3506,
    "lastNonSilentAudioAtMs": 6195,
    "lastNonZeroAtMs": 6437,
    "maxRms": 0.2028646190706123,
    "peak": 0.686431884765625
  },
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T07:12:47.904Z",
    "newSessionExpireTime": "2026-11-12T06:43:47.904Z",
    "bidiGenerateContentSetup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "setupMessage": {
    "setup": {
      "model": "models/gemini-3.5-live-translate-preview",
      "generationConfig": {
        "responseModalities": [
          "AUDIO"
        ],
        "translationConfig": {
          "targetLanguageCode": "en",
          "echoTargetLanguage": false
        }
      },
      "inputAudioTranscription": {},
      "outputAudioTranscription": {},
      "sessionResumption": {}
    }
  },
  "errors": []
}
```

## Still needs live evidence

- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).
