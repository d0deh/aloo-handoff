# LAYOUT live evidence

Only `https://alo-next.d0deh7.workers.dev` is in scope. Native Chromium fake microphones and the separately labelled controlled-input pacing cases play non-looping committed English/Arabic fixtures. These checks do not establish physical-phone acoustics, native permission behavior or general translation quality. Keys, passcodes, audio and full captions are never written into evidence.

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

## Prepared after-change procedure

The native matrix has four two-turn conversations: English/Arabic × Hold/Auto. Cold means the first utterance after a new browser, AudioContext and provider setup; warm means the second utterance in the same conversation. Reused Hold directions receive fresh provider credentials, so warm Hold describes capture/conversation reuse, not provider-session reuse. The non-looping native file begins speech five seconds after acquisition. Hold is pressed 100 ms before the scheduled source; a setup that misses that interval fails without retry. Receipts retain actual ready→reference-speech, ready→captured-speech, press→reference-speech and press→captured-speech intervals. The fixed native-file lead cannot establish physical cold-context robustness. Production DSP stays enabled. The 100 ms early gate passes the intact calibration; the deliberately late gate still detects missing input.

Pacing uses a controlled WebAudio source returned at normal microphone acquisition. Each committed sample starts once, 30 ms after its Hold press. It then traverses the real app gate, worklet, resampler, socket and provider, but bypasses native microphone DSP; it does not replace the native matrix. The six-turn case interrupts after turns two and three and naturally drains turns one, four, five and six, covering both directions. The final ten-turn case interrupts the first nine translations and lets the tenth drain. Generator input nodes are excluded from output playback timing. Each interruption records native playback stop, capture reopening, empty output queue and clearing of current captions/listener view; conversation history remains allowed.

PCM/captions are attributed by socket, so a late old-channel caption cannot be silently compared as new input. Raw records are bounded and archived only in page memory; expensive correlation runs after pacing measurements. All records, reference clones and controlled generator resources are cleared on End/failure. The persistent lease stays exclusive from the first pair through all singleton replacements, and every reservation finishes only after browser transports close. The planned six-turn case costs at most six units, six-turn Auto two, the full native onset matrix ten, and final ten-turn conversation ten. These are ceilings, not prepaid or completed calls. No counter reset or rate-limit bypass is used.

Reference onset time subtracts the observed packet duration from its callback time, then adds the offset of the first sample above absolute amplitude 0.0005. The receipt preserves callback time and packet duration too. Message-delivery delay and the processing threshold remain uncertain; this is an estimated source event, not an acoustic measurement. A native Hold press after that estimated onset is labelled a late fixture press and makes app-clipping interpretation inconclusive, while the measured waveform verdict stays intact. Missing timing likewise prevents an app-clipping claim. Neither condition triggers a silent retry.

Scratch fixture verification: 117 tests across the budget, guarded launchers/public checks, serialized recorder, actual worklet, native calibration and legacy live runners passed. Seven focused tests then passed after adding the independent onset-timing interpretation guard. Typecheck and targeted lint passed. Controlled English and Arabic inputs produced intact processed-reference comparisons, no false output-node observations, and complete generator/reference/native cleanup. These tests made no provider requests. Live after-change results remain pending deployment and explicit execution coordination.
