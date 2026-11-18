# Aloo playback chain audit: what could make translated speech sound robotic, metallic, dull, choppy or compressed

Scope: local code reading only (branch `redesign`, HEAD e23fbed). No files edited, no provider calls, no .env read. Line numbers refer to files as read on 2026-11-17. Repo paths are relative to `C:\Users\Admin\Desktop\tarjimak`. Web sources were used only to confirm two platform facts.

## Q1. What does each stage of the Gemini / Saudi / OpenAI-translate playback chain do?

### Takeaway
Every non-GPT-Live reply goes: PCM16 decode (÷32768) → a slow "infinite-ratio" leveller to −18 dBFS RMS (max +6 dB) → a 129-tap Blackman-sinc 24 kHz→device-rate resampler (10.8 kHz cutoff) → a memoryless tanh soft clipper from −6 dBFS to a −3 dBFS ceiling → one mono AudioBufferSourceNode per packet, sample-aligned, with a 180–600 ms adaptive lead → GainNode (mute) → AnalyserNode → destination. No EQ, no other filters, no crossfades.

### Cited Findings
**Decode**
- PCM16 little-endian → Float32 by `getInt16(i*2, true) / 32768` (symmetric, no dither, no clipping possible) — [src/providers/pcm.ts:53-59](src/providers/pcm.ts)
- Gemini Live: rate parsed from the part's mimeType, default 24000; non-`audio/pcm` parts skipped — [src/providers/gemini.ts:236-241](src/providers/gemini.ts)
- Saudi TTS: the client requires `Content-Type: audio/pcm;rate=24000` and decodes with the 24 kHz default; an odd byte at a chunk boundary is carried to the next chunk (no sample tearing) — [src/browser/arabic-speech.ts:37-66](src/browser/arabic-speech.ts). The server accepts only `mime_type === 'audio/l16'` and passes the bytes through unchanged — [src/server/arabic-speech.ts:42-49](src/server/arabic-speech.ts). Note that RFC-style L16 is nominally big-endian, but the client decodes little-endian. Speech is audible, so in practice the bytes are LE. Byte-swapped PCM would be loud noise, not subtle degradation, so this is not a suspect.

**Silence handling (Gemini Live)**
- An all-zero packet before the first voice is dropped. After voice starts, zero runs accumulate as `pendingSilenceSeconds` (capped at 6 s) and are re-inserted as zeros before the next voiced packet. Leading zeros of the first voiced packet are trimmed at the first nonzero sample — [src/providers/gemini.ts:168-188](src/providers/gemini.ts), cap at line 8.
- After a drain, the conversation skips the part of deferred silence that has already elapsed in wall-clock time — [src/core/conversation.ts:693-701](src/core/conversation.ts).
- Saudi frames: frames before the first nonzero sample are ignored, and the first synthetic frame is trimmed at its first nonzero sample — [src/core/conversation.ts:600, 665-669](src/core/conversation.ts).

**Leveller (`ReplyLevel`)** — [src/browser/playback-level.ts:3-61](src/browser/playback-level.ts)
- Target RMS −18 dBFS (`10**(-18/20)`), max gain +6 dB, no minimum gain (it can attenuate without limit). Gain = target/√energy, so within the clamp it is effectively an infinite-ratio, full-normalising AGC.
- The detector uses 20 ms mean-square blocks. Blocks below 1e-5 (≈ −50 dBFS) are ignored ("hold"). Energy is an EMA with α = 0.06 per block (τ ≈ 0.33 s). Gain moves toward its target through a per-sample one-pole with τ = 180 ms, so attack and release are symmetric, with no look-ahead.
- Seeding: on a new rate or after reset, the gain is seeded from the first 20 ms of the first packet if that block is ≥ −50 dBFS — lines 30-42.
- It runs on the 24 kHz provider frames before resampling (`preparePlayback`) — [src/core/conversation.ts:690](src/core/conversation.ts). It resets once per turn (`beginReply` when replay is empty, line 688), so all Saudi sentences of one turn share one leveller state. Replay reuses the already-levelled frames (line 691).

