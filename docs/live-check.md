# LIVE_FIX progress — 12 November 2026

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
