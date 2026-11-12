# Live check — authorized Gemini run, 12 November 2026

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
