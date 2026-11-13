# LAYOUT live evidence

Only `https://alo-next.d0deh7.workers.dev` is in scope. Native Chromium fake microphones play non-looping committed English/Arabic fixtures. These checks do not establish physical-phone acoustics, native permission behavior or general translation quality. Keys, passcodes, audio and full captions are never written into evidence.

## Authorization and baseline

LAYOUT authorizes thirty additional browser conversations. At two initial provider credentials each, this run enforces a ceiling of **60 additional credential units**, ledger 110 → 170. Every replacement credential consumes its actual unit count; prior unused allowance is excluded. All 110 historical entries are preserved. The ledger size guard now accommodates the full authorized history. Only explicit case selection on the preview is accepted; no automatic retry.

Both baseline checks ran on Worker `5b68c958-f295-47b6-a04d-6591050d2537`, before any LAYOUT deployment, and consumed four units (ledger 114). No further live traffic occurred during harness calibration.

| Hold baseline turn | Direction | Playback end → ready | Input end → ready | Interruption accepted within 180 ms | Returned source first word |
| --- | --- | --- | --- | --- | --- |
| 1 | English → Arabic | 3132 ms | 6323 ms | No | Exact `where` |
| 2 | Arabic → English | 3389 ms | 6659 ms | No | Exact `فين` |
| 3 | English → Arabic | 3389 ms | 7360 ms | No | Exact `where` |
| 4 | Arabic → English | 3442 ms | 6751 ms | No | Exact `فين` |
| 5 | English → Arabic | 3677 ms | 8557 ms | No | Exact `where` |
| 6 | Arabic → English | 3382 ms | 7112 ms | No | Exact `فين` |

All six Hold turns independently produced source/translated captions and non-silent playback. Every interruption attempt occurred in the speaking phase and observed neither a playback-stop call nor capture reopening. Both original sockets and the microphone track closed on End. [Hold receipt](live-browser/layout-before-layout-six-hold-1794571439308.json)

Auto's first English turn succeeded with exact `where`, 3297 ms playback end → ready, and 7167 ms input end → ready. The second Arabic turn captured ten nonzero worklet packets but produced no displayed source/translation/playback before the check timed out. It was closed and recorded without retry. Its failure summary did not preserve wire-language evidence, so provider recognition and direction rejection cannot be distinguished. Future failure receipts retain the existing safe wire-metadata probe. [Auto receipt](live-browser/layout-before-layout-six-auto-1794571627923.json)

No completion signal was observed in the seven successful baseline turns. Playback end is the native ended event for the last buffer with a sample above absolute amplitude 0.0001; extremely quiet later output may still extend the controller deadline. Readiness includes the controls' semantic disabled state. These are software timing observations.

## First-word measurement and calibration

The baseline captured actual outbound 16 kHz PCM transiently and compared it with the source fixture after resampling. Raw alignment correlations of 0.53–0.59 were too weak for a clipping verdict, so all waveform results remained inconclusive despite matching returned words. Baseline Hold opened its gate well before the scheduled sample; it does not stress speech immediately after a press.

A credential-free native fixture isolated the processing effect: the committed English source through the same worklet/resampler without browser echo cancellation, noise suppression or gain control produced anchor correlation 0.9987 and first-300-ms correlation 0.9993. Production processing produced approximately 0.53 raw correlation. Production microphone settings remain unchanged.

The calibrated harness now keeps two bounded, memory-only records: actual outbound socket PCM, and an always-running reference branch from a clone of the same processed native microphone source before the app's capture gate. Both branches use the same AudioContext and 16 kHz resampler. The reference node is excluded from ordinary app-input probes, never feeds a provider, and its track is stopped explicitly at End. Original-source onset/energy is compared separately, avoiding confusion between browser processing and dropped app input.

Native fixture calibration under production processing passed both controls: intact capture matched the processed reference's first 300 ms at correlation 1 with zero missing prefix; a deliberately late gate was classified clipped, with 160 ms of missing prefix and anchor correlation 1. Original-source head energy coverage remained 1 even though its raw waveform differed. These controls validate the comparator; they are not new live acceptance cases.

Source words are normalized for punctuation, formatting marks and diacritics. Exact source words and recognized alternate question words are reported separately; any other returned word is represented only as `other`, never saved. The complete cold/warm × Hold/Auto × English/Arabic live matrix, press-near-onset trials, and final interrupted ten-turn conversation remain to be run after the relevant changes and explicit live-run coordination.
