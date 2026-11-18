# Client-side causes of robotic/tinny/muffled streamed AI speech in Web Audio (24 kHz PCM16), and best practices

Scope note: research done 2026-11-17 with a budget of about 15 tool calls. Primary sources were reference implementation source (Gemini live-api-web-console, OpenAI realtime-console wavtools), WebKit Bugzilla, Chromium groups and blink-dev, and MDN/W3C. I could not fetch the pipecat client-js, LiveKit, Daily, ElevenLabs or sokuji playback source in this pass (ElevenLabs raw path returned 404), so those are listed under Gaps.

## 1. Resampling 24 kHz to 48 / 44.1 kHz: who should do it, and what reference apps do

### Takeaway
The reference apps do no JavaScript resampling. They hand the browser 24 kHz data, either as an `AudioBuffer` created at 24000 Hz or by running the whole `AudioContext` at 24 kHz, and let the engine's resampler convert to the device rate once. Hand-written linear interpolation plus a hand-tuned anti-imaging low-pass is a likely source of "tinny/metallic" (imaging) or "muffled" (cutoff set too low) sound. The safest default is to create buffers at 24000 Hz and let the browser convert.

### Cited Findings
- Gemini live-api-web-console `audio-streamer.ts` does no resampling and applies no filters. It sets a 24000 Hz field and creates buffers with `this.context.createBuffer(1, audioData.length, this.sampleRate)`, so each buffer is mono at 24 kHz. Conversion is `int16 / 32768` read little-endian via `dataView.getInt16(i*2, true)`. — [live-api-web-console audio-streamer.ts](https://raw.githubusercontent.com/google-gemini/live-api-web-console/main/src/lib/audio-streamer.ts)
- OpenAI realtime-console wavtools `stream_processor.js` (AudioWorklet) also does no interpolation or resampling. It copies Int16 to Float32 (`int16Array[i] / 0x8000`) into 128-sample blocks. Correct pitch depends on the hosting `AudioContext` running at 24000 Hz, which the app sets elsewhere. — [openai-realtime-console stream_processor.js](https://raw.githubusercontent.com/openai/openai-realtime-console/websockets/src/lib/wavtools/lib/worklets/stream_processor.js)
- Chromium engineer Hongchan Choi on media-dev: "the audio will always be resampled to match the sample rate of your AudioContext". He advises keeping the context rate at least as high as the source rate to avoid quality loss. A reply in the same thread (per the search summary) says that for a real-time AudioContext, resampling to the hardware rate is applied once at the end of the output chain. — [Chromium media-dev thread](https://groups.google.com/a/chromium.org/g/media-dev/c/pBSbas5OQvI)
- Chromium's `SincResampler` is described as a high-quality single-channel converter whose kernel size is tunable. — [Chromium sinc_resampler.h](https://chromium.googlesource.com/chromium/src/+/116.0.5845.96/media/base/sinc_resampler.h)
- WebKit bug 219201, "Poor resampling quality when using AudioContext sampleRate parameter": a non-default context rate gave "poor [quality] with clear audible glitches". The bug was in `MultiChannelResampler`/`SincResampler`, which called the input callback more than once per channel. It was fixed in r270157 (confirmed in Safari Technology Preview 117, late 2020). — [WebKit 219201](https://bugs.webkit.org/show_bug.cgi?id=219201)
- Mozilla bug 913854 (old) observed that Chromium did not give seamless results when a buffer's rate was not an integer fraction of the context rate (search-result summary; I did not fetch it). — [Mozilla 913854](https://bugzilla.mozilla.org/show_bug.cgi?id=913854)
- A Google AI forum thread reports Gemini 24 kHz audio playing an octave high and sped up on 48 kHz hardware. That symptom is a rate mismatch, with samples written to a 48 kHz context unconverted. — [Google AI forum](https://discuss.ai.google.dev/t/gemini-live-native-audio-24-khz-plays-one-octave-higher-sped-up-on-48-khz-browser-hardware-despite-rate-locking-unified-paths-and-audioworklet-resampling/119756)
- To resample in a worklet properly, one write-up compiled libsamplerate-js into the AudioWorklet instead of hand-rolling interpolation. — [0110.be resampling in AudioWorklet](https://0110.be/posts/Resampling_audio_via_a_Web_Audio_API_Audio_Worklet)

### Inferences
- 24 to 48 kHz is an exact 2x upsample. Linear interpolation is a weak low-pass, so it leaves spectral images of 0–12 kHz content mirrored into 12–24 kHz. Those images are the classic "metallic/tinny/fizzy" artifact. 24 to 44.1 kHz is a non-integer ratio, so its images do not fold neatly, which adds roughness.
- An anti-imaging low-pass after linear interpolation has a dilemma. If the cutoff is too high (about 11–12 kHz with a gentle BiquadFilter slope), images leak through. If it is too low (about 8 kHz), it removes sibilance and "air", so speech sounds muffled or underwater. The 24 kHz source holds real content up to about 12 kHz, so an 8 kHz cutoff throws away a third of the band.
- Recommended audit action: delete the custom resampler and low-pass. Create `AudioBuffer`s at 24000 Hz, or post 24 kHz frames to a worklet in a 24 kHz context, and let the engine's sinc resampler do the conversion once. If you must resample in JS, use a windowed-sinc/polyphase resampler (libsamplerate/soxr class), not linear.
- Running `new AudioContext({sampleRate: 24000})` is what the OpenAI console does. It works, but it forces one resampling of all output, including any other sounds in the app. The engine's resampler handles that; no JS filter is needed.

### Gaps
- I could not confirm from source which interpolation Chromium and WebKit use inside `AudioBufferSourceNode` when buffer rate differs from context rate (sinc vs linear). Chromium's media-dev statement says output resampling happens once at the end of the chain for the context; per-buffer behaviour was not verified.
- pipecat client-js, LiveKit, Daily, ElevenLabs and sokuji playback code was not retrieved.

## 2. Chunk scheduling, gaps, jitter buffers and underruns

### Takeaway
Reference players use a small initial pre-roll (Gemini uses 100 ms), schedule back-to-back with `startTime = max(scheduledTime, currentTime)`, and look ahead about 200 ms. The OpenAI worklet uses a FIFO of 128-sample blocks that zero-fills on underrun. "Robotic" stutter usually comes from underruns: a hole of silence or a reset to `currentTime` between packets. Mid-stream crossfades on contiguous PCM are unnecessary and harmful; the right tools are pre-roll and a jitter buffer.

### Cited Findings
- Gemini streamer: `initialBufferTime = 0.1` (100 ms pre-roll), `SCHEDULE_AHEAD_TIME = 0.2`, chunks split into 7680 samples (320 ms at 24 kHz). It uses `startTime = Math.max(this.scheduledTime, this.context.currentTime)` and `this.scheduledTime = startTime + audioBuffer.duration`, re-checking via `setTimeout(..., nextCheckTime - 50)`. Stop applies `linearRampToValueAtTime(0, currentTime + 0.1)` on a GainNode, then recreates the node after 200 ms. — [live-api-web-console audio-streamer.ts](https://raw.githubusercontent.com/google-gemini/live-api-web-console/main/src/lib/audio-streamer.ts)
- OpenAI wavtools worklet: 128-sample blocks queued in `outputBuffers`. Missing samples are filled with `|| 0`. On an empty queue after playback started it posts `{event:'stop'}` and returns false. Before start it waits. — [stream_processor.js](https://raw.githubusercontent.com/openai/openai-realtime-console/websockets/src/lib/wavtools/lib/worklets/stream_processor.js)

### Inferences
- If a scheduler resets to `currentTime` whenever it falls behind, each late packet creates a gap followed by an abrupt restart. At sub-100 ms packet rates this sounds like choppy, robotic speech. A pre-roll of 80–150 ms, plus a re-buffer threshold after an underrun (wait for N ms queued before resuming), avoids repeated micro-gaps.
- Contiguous PCM from one utterance is already phase-continuous. Crossfading or fading every chunk boundary attenuates audio at each join and causes periodic amplitude modulation, which sounds "robotic/warbly". Fades belong only at true discontinuities: start, stop/barge-in, and after an underrun gap (about 3–10 ms ramps).
- A worklet ring buffer at the context rate (fed with resampled or 24 kHz frames) avoids main-thread `setTimeout` jitter. That jitter is the main risk of `AudioBufferSourceNode` scheduling on busy phone main threads.
- Splitting PCM16 bytes at odd offsets (a chunk with an odd byte length) corrupts every following sample into loud noise. Keep a carry-over byte between WebSocket messages.

### Gaps
- I found no published jitter-buffer sizing numbers from OpenAI, LiveKit or pipecat in this pass.

## 3. Dynamics: compressors, limiters and levellers

### Takeaway
Neither reference player uses a compressor or leveller; both play the model's audio at unity gain. `DynamicsCompressorNode` defaults (threshold -24 dB, ratio 12:1, knee 30, attack 3 ms, release 250 ms) behave as an aggressive limiter. On speech they pump and flatten prosody, which can make TTS sound robotic.

### Cited Findings
- Spec defaults: knee 30, ratio 12, attack 0.003, release 0.25, threshold -24. — [web-audio-api crate docs (mirrors spec)](https://docs.rs/web-audio-api/1.6.0/web_audio_api/node/struct.DynamicsCompressorNode.html); [MDN DynamicsCompressorNode](https://developer.mozilla.org/docs/Web/API/DynamicsCompressorNode)
- The node's stated purpose is to lower the loudest parts of the signal to prevent clipping when several sounds are combined. — [MDN createDynamicsCompressor](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/createDynamicsCompressor)
- The Gemini streamer has only a GainNode, with no compression. — [audio-streamer.ts](https://raw.githubusercontent.com/google-gemini/live-api-web-console/main/src/lib/audio-streamer.ts)

### Inferences (not source-verified engineering guidance)
- With threshold -24 dB and 12:1, most voiced speech is compressed by many dB. Fast gain changes at syllable rate flatten the natural loudness contour and pump the noise floor between words. That reads as "robotic".
- A per-chunk RMS leveller, which computes gain per 20–100 ms packet and applies it as a step, is worse. It modulates gain at packet rate, causing zipper noise and pumping. If levelling is needed, use a slow gain rider (time constants of hundreds of ms to seconds, gated on silence) plus a transparent peak limiter set just under 0 dBFS (about -1 dBFS, low ratio or brickwall, release 50–150 ms). Change gain only via `setTargetAtTime`/ramps.
- Provider TTS (OpenAI, Gemini) is already loudness-normalised, so a leveller is usually unnecessary. The first A/B test should bypass it.

### Gaps
- I found no authoritative source giving recommended compressor settings for TTS playback on the web.

## 4. Low-pass cutoff choice

### Takeaway
Reference players apply no low-pass at all. If the engine resamples (sinc), no extra anti-imaging filter is needed, and a cutoff around 8 kHz audibly dulls a 24 kHz voice.

### Cited Findings
- No filter in Gemini's streamer or OpenAI's worklet. — [audio-streamer.ts](https://raw.githubusercontent.com/google-gemini/live-api-web-console/main/src/lib/audio-streamer.ts); [stream_processor.js](https://raw.githubusercontent.com/openai/openai-realtime-console/websockets/src/lib/wavtools/lib/worklets/stream_processor.js)
- Chromium and WebKit use a SincResampler for context-rate conversion, which band-limits internally. — [Chromium sinc_resampler.h](https://chromium.googlesource.com/chromium/src/+/116.0.5845.96/media/base/sinc_resampler.h); [WebKit 219201](https://bugs.webkit.org/show_bug.cgi?id=219201)

### Inferences
- Nyquist for 24 kHz is 12 kHz. Fricatives (s, sh, f) carry energy around 4–10 kHz, so an 8 kHz Biquad low-pass (12 dB/oct, already about -3 dB at 8 kHz and attenuating from about 5 kHz) noticeably muffles. If a filter must stay (for example after linear interpolation), something like 10.5–11 kHz with a steeper cascade (2–4 Biquads) is a compromise. Removing linear interpolation removes the need.

### Gaps
- No primary source found that measures the audible effect of specific cutoffs on TTS.

## 5. Phone specifics: iOS audio session, echo cancellation, Android, Bluetooth

### Takeaway
On iOS, opening the mic switches Safari's audio session to play-and-record. Output can drop in level, move to the earpiece, or (on iOS 26.2 to 27, per an open bug) crackle while echo cancellation is active. There is no clean, documented fix. Partial workarounds are: toggle `navigator.audioSession.type`, route Web Audio through a `MediaStreamAudioDestinationNode`, suspend/resume the context after capture starts, and release the mic as soon as capture ends. Chrome 141+ adds `echoCancellation: "all" | "remote-only"`, which matters for whether Web Audio output is cancelled.

### Cited Findings
- WebKit 326286 (filed 2026-10-04, status NEW, P2/Major, rdar 189580741), "REGRESSION (iOS 26.2 - 27): Audio output crackles while getUserMedia mic capture with echo cancellation is active":
  - Covers Web Audio, `<audio>` and remote WebRTC. Crackle scales with output amplitude.
  - With `echoCancellation:false` the output moves to the earpiece at much lower volume.
  - `applyConstraints({echoCancellation:false})` on a live track changed neither route nor crackle.
  - AudioWorklets, shared or separate contexts, `latencyHint:'playback'`, and creating the context after the mic all still crackled.
  - A reporter wrote that "there is currently no configuration that is both clean and at a normal level". Reported clean on iOS 18.7 and on macOS/Android.
  - — [WebKit 326286](https://bugs.webkit.org/show_bug.cgi?id=326286)
- WebKit 311451 reports degraded output quality with the mic enabled (iOS 26.4) and is linked as possibly related. — [WebKit 311451](https://bugs.webkit.org/show_bug.cgi?id=311451)
- WebKit 218012 ("Audio Volume reduces considerably on accepting the mic permissions", iOS 14 to 18.6):
  - Youenn Fablet: "When starting capturing, we are changing of audio category which might explain the issue." He later said a fix only affected MediaStreamTrack rendering, "not WebAudio", and recommended routing Web Audio through `MediaStreamAudioDestinationNode` (follow-up in bug 236219).
  - James Howard suggested `AVAudioSessionCategoryOptionDefaultToSpeaker` would fit web apps better.
  - Reported workarounds with mixed results: suspend/resume the AudioContext during capture; set `navigator.audioSession.type='play-and-record'` before capture and `'playback'` after; disable AGC/AEC/NS (worked on iPad iOS 17, not on iOS 18.6).
  - — [WebKit 218012](https://bugs.webkit.org/show_bug.cgi?id=218012)
- Audio Session API: types are `auto`, `playback`, `transient`, `transient-solo`, `ambient` and `play-and-record`. `play-and-record` is for apps that both play and record, such as video conferencing. `playback` is exclusive and pauses other playback. Effectively Safari-only. — [MDN AudioSession.type](https://developer.mozilla.org/docs/Web/API/AudioSession/type); [W3C Audio Session](https://www.w3.org/TR/audio-session/)
- Related Safari issues: on iOS 17, `transient`/`transient-solo` can silence a playing HTMLAudioElement; `play-and-record` on 17.4 still pauses other apps' audio. — [WebKit 264473](https://bugs.webkit.org/show_bug.cgi?id=264473); [WebKit 271305](https://bugs.webkit.org/show_bug.cgi?id=271305) (from search summaries; not individually fetched)
- WebKit 192932, "Can not disable audio processing (lowpass)": an older report that Safari's capture processing applies a low-pass (title only, not fetched). — [WebKit 192932](https://bugs.webkit.org/show_bug.cgi?id=192932)
- Chrome `echoCancellationMode` (Intent to Ship, Aug 2025, M141 on desktop, Android, WebView): extends `echoCancellation` with `"all"` (remove all system playout from the mic) and `"remote-only"` (only PeerConnection audio). — [blink-dev Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/x5nfoaUAUWY)
- A WebRTC samples issue says Chrome historically did not echo-cancel non-WebRTC audio (desktop and Android). — [webrtc/samples #1243](https://www.github.com/webrtc/samples/issues/1243)
- If `echoCancellation` is off, Chrome does not touch hardware noise suppression. — [Chrome blog: disabling hardware noise suppression](https://developer.chrome.com/blog/disabling-hardware-noise-suppression/)
- After mic permission, Chrome on Android shows a call-volume slider, but the page volume stays on the media slider (Firefox bug discussion). — [Mozilla 1626081](https://bugzilla.mozilla.org/show_bug.cgi?id=1626081)

### Inferences
- When the device is in play-and-record / voice-processing mode, the OS echo canceller and voice DSP shape the output path. Users hear that as quieter, narrower and more "phone-like" playback. This is outside the app's DSP chain, so client EQ or leveller changes cannot fully fix it. Closing the mic (stopping all tracks) when it is not needed, for example in Tap mode between turns, is the most reliable mitigation. Then verify the route returns to the speaker, possibly by setting `audioSession.type='playback'`.
- On Bluetooth headsets, an open mic forces the HFP/SCO profile (8 or 16 kHz narrowband/wideband) instead of A2DP. Playback then sounds muffled and telephone-like no matter what the client does. This is general platform behaviour; I found no web-specific primary source in this pass.
- Before blaming client DSP for "robotic" output on iPhone, test whether the same artefact exists with the mic closed (see WebKit 326286).

### Gaps
- No Chromium bug confirmed that Android Chrome sets `MODE_IN_COMMUNICATION` when AEC is enabled, or how that affects Web Audio output level.
- No web-specific primary source for Bluetooth HFP degradation was retrieved.

## 6. Opus/WebRTC remote-stream playback settings (OpenAI WebRTC)

### Takeaway
Not researched to primary sources in this pass. No cited findings.

### Cited Findings
- None retrieved.

### Inferences
- With WebRTC transport, playback quality depends on the negotiated Opus parameters (`maxaveragebitrate`, `stereo`, `useinbandfec`, `usedtx`) and on the browser's NetEQ jitter buffer, not on app-side resampling. Remote audio played via an `<audio>`/`srcObject` element also goes through the same iOS session issues above (WebKit 326286 explicitly includes remote WebRTC audio).

### Gaps
- No source fetched on OpenAI Realtime WebRTC SDP defaults or recommended SDP munging for Opus bitrate/DTX. This needs a follow-up search.
