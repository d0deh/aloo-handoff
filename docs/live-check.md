# Live check

Mode: **fixture**. Sessions attempted: 6/12.

No live provider call was made by this fixture invocation. These are protocol fixture results, not model quality, latency, setup acceptance, or Mandarin detection evidence. The earlier unintended test invocation is documented separately in [the incident record](live-check-incident.md).

Both live providers were skipped. Fixture credentials are synthetic; no environment file or real key was used by the explicit --fixture command.
Budget reached: no.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | openai en→zh | production / production | true | true / true | true / 204 | — / — | output_quiet |
| 2 | openai zh→en | production / production | true | true / true | true / 201 | — / — | output_quiet |
| 3 | gemini en→ar | production / production | true | true / true | true / 0 | en / ar | turn_complete |
| 4 | gemini ar→en | production / production | true | true / true | true / 1 | ar / en | turn_complete |
| 5 | gemini en→zh probe | production / production | true | true / true | true / 1 | en / zh-Hans | turn_complete |
| 6 | gemini zh→en probe | production / production | true | true / true | true / 1 | zh-CN / en | turn_complete |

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
  "configuredTarget": "zh",
  "credentialRequest": {
    "expires_after": {
      "anchor": "created_at",
      "seconds": 60
    },
    "session": {
      "model": "gpt-realtime-translate",
      "audio": {
        "input": {
          "transcription": {
            "model": "gpt-realtime-whisper"
          },
          "noise_reduction": {
            "type": "near_field"
          }
        },
        "output": {
          "language": "zh"
        }
      }
    }
  },
  "setupMessage": null,
  "errors": []
}
```

### Attempt 2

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
    "expires_after": {
      "anchor": "created_at",
      "seconds": 60
    },
    "session": {
      "model": "gpt-realtime-translate",
      "audio": {
        "input": {
          "transcription": {
            "model": "gpt-realtime-whisper"
          },
          "noise_reduction": {
            "type": "near_field"
          }
        },
        "output": {
          "language": "en"
        }
      }
    }
  },
  "setupMessage": null,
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
  "configuredTarget": "ar",
  "credentialRequest": {
    "uses": 1,
    "expireTime": "2026-11-12T04:53:09.803Z",
    "newSessionExpireTime": "2026-11-12T04:24:09.803Z",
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

### Attempt 4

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
    "expireTime": "2026-11-12T04:53:09.928Z",
    "newSessionExpireTime": "2026-11-12T04:24:09.928Z",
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

### Attempt 5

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
    "expireTime": "2026-11-12T04:53:10.052Z",
    "newSessionExpireTime": "2026-11-12T04:24:10.052Z",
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

### Attempt 6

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
    "expireTime": "2026-11-12T04:53:10.177Z",
    "newSessionExpireTime": "2026-11-12T04:24:10.177Z",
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

- Gemini production setup versus the guide alternatives remains unverified. No production protocol was changed on fixture evidence.
- Actual returned Mandarin codes, native Arabic/Mandarin source recognition, model access, and real translation latency remain pending.

The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).
