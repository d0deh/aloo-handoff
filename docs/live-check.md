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
