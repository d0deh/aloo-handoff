# Final deployed visual review — 2026-11-13 (Riyadh)

Individually opened all 22 original PNGs in `iphone/` and `android/` after both live cases completed against `https://alo-test.d0deh7.workers.dev`. No visible clipping, overlapping controls, disconnected Arabic letters, or incorrect panel rotation was found in these captures. This is desktop Chromium phone emulation, not physical-device acceptance.

| Capture in each folder | Observations in both phone sets |
| --- | --- |
| `01-open.png` | The paired Alo/ألو identity is upright and legible. Joined RTL Arabic, both language surfaces, central Swap, mode selection, Start, installation entry and footer fit. |
| `02-install-instructions.png` | The bounded dialog, icon, Close, heading, platform-specific instructions and Not now are fully visible. iPhone instructions name Safari; Android instructions name Chrome. Mixed Latin/Arabic text remains readable. These are the app's manual instructions, not native installation sheets. |
| `03-install-dismissed.png` | Home returns without the install prompt. The selected English/Arabic pair on iPhone and Arabic/English pair on Android remain clear. |
| `04-passcode-empty.png` | Identity, tester heading, empty focused password field, Continue and Back fit. No filled passcode is present in the screenshots. |
| `05-consent.png` | Arabic heading, provider processing disclosure, storage/accuracy disclosures, Agree and Back are readable and unclipped. The paired identity remains upright. |
| `06-microphone-simulated.png` | Near and far panels have distinct surfaces. The entire far participant panel is rotated 180°, including its language, status, disclosure and Hold control. Arabic shaping is joined on the rotated iPhone panel and upright Android panel. No brand competes with conversation content. |
| `07-listening.png` | Listening is explicit in the active control and status; the audio-level marks remain within it. The far participant's waiting state is localized and correctly rotated. |
| `08-translation.png` | Both source and translated captions appear within their panels. The translated text is visually stronger. Rotated Arabic on iPhone and rotated English on Android fit without truncation by the panel boundaries. The captures show partial live captions, not a completed translation-quality assessment. |
| `09-paused.png` | Both panels show localized Paused states. Captions remain visible, and a prominent named Resume action replaces Pause. Speaker mute, replay and separated End controls remain distinct. |
| `10-resumed.png` | Ready and Hold controls return in each participant's language, with retained captions. The named Pause action is restored; there is no residual overlay or misplaced rotation. |
| `11-ended.png` | Home returns with the selected language pair and Hold mode intact. Identity, Start and footer fit; the dismissed installation entry stays absent. |

The small central utility icons are distinct from the much wider named Pause/Resume action, and the End icon is separated by a rule. The screenshots establish visible spacing and hierarchy; they do not measure finger ergonomics or native phone hit targets.

## Receipt cross-check

- [iPhone-sized English → Arabic receipt](../../../live-browser/after-design-en-ar-iphone-1794518903206.json): finished/complete at `2026-11-12T21:28:23.205Z`, Chromium, 375×812 viewport with touch emulation. Source caption, translated caption and non-silent gated playback were detected; playback was observed at 2,077 ms.
- [Android-sized Arabic → English receipt](../../../live-browser/after-design-ar-en-android-1794519517185.json): finished/complete at `2026-11-12T21:38:37.185Z`, Chromium, 412×839 viewport with touch emulation. The same three signals were detected; playback was observed at 2,320 ms.
- Both receipts recorded Pause closing 2/2 sockets and ending 1/1 microphone tracks. After Resume and End, cumulative cleanup was 4/4 sockets and 2/2 tracks, with no pending microphone requests. These are instrumented lifecycle observations, separate from the visual review.
- The [retained first installation/offline probe](browser-installability-first-run.json) stopped at `worker-control` after Home returned 200. Its unpopulated later fields do not establish a malformed manifest. The cause of that first timeout remains unknown.
- The [retained successful fresh probe](browser-installability.json) recorded the expected standalone manifest with no installability errors, an active controlling service worker, exactly six allowed offline cache entries and an actual offline navigation to the dedicated shell. It sent no API or provider requests. This proves the recorded desktop-browser run, not a native installation.
- A [second fresh diagnostic probe](browser-installability-diagnostic.json) also passed without API/provider requests: activation was observed at 1,689 ms, the reloaded page was controlled at 2,821 ms and offline navigation returned from the service worker at 3,417 ms. These successful reruns do not identify the original timeout's cause.

## Limits still pending

Both phone cases used the native Chromium media pipeline with committed WAV fixtures as fake microphones and automatically granted microphone permission. Neither exercised the real OS permission prompt, microphone hardware, speaker acoustics, echo, Bluetooth, interruption handling on a physical phone, or a virtual keyboard covering the passcode form.

The iPhone user agent does not turn Chromium into Safari/WebKit. Real iOS Safari and Android Chrome checks—including joined RTL Arabic inside the 180° half, safe areas/browser chrome, installation sheets and installed standalone behavior—remain pending. Manual installation fallback was reviewed; no home-screen installation was performed.

The live screenshots preserve partial captions from the authorized fixture phrases. Caption presence and non-silent playback establish that these bounded flows produced output; they do not establish complete sentence capture, broad language quality, accent coverage or translation accuracy. No application changes, provider calls, deployment or account actions were performed for this review.
