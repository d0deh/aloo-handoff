# SOUND check — 16 November 2026

Synthetic input through the deployed alo-next controller at the reviewer revision `919d4b9`. An automation-only browser hook copied frames at `BrowserAudio.play()` into bounded memory. Each captured turn was rendered through the same deployed playback scheduler and a native per-packet comparator in Chromium OfflineAudioContext. All retained data are numeric summaries or fixed codes. Offline rendering used contiguous scheduling and cannot represent acoustic output or phone routing.

| Reply | Raw peak / RMS dBFS / cutoff kHz | App 48 kHz peak / RMS / cutoff / join step | App 44.1 kHz peak / RMS / cutoff / join step |
| --- | --- | --- | --- |
| Live Arabic 1 | −3.1 / −21.2 / 3.97 | −3.1 / −21.3 / 3.94 / .01257 | −3.2 / −21.3 / 3.88 / .00338 |
| Live English 1 | −2.4 / −18.2 / 9.31 | −2.4 / −18.2 / 15.26 / .05579 | −2.4 / −18.3 / 9.15 / .04789 |
| Live Arabic 2 | −2.7 / −20.3 / 4.27 | −2.7 / −20.4 / 3.98 / .00552 | −2.9 / −20.4 / 3.96 / .00763 |
| Live English 2 | −2.8 / −18.8 / 8.45 | −2.8 / −18.8 / 8.63 / .00612 | −2.9 / −18.8 / 8.16 / .00358 |
| Saudi attempt 1 → Live | −3.7 / −21.1 / 4.00 | −3.7 / −21.2 / 3.98 / .02975 | −3.7 / −21.2 / 3.96 / .03871 |
| Saudi attempt 2 | Stopped after first refusal | — | — |

Cutoff is the frequency below which 99.9% of the measured energy sits. For Live English 1, energy above 12 kHz was −29.1 dBc at 48 kHz and −32.3 dBc at 44.1 kHz with both conversions. Native per-packet conversion increased the max join step from .05579 to .08607 at 48 kHz and .04789 to .10221 at 44.1 kHz. A 9.25 kHz tone split into odd packets reproduced spectral images at both rates.

The clean and 4 kHz-filtered input copies gave raw Arabic reply cutoffs of 4.15 and 3.56 kHz with RMS −19.7 and −20.7 dBFS. Both replies arrived narrow from the provider. One matched pair leaves natural provider variation unresolved. This controlled input bypasses system mic DSP.

The fresh Saudi attempt received HTTP 502 and reached the playback meter at 6.782 s after voiced input ended. The existing route/client hides the endpoint failure category. Stopped before another Saudi request. Baseline used 8 Live credential units and 1 speech request.

## Playback changes

Conversion images reproduced in the app scheduler and native per-packet conversion. The 128-sample Blackman window uses a 10.8 kHz center cutoff for 24 kHz input and adds 64 input samples of filter delay (2.67 ms at 24 kHz). The output sample count follows integer phase and same-rate conversion remains a pass-through. Odd-packet 9.25 kHz fixture energy above 12 kHz went from about −7/−9 dBc to −64.6/−64.4 dBc at 48/44.1 kHz. The 16 kHz downsample fixture also rejected the 6 kHz alias from 10 kHz input.

Raw speech had peaks to −2.4 dBFS before the app. One −18 dBFS active-speech leveller and −3 dBFS sample ceiling apply ahead of mute and metering. The −24/−18/−10 dBFS fixture levels all reached −18.01 dBFS. A large signed step passed the ceiling check and near-silence retained its gain cap. Replay reuses the prepared frames. Capture processing remains as measured in production settings.

## Saudi dispatch and diagnosis

The baseline 502 reached Live scheduling within 403 ms of dispatch, well before the 3.5 s server timeout. The old response cannot distinguish upstream refusal from another route error. The new route keeps first-audio timeouts, upstream HTTP 429, shared minute limits and daily limits distinguishable. Debug shows the last ten Arabic turns with allowlisted reason codes. Existing 3.5/4 s deadlines and fallback behavior remain in effect.

One-, two- and three-sentence fixtures already complete at release used 1/2/3 requests before and 1/1/1 after. The batch applies to up to 160 characters. Incomplete output can still stream after release and longer output can start before release. Tests used both a corrected clock-time sentence and a later untranslated fragment to cover revisions and the unpunctuated tail.