**Resampler (`PcmPlaybackResampler`)** — [src/providers/pcm.ts:109-178](src/providers/pcm.ts)
- Causal windowed-sinc: radius 64, 129 taps, Blackman window, normalised to unity DC gain. Cutoff = 0.45 × min(1, out/in) cycles per input sample, which is 10.8 kHz for 24 kHz input (Nyquist 12 kHz). The delay is 64 input samples (2.67 ms). Phase is tracked exactly in integers across packets.
- Same-rate input is a pass-through (line 152). `finish()` flushes the 128-sample history as a tail (lines 172-177).
- Sample rate: `new AudioContext({latencyHint:'interactive'})` with no `sampleRate`, so it uses the device rate (typically 48 kHz, sometimes 44.1 kHz). Gemini and Saudi 24 kHz audio is always converted — [src/browser/audio.ts:49-50](src/browser/audio.ts).

**Limiter (`limitPlayback`)** — [src/browser/playback-level.ts:64-71](src/browser/playback-level.ts)
- Memoryless per-sample waveshaper: identity for |x| ≤ 0.5 (−6 dBFS). Above that, `0.5 + 0.2079·tanh((|x|−0.5)/0.2079)`, which approaches 0.7079 (−3 dBFS). Worked values: 0.6 → 0.593, 0.8 → 0.686, 1.0 → 0.705. It runs after resampling, at device rate — [src/browser/audio.ts:290](src/browser/audio.ts).

**Scheduling** — [src/browser/audio.ts:8-9, 237-320](src/browser/audio.ts)
- Each packet becomes its own mono `AudioBuffer` + `AudioBufferSourceNode`. The start time is rounded up to the sample grid and `nextPlayTime = start + duration`, so consecutive packets abut exactly. There is no crossfade and no overlap.
- Lead: 180 ms initially (`minimumLead`), +120 ms per underrun up to 600 ms, −30 ms per 8 s of clean audio. On an underrun (`now > nextPlayTime`), packets are held in `rebuffer` until `playbackLead` seconds have accumulated or the lead timer fires. Then `resumePlayback()` calls `resampler.reset()` and schedules at now + 15 ms (lines 251-279).
- A gap > 1.5 s with no live nodes counts as a fresh start (lead not grown) — line 250.
- On final drain, `onended` schedules `resampler.finish()` as the tail — lines 305-312.

**Graph, mono/stereo, mute**
- Path: source → `output` GainNode → `playbackMeter` AnalyserNode (fftSize 256, pass-through) → destination. Buffers are mono and upmixed to the destination — [src/browser/audio.ts:51-55, 289-293](src/browser/audio.ts).
- Mute sets `gain.value` to 0 or 1 instantly (no ramp) — lines 340-343.

**OpenAI translate path (gpt-realtime-translate over WebRTC, non-direct)**
- The remote track goes through MediaStreamSource → `alo-openai-capture` worklet (20 ms blocks at context rate) and into `handlers.audio`, which feeds the same leveller → limiter → scheduler. The resampler is a pass-through because frames are already at context rate — [src/browser/openai-transport.ts:98-131](src/browser/openai-transport.ts), [public/openai-audio-worklet.js:61-86](public/openai-audio-worklet.js).
- Frames with RMS ≤ 0.0005 (≈ −66 dBFS) are forwarded only for the first 240 ms after speech. Later quiet frames are dropped, except a rolling 2-frame (40 ms) prefix — openai-transport.ts:116-130.

### Inferences
- The decode, scheduling and resampler stages are technically clean. The sinc design and its 10.8 kHz cutoff cannot be what makes speech sound dull: prior measurements show Arabic content already ends near 4 kHz upstream (see Q4).
- The two stages that deliberately change the waveform are the leveller and the limiter. Both affect every Gemini, Saudi and OpenAI-translate reply.

### Gaps
- The Gemini Live packet duration and arrival jitter on real phones were not measured here.

## Q2. GPT-Live, capture constraints, iOS audio session, Saudi TTS request and voice configuration

