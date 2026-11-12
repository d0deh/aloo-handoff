# Accidental live-check incident — 12 November 2026

This is incident evidence, **not authorized live acceptance**. Two targeted Vitest invocations imported the CLI because its `.mjs` filename collided with an extensionless test import. That entered environment loading and live mode without the requested fixture flag. The preserved report below, written at 07:17 local time, records four completed Gemini setup attempts; additional attempts in the interrupted invocation cannot be excluded. OpenAI was skipped. No credentials, audio or transcripts were logged or included in this report. Only generated, non-sensitive speech fixtures were supplied.

The launched processes were stopped. The implementation now has a distinct runner filename and a direct-entry guard; fixture validation bypasses environment/key reads and external networking. Unit tests also reject external fetch/socket connections. Provider usage/billing should be checked for this time window. The observations below came from the unfinished harness and must not be used as correctness, latency or language acceptance.

---

# Live check

Mode: **live**. Sessions attempted: 4/12.

Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.

Skipped for missing key: openai. Budget reached: no.

The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.

Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.

## Attempts

| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |
|---|---|---|---|---|---|---|---|
| 1 | gemini en→ar | production / production | true | false / false | false / — | — / — | drain_timeout |
| 2 | gemini ar→en | production / production | true | true / false | true / 2959 | en / en | inconclusive_same_language_fallback |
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
    "expireTime": "2026-11-12T04:46:04.567Z",
    "newSessionExpireTime": "2026-11-12T04:17:04.567Z",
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
    "expireTime": "2026-11-12T04:46:20.512Z",
    "newSessionExpireTime": "2026-11-12T04:17:20.512Z",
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
    "expireTime": "2026-11-12T04:46:36.445Z",
    "newSessionExpireTime": "2026-11-12T04:17:36.445Z",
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
    "expireTime": "2026-11-12T04:46:52.393Z",
    "newSessionExpireTime": "2026-11-12T04:17:52.393Z",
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
