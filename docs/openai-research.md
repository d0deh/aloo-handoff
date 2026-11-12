# OpenAI Realtime Translation verification

Checked official documentation on 2026-11-12. No live API call was made.

## Capability mismatch

The exact requested model, `gpt-realtime-translate`, exists. Its documented output languages are **Spanish, Portuguese, French, Japanese, Russian, Chinese, German, Korean, Hindi, Indonesian, Vietnamese, Italian, English**. Arabic is an input language, but is not an output language. Urdu, Turkish, and Bengali are also absent from the output list. For Tarjimak's requested two-way selection, the supported intersection is English, Chinese, Hindi, Indonesian, French, and Spanish. Both selected languages must be valid output languages because each becomes a target in one direction.

Source: https://developers.openai.com/cookbook/examples/voice_solutions/realtime_translation_guide#supported-languages

The cookbook also says that same-as-target speech may produce no translation and that custom prompts, glossaries, and pronunciation guidance are unavailable. Thus Saudi-dialect handling cannot be improved through a translation-session system prompt. Source-language detection is internal; the documented event schema does not provide a language-confidence field suitable for choosing between two microphones/users on one phone.

## Browser transport

Use WebRTC for browser audio. Create one session for each output direction. The browser sends a media track, receives a remote audio track, and receives captions through an `oai-events` data channel. POST the SDP offer to `https://api.openai.com/v1/realtime/translations/calls`, with the short-lived secret as a Bearer token and `Content-Type: application/sdp`; apply the returned SDP answer. Do not use the ordinary voice-agent endpoint for this model.

Source: https://developers.openai.com/api/docs/guides/realtime-translation

## Credential request

Server POST URL: `https://api.openai.com/v1/realtime/translations/client_secrets`

Headers: `Authorization: Bearer <OPENAI_API_KEY>`, `Content-Type: application/json`. The guide additionally demonstrates `OpenAI-Safety-Identifier`.

```json
{
  "expires_after": { "anchor": "created_at", "seconds": 600 },
  "session": {
    "model": "gpt-realtime-translate",
    "audio": {
      "input": {
        "transcription": { "model": "gpt-realtime-whisper" },
        "noise_reduction": { "type": "near_field" }
      },
      "output": { "language": "en" }
    }
  }
}
```

Response fields are top-level `value`, `expires_at`, and `session`. `value` is the ephemeral credential. Expiry permits 10–7200 seconds and defaults to 600. This expiry limits new connections; established sessions can continue. Credentials can create multiple sessions before expiry.

Source: https://developers.openai.com/api/reference/resources/realtime/subresources/translations/subresources/client_secrets/methods/create

## Streaming protocol

The client event reference contains `session.update`, `session.input_audio_buffer.append`, and `session.close`. It does not expose a turn commit, `response.create`, configurable turn detection, or per-utterance flush. Changes support target output language, input transcription, and input noise reduction. WebSocket PCM must be 24 kHz, mono, signed 16-bit little-endian; 200 ms frames are recommended. Silence must continue between phrases; gaps without samples do not advance model audio time. At shutdown send `session.close` and wait for `session.closed` to avoid losing pending output.

Source: https://developers.openai.com/api/reference/resources/realtime/translation-client-events

Server text events are `session.input_transcript.delta` and `session.output_transcript.delta`. Source captions require input transcription configuration. Concatenate deltas exactly, without inserting spaces. Optional `elapsed_ms` supports alignment but is not an identifier or an utterance boundary. WebSocket audio arrives as base64 in `session.output_audio.delta`, with optional `sample_rate`, `channels`, and `format`. Chunk sizes vary. Other lifecycle events: `session.created`, `session.updated`, `session.closed`, and `error`.

Source: https://developers.openai.com/api/reference/resources/realtime/translation-server-events

## Implementation implications (engineering judgment)

- Hold-to-talk should gate the source to silence rather than stop model time. It must not invent turn-commit events.
- Because translation can arrive while a user still speaks, collect translated audio locally and play after release if strict half-duplex playback is required. During playback the source must be physically disabled/gated. Replay must use that same gate.
- WebRTC playback boundaries and utterance alignment require client bookkeeping; the translation event schema has no per-turn completion signal. Acoustic loop prevention, caption association, and latency must therefore be tested with actual audio.
- Keep provider protocol orchestration plain TypeScript by injecting a platform transport. Put RTCPeerConnection, MediaStream, AudioContext, and playback/capture code in a browser adapter, outside the portable provider module.
- Do not claim Arabic two-way acceptance for this exact model. Select a supported pair for OpenAI or ask for explicit permission to change the model while preserving the requested model as a benchmark option.

## Review follow-up (12 November 2026)
Re-read the live guide and client/server event references before the PCM path change. WebSocket endpoint is `wss://api.openai.com/v1/realtime/translations?model=gpt-realtime-translate`; injected native transport supplies the ephemeral Bearer header. PCM frames are 24 kHz mono signed 16-bit and paced at 200 ms, with silence between speech. `session.close` waits for acknowledgement with a one-second teardown deadline; Stop intentionally discards remaining output. Recoverable error events do not imply closure. Browser use remains WebRTC. No live request was made.