### Takeaway
GPT-Live (`gpt-live-1`, voice `gleam`) plays its WebRTC/Opus remote stream directly into the output GainNode and bypasses both the leveller and the limiter. The microphone stays open with echoCancellation, noiseSuppression and autoGainControl on, and the track is only disabled during playback. On iOS this keeps the voice-processing I/O path active, which can degrade output. Saudi TTS is one `gemini-3.1-flash-tts-preview` request per sentence (or one per short reply) with voice Sulafat, a fixed English style prompt, and 24 kHz L16 output.

### Cited Findings
- **GPT-Live server session:** `model: 'gpt-live-1'`, `audio.output.voice: 'gleam'` (`GPT_LIVE_VOICE`), with no output format or other audio options — [src/server/gpt-live.ts:10, 38](src/server/gpt-live.ts).
- **GPT-Live routing:** with `direct`, the microphone track is sent straight to the peer (`peer.addTrack(this.direct.microphone…)`, openai-transport.ts:71). The remote stream feeds a muted `<audio>` element (needed for Chromium to activate the stream, lines 93-97) and `remote.connect(this.direct.output)` (line 108), where `direct.output` is `BrowserAudio.externalOutput()`, the `output` GainNode — [src/browser/audio.ts:196](src/browser/audio.ts), [src/browser/gpt-live-controller.ts:80](src/browser/gpt-live-controller.ts). There is no `ReplyLevel` and no `limitPlayback` on this path. Frames sent to `handlers.audio` only time the mic gate (`gpt-live-controller.ts:53-67`).
- **OpenAI translate session:** `gpt-realtime-translate`, input transcription `gpt-realtime-whisper`, `noise_reduction: near_field`, output `{language}` only (no voice choice) — [src/server/session.ts:30-32](src/server/session.ts).
- **Gemini Live session:** `models/gemini-3.5-live-translate-preview`, `responseModalities: ['AUDIO']`, `translationConfig.targetLanguageCode`. There is no `speechConfig` or voice name, so the output voice is whatever Live Translate produces — [src/providers/gemini-instruction.ts:21-32](src/providers/gemini-instruction.ts). The run report flags that "Live voice imitation" and capture processing are unmeasured contributors — [docs/run-report.md:304](docs/run-report.md).
- **Gemini instructions (text only, no prosody or voice parameters):** meaning-first interpreter instruction plus Saudi Gulf (Najdi) register guidance for Arabic targets — gemini-instruction.ts:5, 14-18.
- **getUserMedia:** `{echoCancellation:true, noiseSuppression:true, autoGainControl:true, channelCount:1}` — [src/browser/audio.ts:82](src/browser/audio.ts). The stream is acquired once per session. During playback the track is only disabled (`track.enabled = false`, line 173), not stopped, so the capture device and its DSP stay open while replies play.
- **iOS audio session:** `navigator.audioSession.type` is set to `'play-and-record'` at init and capture (lines 77, 169) and to `'playback'` in `play()` (line 246), then restored on release (lines 151-155). It is never switched for the GPT-Live external path (`setExternalPlayback` does not call `selectAudioSession`, line 198), so GPT-Live plays under `play-and-record`.
- **Capture down-conversion (affects what Gemini hears, and may matter if the provider imitates the input voice):** Gemini input uses `PcmResampler(16000)`, a weighted box average (a 3-sample boxcar at 48 kHz→16 kHz) with no anti-alias filter — [src/providers/pcm.ts:62-102](src/providers/pcm.ts), [src/providers/gemini.ts:41](src/providers/gemini.ts). The OpenAI WebSocket provider uses the same class to reach 24 kHz — [src/providers/openai.ts:102](src/providers/openai.ts). Boxcar response at 8 kHz is −3.5 dB, and a 10 kHz tone aliases to 6 kHz at only about −5.9 dB (calculated from |sin(3πf/fs)/(3·sin(πf/fs))|). The "16 kHz downsample fixture rejected the 6 kHz alias" claim in [docs/sound-check.md:22](docs/sound-check.md) concerns `PcmPlaybackResampler`, not the class actually used for capture.
- **OpenAI WebRTC send path (non-direct):** the `alo-openai-source` worklet resamples with linear interpolation (no anti-alias filter) — [public/openai-audio-worklet.js:13-22](public/openai-audio-worklet.js).
- **Saudi TTS request:** POST `v1beta/interactions` with `model: 'gemini-3.1-flash-tts-preview'`, `generation_config.speech_config: [{voice: 'Sulafat'}]`, `response_format: {type:'audio'}`, `stream: true`, `store: false`, and input text `"Synthesize the transcript below exactly as written, in the everyday Saudi Riyadh (Najdi/Gulf) accent. Speak clearly at an ordinary pace.\n\nTranscript:\n${text}"`. No sample rate is requested; the stream is accepted only as `audio/l16`, with the 45 s byte cap computed at 24000·2 — [src/server/arabic-speech.ts:5-8, 65-75](src/server/arabic-speech.ts).
- **Saudi dispatch:** one request per sentence via `speechSentenceLength`, or one request for a short reply already complete at release, up to 160 characters per [docs/sound-check.md:30](docs/sound-check.md). Sentences are requested sequentially, with the next request only after the previous stream ends, plus one retry after a prior success — [src/core/conversation.ts:551-627](src/core/conversation.ts).
- **WebKit bug 326286:** audio from a page crackles on iOS while a microphone stream with echo cancellation is open. With echo cancellation off, output moves to the earpiece at lower volume. Native playAndRecord without voice processing plays cleanly — [WebKit Bugzilla 326286](https://bugs.webkit.org/show_bug.cgi?id=326286); related long-standing iOS-only issue [WebKit 311451](https://bugs.webkit.org/show_bug.cgi?id=311451). The bug's fix status was not confirmed.
- **Chrome audio processing:** when echoCancellation is enabled, Chrome turns off hardware noise suppression for that stream — [Chrome blog](https://developer.chrome.com/blog/disabling-hardware-noise-suppression/). The Android default AEC has been described as AECM, which is weaker, by a WebRTC maintainer in a discussion thread — [discuss-webrtc](https://groups.google.com/g/discuss-webrtc/c/GWkfDuM5saQ). No official source was found on whether Chrome Android's communication mode changes playback quality.

### Inferences
- GPT-Live robotic or metallic artifacts cannot come from the app's leveller or limiter, because they are bypassed. Remaining app-side causes are WebRTC jitter-buffer concealment or Opus packet-loss concealment ("metallic/robotic" PLC is a classic WebRTC symptom under loss or jitter) and the OS voice-processing route.
- For Gemini Live Translate, if the provider conditions output timbre on the input speaker (run-report's "voice imitation"), then AGC, noise suppression and aliasing in the box-filter down-sampler degrade the reference voice. That could show up as robotic or "processed" output timbre. This is unverified.

### Gaps
- Whether `audioSession.type = 'playback'` takes effect on iOS while a disabled (not stopped) capture track is still open was not checked in code or docs. Real-iPhone routing evidence is pending per [docs/run-report.md:327](docs/run-report.md).
- The Saudi TTS output sample rate is assumed to be 24 kHz from the response header contract. The API was not called.
- No measurement exists of WebRTC packet loss or concealment (`getStats` `concealedSamples`) for GPT-Live.

## Q3. Ranked suspects, with DSP reasoning and cheap A/B tests

### Takeaway
The likeliest audible app-side causes are (1) upstream band-limiting of Arabic Live output to about 4 kHz (provider-side, reported as dull or telephone-like); (2) the leveller and soft clipper pair, which drives about 18 dB-crest speech into a tanh knee and compresses syllable dynamics; (3) the iOS/Android voice-processing route while the mic stays open; and (4) underrun restarts that reset the resampler mid-utterance, causing clicks and choppiness.

### Cited Findings and reasoning (ranked by likely audible impact)

1. **Provider-side narrow bandwidth for Arabic (dull or muffled, not an app bug).** Raw Gemini Live Arabic replies had 99.9% energy cutoffs of 3.97, 4.27 and 4.00 kHz, against 8.45–9.31 kHz for English, before any app processing. App output matched raw (3.94–3.98 kHz) — [docs/sound-check.md:7-11](docs/sound-check.md). Both clean and 4 kHz-filtered inputs gave narrow Arabic output (4.15 and 3.56 kHz): "Both replies arrived narrow from the provider" — [docs/sound-check.md:16](docs/sound-check.md). GPT-Live raw Arabic measured 4.36, 7.43 and 3.19 kHz — [docs/gptlive-test.md:36-38](docs/gptlive-test.md).
   - *Reasoning:* a 99.9%-energy cutoff near 4 kHz means sibilants and fricatives (s, sh, th, f; Arabic س ش ص ث ف) carry less than −30 dBc above 4 kHz. This is close to telephone bandwidth and the classic cause of "dull" or "boxy" speech. The app cannot restore that content.
   - *A/B:* compare spectra of a Saudi TTS (Sulafat) reply and a Gemini Live Arabic reply for the same text. Their energy above 4 kHz will show whether Saudi TTS is wideband. Also play the identical raw 24 kHz PCM in a desktop player to confirm the dullness exists before the app.

2. **Soft clipper engaged on most stressed peaks after the leveller lifts the level (compressed, harsh, slightly "metallic").**
   - Arabic raw is about −21 dBFS RMS with −3 dBFS peaks (crest ≈ 18 dB) — [docs/sound-check.md:7](docs/sound-check.md). The leveller adds about +3 dB to reach −18 dBFS, which puts peaks near 0 dBFS, about 6 dB into a knee that starts at −6 dBFS — playback-level.ts:3-8.
   - Observed: "−1.0 dBFS peak at the already-leveled playback input and −3.1 dBFS peak in both renders", so about 2 dB of peak reduction by the waveshaper on a real Live reply — [docs/sound-check.md:44](docs/sound-check.md).
   - *Reasoning:* a memoryless tanh nonlinearity creates odd harmonics and intermodulation products on every sample above 0.5. On voiced vowels, the loudest glottal pulses are flattened and IM products of the harmonics land in the 2–6 kHz region. That reads as harsh, buzzy or "metallic". Its effect is wideband even though the input is band-limited.
   - *A/B:* temporarily make `limitPlayback` a copy (output = input) and set the leveller target to −24 dBFS or bypass it. Then count samples with |x| > 0.5 per reply, or listen. A cleaner alternative design is a look-ahead peak limiter with ~1–5 ms attack and ~50–100 ms release, or simply a −20/−21 dBFS target, which keeps most peaks under −6 dBFS.

3. **The leveller's time constants are syllabic-rate (compressed, flat, "pumping").**
   - Energy τ ≈ 0.33 s, gain smoothing τ = 180 ms, gain = target/√energy (infinite ratio up to +6 dB), hold only below −50 dBFS — playback-level.ts:10, 44-56.
   - *Reasoning:* syllables last about 150–300 ms and phrases 1–2 s. A full-normalising AGC with ~0.2–0.5 s response partially cancels phrase-level declination and stress contrast. Quiet phrase endings get boosted by up to +6 dB and the next onset then arrives too loud and slews down, which flattens prosody. Breaths and low-level tails at −50…−30 dBFS are also inside the active band and get lifted. The first-block seed (lines 33-42) uses the quiet first 20 ms of an onset, which can start the reply at up to +6 dB gain and then pump down.
   - *A/B:* (a) bypass `preparePlayback` (return the frame unchanged); (b) use a static per-reply gain computed after, for example, the first 1 s; (c) set the smoothing to ≥ 1 s and the energy α to ~0.01 (τ ≈ 2 s). Compare short-term loudness variance (for example, 400 ms windows) before and after.

4. **OS voice-processing route because the mic is never closed (tinny, crackly, low or "phone call" sound; device-dependent).**
   - Capture is opened with AEC/NS/AGC on and kept open, with the track only disabled during playback — audio.ts:82, 173. GPT-Live never switches `audioSession` to playback — audio.ts:198.
   - WebKit bug: crackle on iOS with an echo-cancelled mic open — [WebKit 326286](https://bugs.webkit.org/show_bug.cgi?id=326286).
   - *Reasoning:* iOS VPIO and Android communication mode apply their own processing and routing to output (ducking, receiver routing, voice-band processing). That can make even wideband TTS sound like a phone call.
   - *A/B:* on a real iPhone or Android device, play the same stored reply (Replay) (a) during a session and (b) after `releaseMicrophone()` with all tracks stopped. Also try a debug toggle with `echoCancellation:false`. A listener comparison is enough, and a recording via a second device works too.

5. **Underrun restart resets the resampler mid-stream (clicks, choppy, small dropouts).**
   - When `now > nextPlayTime` while a reply is ongoing, packets go to `rebuffer` and `resumePlayback()` calls `this.resampler.reset()` — audio.ts:251-279.
   - If the last node's `onended` has not fired before the next packet arrives, `rebuffer` is set and `onended` returns without `finish()` (line 308). The 64 input samples (2.67 ms) still in the filter history are discarded, cutting the previous segment mid-waveform. The new segment then starts from zero history, a step into the filter.
   - Each underrun also inserts the full lead (≥ 300 ms after the first underrun) of silence.
   - Prior evidence: "The observed Arabic gap shows the buffer can still drain" and "The observed Arabic gap can cause choppiness" — [docs/run-report.md:302-304](docs/run-report.md). The sound-check "join step" metric reached 0.05579 and the native per-packet comparator 0.086–0.102 — [docs/sound-check.md:8, 14](docs/sound-check.md). Those renders used contiguous scheduling, so they do not capture this underrun case (sound-check.md:3).
   - *A/B:* log underrun count per reply (rebuffer entries) on real phones. In an OfflineAudioContext fixture, inject a late packet and measure the discontinuity at the join. A fix to test is to call `finish()`/drain the tail before `reset()`, or not reset the resampler on rebuffer (phase continuity is preserved anyway), plus a 2–5 ms fade-out and fade-in at forced gaps.

6. **Saudi TTS split into per-sentence requests (choppy, unnatural prosody at sentence joins).**
   - Each sentence is a separate TTS call with no context of the neighbouring sentences — conversation.ts:588-615. Prosody, pitch reset and pacing restart at each sentence. Sequential fetches add network gaps: under 1.5 s they trigger the rebuffer path and grow the lead (audio.ts:250-261), and over 1.5 s they become fresh starts.
   - *A/B:* batch the whole reply (≤ 160 characters already uses one request; raise the limit for a test) and compare naturalness. Measure the inter-sentence gap from the playback meter.

7. **WebRTC concealment on GPT-Live (robotic or metallic warble on loss or jitter).**
   - The remote Opus stream plays raw. The app adds no processing, so loss concealment or time-stretching by NetEq would be heard directly (openai-transport.ts:93-108).
   - *A/B:* record `RTCPeerConnection.getStats()` inbound-rtp `concealedSamples`, `concealmentEvents`, `jitterBufferDelay` and `packetsLost` per reply, and compare against the perceived robotic segments.

8. **Input-side processing degrading the voice that Live Translate may imitate (robotic or "processed" timbre on Gemini Live).**
   - Browser AGC, noise suppression and AEC (audio.ts:82), then box-filter decimation to 16 kHz with weak anti-aliasing (pcm.ts:62-102). The run-report lists "Live voice imitation" as an unmeasured contributor — [docs/run-report.md:304](docs/run-report.md).
   - *A/B:* send the same clean WAV through (a) the current chain and (b) `noiseSuppression:false, autoGainControl:false` with a sinc downsampler (`PcmPlaybackResampler(16000)` already rejects aliases per sound-check.md:22). Compare output timbre and spectra. This needs authorised provider calls.

9. **Minor or unlikely:**
   - (a) The sinc resampler's 10.8 kHz cutoff and 2.67 ms delay are inaudible, given content ending at 4–9 kHz. The fractional-phase window is not shifted with the phase (pcm.ts:134-135), but only a negligible asymmetry results.
   - (b) Instant mute steps (audio.ts:341) click only on mute toggles.
   - (c) Trimming at the first nonzero sample (gemini.ts:180; conversation.ts:668) starts near zero amplitude, so it is benign.
   - (d) The OpenAI-translate silence gate (−66 dBFS, 240 ms) drops long pauses but frames arrive in real time. Pause length is roughly kept, though each resume after a dropped stretch triggers the rebuffer lead growth from item 5.
   - (e) The linear-interpolation send worklet affects only the provider's input.

### Inferences
- For "dull", the provider bandwidth (item 1) dominates and the app cannot fix it, apart from choosing a different voice path such as Saudi TTS or GPT-Live, if those measure wider.
- For "compressed, metallic" on Gemini, Saudi and OpenAI-translate, items 2–3 are the cheapest to test: two one-line bypasses in playback-level.ts.
- For "choppy", items 5–6 apply. For device-only complaints, item 4.

### Gaps
- No spectral data for Saudi Sulafat output exists yet: every Saudi attempt in sound-check.md hit HTTP 502 or 429 — [docs/sound-check.md:18, 42](docs/sound-check.md).
- No real-phone acoustic or listener evidence exists — [docs/sound-check.md:44](docs/sound-check.md), [docs/run-report.md:327](docs/run-report.md).

## Q4. What do prior measurements show, and what do they imply?

### Takeaway
The app's own conversion stages preserve level and bandwidth. The narrowness is upstream (Arabic ≈ 4 kHz). The measurable app effects are the peak reduction from the soft clipper and the loudness normalisation.

### Cited Findings
- **Raw versus app (48/44.1 kHz) peak, RMS and cutoff:**
  - Live Arabic 1: −3.1/−21.2/3.97 versus −3.1/−21.3/3.94.
  - Live English 1: cutoff 9.31 versus 15.26 kHz at 48 kHz, with energy above 12 kHz at −29.1 dBc. These were conversion images, later fixed: odd-packet image energy went from −7.3 to −64.6 dBc after the sinc resampler was introduced.
  - [docs/sound-check.md:7-22](docs/sound-check.md)
- **After the fix:** energy above 12 kHz was −71.1/−70.9 dBc and the max join step 0.00147/0.00219 for the fallback reply. The peak went from −1.0 dBFS (levelled) to −3.1 dBFS (rendered) — [docs/sound-check.md:44](docs/sound-check.md).
- **Leveller fixtures:** inputs at −24, −18 and −10 dBFS all came out at −18.01 dBFS, confirming full normalisation (infinite ratio within the gain clamp) — [docs/sound-check.md:24](docs/sound-check.md).
- **Earlier unity-gain era:** "Peak magnitude stayed below 0.77 … No clipping or double resampling was seen" — [docs/run-report.md:304](docs/run-report.md).
- **GPT-Live raw remote track:** Arabic peaks −7.4 to −8.8 dBFS; cutoffs 4.36/7.43/3.19 kHz (Arabic) and 10.50/8.04/2.79 kHz (English) — [docs/gptlive-test.md:34-41](docs/gptlive-test.md).

### Inferences
- The 99.9% cutoffs of about 4 kHz are a provider property, and they vary per reply (2.8–10.5 kHz even within GPT-Live). Some replies are much narrower than others, which suggests the providers sometimes produce band-limited audio.
- The fixed −18 dBFS target plus a −6 dBFS knee leaves only 12 dB of headroom before waveshaping. Natural speech crest factors of about 15–20 dB, consistent with the measured ≈ 18 dB, mean regular soft-clipping. This is the main deliberate app-side coloration.

### Gaps
- The cutoff metric (99.9% of energy) does not reveal distortion products or prosodic flattening. No THD or IMD, short-term loudness-range or crest-factor-after-processing measurement exists. These are the measurements needed to confirm suspects 2 and 3.
