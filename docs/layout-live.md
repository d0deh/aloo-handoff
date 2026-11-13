# LAYOUT live evidence

Only `https://alo-next.d0deh7.workers.dev` is in scope. Native Chromium fake microphones and the separately labelled controlled-input pacing cases play non-looping committed English/Arabic fixtures. These checks do not establish physical-phone acoustics, native permission behavior or general translation quality. Keys, passcodes, audio and full captions are never written into evidence.

## Authorization and baseline

LAYOUT authorizes **30 additional credential units**, using the previous prompts' meaning of "sessions": the authorized cap is 120→150. The previous unused ten units remain available, so this run started with forty units above the 110 already consumed. A browser conversation's initial pair costs two; each singleton replacement costs one. The initial interpretation as thirty two-credential conversations incorrectly set the cap to 170. Before commit, the explicit correction helper lowered it to 150 under the existing exclusive lock and atomic write mechanism, preserving all 124 consumed entries exactly. Historical receipts retain their original cap snapshots; they are not rewritten. Only explicit case selection on the preview is accepted; no automatic retry.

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

Source words are normalized for punctuation, formatting marks and diacritics. Exact source words and recognized alternate question words are reported separately; any other returned word is represented only as `other`, never saved. The completed cold/warm × Hold/Auto × English/Arabic live matrix and press-near-onset results are recorded below. The final interrupted ten-turn conversation remains reserved for the last application deployment and explicit live-run coordination.

## Prepared after-change procedure

The native matrix has four two-turn conversations: English/Arabic × Hold/Auto. Cold means the first utterance after a new browser, AudioContext and provider setup; warm means the second utterance in the same conversation. Reused Hold directions receive fresh provider credentials, so warm Hold describes capture/conversation reuse, not provider-session reuse. After the preserved five-second setup failure below, remaining native cases use the baseline's conservative 25-second fixed lead. Hold is still pressed 100 ms before the scheduled source; a setup that misses that interval fails without automatic retry. Receipts retain actual ready→reference-speech, ready→captured-speech, press→reference-speech and press→captured-speech intervals. This lead permits setup to settle and cannot establish speech immediately at first readiness or physical cold-context robustness. The earlier successful five-second English Auto cells retain their original timing provenance. Production DSP stays enabled. The 100 ms early gate passes the intact calibration; the deliberately late gate still detects missing input.

Pacing uses a controlled WebAudio source returned at normal microphone acquisition. Each committed sample starts once, 30 ms after its Hold press. It then traverses the real app gate, worklet, resampler, socket and provider, but bypasses native microphone DSP; it does not replace the native matrix. The six-turn case interrupts after turns two and three and naturally drains turns one, four, five and six, covering both directions. The final ten-turn case interrupts the first nine translations and lets the tenth drain. Generator input nodes are excluded from output playback timing. Each interruption records native playback stop, capture reopening, empty output queue and clearing of current captions/listener view; conversation history remains allowed.

PCM/captions are attributed by socket, so a late old-channel caption cannot be silently compared as new input. Raw records are bounded and archived only in page memory; expensive correlation runs after pacing measurements. All records, reference clones and controlled generator resources are cleared on End/failure. The persistent lease stays exclusive from the first pair through all singleton replacements, and every reservation finishes only after browser transports close. The planned six-turn Hold case costs at most six units, the full native onset matrix ten, and the final ten-turn conversation ten. These are ceilings, not prepaid or completed calls. No counter reset or rate-limit bypass is used.

Reference onset time subtracts the observed packet duration from its callback time, then adds the offset of the first sample above absolute amplitude 0.0005. The receipt preserves callback time and packet duration too. Message-delivery delay and the processing threshold remain uncertain; this is an estimated source event, not an acoustic measurement. A native Hold press after that estimated onset is labelled a late fixture press and makes app-clipping interpretation inconclusive, while the measured waveform verdict stays intact. Missing timing likewise prevents an app-clipping claim. Neither condition triggers a silent retry.

Integrated harness verification: 118 tests across the budget, guarded launchers/public checks, serialized recorder, actual worklet, native calibration and legacy live runners passed. Typecheck and targeted lint passed. Controlled English and Arabic inputs produced intact processed-reference comparisons, no false output-node observations, and complete generator/reference/native cleanup. Late-press and late-setup interpretation guards preserve waveform findings without falsely blaming the app. These tests made no provider requests. The separately authorized live after-change results follow.

The revised execution plan totals **34 credential units**: four baseline, six controlled Hold, ten native onset matrix, two additional alternating Auto, two for the mistimed five-second Hold attempt, and ten final interruptions. The alternating case was explicitly added because same-language warm turns cannot recheck the baseline's opposite-language failure; it is not scheduled for another retry. The first native cold/warm Auto case supplies Part 2 pacing evidence and two Part 3 onset cells while its relevant application source is unchanged; Part 3 runs the remaining three native cases. Any later audio repair invalidates only affected prior cases, with the revision and scope documented explicitly. The final ten-turn run is reserved for the last application deployment after Part 5 repairs.

## Part 2 live results — 13 November 2026

These three sequential cases ran exclusively on Worker `01394d9e-e822-400e-b4e9-77de748b06ae`, after the Part 2 full gate and guarded deployment. The original alo-test deployment and tester secret were unchanged. No completion flag appeared in these successful turns. The sequence stopped immediately when alternating Auto failed; no provider retry followed.

### Hold pacing and deliberate interruptions

All six alternating turns returned current source/translated captions and non-silent translated playback. Each used a distinct direction socket. The four natural drains met the one-second target in both directions; the two deliberate interruptions met the 150 ms target. The timing is of native playback events and capture-enable dispatch in desktop Chromium, not an acoustic stop/start measurement. [Full safe Hold receipt](live-browser/layout-after-layout-six-pacing-1794578399844.json)

| Turn | Direction | Playback end → ready | Input end → ready | Next press capture / playback stop | Returned source first word |
| --- | --- | --- | --- | --- | --- |
| 1 | English → Arabic | 353 ms | 4243 ms | Natural drain | Exact `where` |
| 2 | Arabic → English | Interrupted | — | English press: 1.2 / 0.9 ms | Exact `فين` |
| 3 | English → Arabic | Interrupted | — | Arabic press: 1.4 / 1.1 ms | Exact `where` |
| 4 | Arabic → English | 615 ms | 5005 ms | Natural drain | Exact `فين` |
| 5 | English → Arabic | 374 ms | 4584 ms | Natural drain | Exact `where` |
| 6 | Arabic → English | 368 ms | 4558 ms | Natural drain | Exact `فين` |

Both interruptions observed an empty output queue before capture reopened and cleared current captions/listener view; retained history was excluded. Compared with baseline Hold's 3132–3677 ms, the observed natural waits were 353–615 ms. The baseline used native processed microphone input and this pacing run used a controlled synthetic stream, so this is an operational before/after observation, not a controlled estimate of a general speedup.

Controlled Arabic turn 2's first-300-ms comparison was inconclusive: processed-reference anchor correlation 0.9955 but head correlation 0.2711, with no detected missing prefix. Its returned first word was exact. The other five controlled comparisons were classified not clipped, but this pacing run does not replace the native Part 3 matrix. End closed all six sockets, the app microphone track, the reference clone, and the controlled generator's track/context. Actual cost: six credential units.

### Native English Auto: cold and warm

Both native English turns produced source/translated captions and non-silent playback, then returned ready. Their actual sent first 300 ms matched the same processed microphone reference with correlation 1 and zero missing prefix. Both returned exact `where`; original-source head energy coverage was 1. The original waveform comparison stayed inconclusive under browser DSP. These are case-specific app-path no-clipping observations, not a physical-microphone or broad model guarantee. [Full safe native English Auto receipt](live-browser/layout-after-layout-onset-en-auto-1794578461715.json)

| Native case | Playback end → ready | Input end → ready | Ready → estimated reference speech | Ready → captured speech | App clipping / source first word |
| --- | --- | --- | --- | --- | --- |
| English Auto cold | 3018 ms | 7128 ms | 2763 ms | 2843 ms | Not clipped / exact `where` |
| English Auto warm | 3067 ms | 6107 ms | 13714 ms | 13794 ms | Not clipped / exact `where` |

Cold was the first utterance on fresh browser/audio/provider setup; warm reused that conversation and provider pair. The fixed native file had a five-second lead, not speech immediately upon first readiness. Source onset is estimated from packet duration/sample offset and retains message-delivery and threshold uncertainty. Auto's roughly three-second wait remains. Baseline's first English Auto wait was 3297 ms; these individual samples do not establish a general improvement.

End closed both sockets, the app track and the reference clone. Cost: two units. These two cells are retained for Part 3 because the subsequent application repair touches only Hold `release()` and its release flag; the Auto capture/routing/guard path is unchanged. A later change to that relevant path would invalidate these cells rather than silently reusing them.

### Alternating Auto: failure reproduced safely

The additional alternating case succeeded on English turn 1, then failed its expected-translation assertion on Arabic turn 2. The fixed WAV's third sample fell within the failure-wait interval, but the app probe recorded no further captured frames after the second utterance; the runner never accepted a third turn. No subsequent live case ran. [Full safe alternating Auto receipt](live-browser/layout-after-layout-six-auto-1794578562139.json)

| Turn | Direction | Playback end → ready | Input end → ready | Observation |
| --- | --- | --- | --- | --- |
| 1 | English → Arabic | 3034 ms | 6724 ms | Captions/audio, exact `where`, processed-reference head intact |
| 2 | Arabic → English | No accepted output | — | 11 captured/outbound packets; processed-reference head correlation 0.9934, zero missing prefix |

On Arabic turn 2, provider wire source text, translated text and nonzero audio arrived. The English-target socket identified its source as `fi`, while the Arabic-target socket identified `ar`. The English-target source first word was classified `other`. The app never displayed the expected Arabic-source/English-translation pair or played its translation. This is evidence of conflicting provider recognition/routing, not lost input. Audio and translated-text wire timing are aggregated across the sockets, and no semantic transcript was retained, so the receipt cannot establish the meaning or exact origin of the nonzero output.

Read-only source inspection confirms unsupported `fi` immediately calls `rejectAmbiguous()`, disables capture, stops playback and sets `ambiguous_direction`, whose UI offers the bilingual manual fallback. The receipt did **not** directly observe that recovery sheet: its `recoveryAction` sampled only the toolbar's Pause button. Therefore fallback rendering/timing is source-supported, not proven by this live receipt; an indefinite waiting claim would also be unsupported. Language validation was not weakened. No later microphone frames were recorded after the failed Arabic input, consistent with capture being stopped.

The failure path cleared test buffers/reference resources and closed the browser context/process before releasing its lease. It did not save per-handle End cleanup counts, so it does not prove the same explicit teardown counts as the two successful cases. Actual cost: two units; no retry. Alternating Auto recognition remains unresolved, while the safe rejection path is preserved.

### Spend and remaining evidence

At the end of Part 2, this sequence had consumed ten units; with four baseline units, LAYOUT spend was **14**, ledger **124/150**, with **26 remaining** and no active/reserved lease. All 124 entry records were hash-verified unchanged during the cap correction. The then-planned 32-unit run would have finished at 142/150; the additional failed setup attempt and current totals are recorded in Part 3 below. The failing alternating case is retained as a failure; it is not automatically scheduled again. Physical-phone shaping, physical microphone capture/acoustics and general translation reliability remain unverified.

## Part 3 native continuation — 13 November 2026

Worker `b75eba19-4348-405f-a1c6-13675ff80358` contains the reviewed Hold-release/first-packet repair. Auto capture, routing and guard behavior are unchanged, so the two successful native English Auto cells above remain applicable. The first remaining native case stopped safely on a fixture-scheduling failure. [Native English Hold attempt](live-browser/layout-after-layout-onset-en-hold-1794580904556.json)

| Cell in the first five-second attempt | Attempt/result | First 300 ms / returned source word |
| --- | --- | --- |
| English Hold cold | First ready arrived 5414 ms after microphone acquisition, after the fixed five-second source lead | Inconclusive: late fixture setup; zero app input frames/outbound packets; source word absent |
| English Hold warm | Not reached | Unverified |
| Arabic Hold cold/warm | Not started after stop-on-failure | Unverified |
| Arabic Auto cold/warm | Not started after stop-on-failure | Unverified |

Estimated reference speech began 329 ms before readiness. No Hold press occurred, so this attempt cannot establish a clipping defect or a successful near-onset capture. The runner preserved the measured waveform finding as insufficient audio and separately labelled app interpretation `late_fixture_setup`. It cleared test/reference resources and closed the browser context/process; explicit per-handle End counts were not recorded on this failure path. No retry or later provider case followed automatically.

The failed initial pair consumed two units, bringing LAYOUT spend at that stop to **16**, ledger **126/150**, with **24 remaining**, zero reserved entries and no lock. The failed receipt remains part of the evidence; the correction and replacement attempt below received separate explicit authorization.

The diagnosed fixture correction changes only the fixed input lead from five to 25 seconds; the application and production DSP are unchanged. A fake-clock fixture accepts the observed 5414 ms setup, schedules cold and warm Hold exactly 100 ms before their known samples, and still rejects late scheduling. Thirty focused harness tests, typecheck and targeted lint passed, followed by the full gate of 443 unit tests and 162 browser tests with four intentional skips, build, lint and typecheck. The 87 runtime hashes still matched Worker `b75eba19-4348-405f-a1c6-13675ff80358`, so no application redeployment was required. The separately authorized corrected sequence below consumed eight units. No automatic retry or extra alternating Auto case was authorized by this scheduling change.

### Completed native matrix

The corrected English Hold, Arabic Hold and Arabic Auto conversations each completed both turns on that Worker. Every cell returned the exact known source first word, produced source/translated captions and non-silent translated playback, and returned ready. No completion flag was observed. Actual sent first-300-ms PCM matched the continuous reference from the same processed microphone stream, with zero detected missing prefix in all eight cells, including the retained English Auto case. These are case-specific app-path observations; the first-word match does not establish complete translation correctness.

| Native cell | Fixed source lead | Processed-reference head correlation | Missing prefix | App-path verdict / source first word | Playback end → ready | Input end → ready |
| --- | --- | --- | --- | --- | --- | --- |
| English Hold cold | 25 s | 0.9966 | 0 ms | Not clipped / exact `where` | 367 ms | 4607 ms |
| English Hold warm | 25 s | 1 | 0 ms | Not clipped / exact `where` | 367 ms | 4967 ms |
| Arabic Hold cold | 25 s | 0.9932 | 0 ms | Not clipped / exact `فين` | 367 ms | 4207 ms |
| Arabic Hold warm | 25 s | 0.9933 | 0 ms | Not clipped / exact `فين` | 366 ms | 4706 ms |
| English Auto cold, retained | 5 s | 1 | 0 ms | Not clipped / exact `where` | 3018 ms | 7128 ms |
| English Auto warm, retained | 5 s | 1 | 0 ms | Not clipped / exact `where` | 3067 ms | 6107 ms |
| Arabic Auto cold | 25 s | 0.9930 | 0 ms | Not clipped / exact `فين` | 3038 ms | 7159 ms |
| Arabic Auto warm | 25 s | 1 | 0 ms | Not clipped / exact `فين` | 3337 ms | 6617 ms |

Safe receipts: [corrected English Hold](live-browser/layout-after-layout-onset-en-hold-1794581597495.json), [Arabic Hold](live-browser/layout-after-layout-onset-ar-hold-1794581674833.json), [Arabic Auto](live-browser/layout-after-layout-onset-ar-auto-1794581754667.json), and [retained English Auto](live-browser/layout-after-layout-onset-en-auto-1794578461715.json). The original-source raw waveform comparison remains inconclusive under production browser DSP in every cell; original-source head energy coverage was 1. The processed-reference result separates the app's gate/transport from that upstream processing and does not prove that browser processing preserves every feature of the original waveform.

| Native cell | Ready → estimated reference speech | Ready → captured speech | Press → estimated reference speech | Press → captured speech |
| --- | --- | --- | --- | --- |
| English Hold cold | 20167 ms | 20316 ms | 163 ms | 312 ms |
| English Hold warm | 16223 ms | 16283 ms | 232 ms | 292 ms |
| Arabic Hold cold | 22701 ms | 22771 ms | 130 ms | 200 ms |
| Arabic Hold warm | 16414 ms | 16483 ms | 125 ms | 194 ms |
| English Auto cold, retained | 2763 ms | 2843 ms | — | — |
| English Auto warm, retained | 13714 ms | 13794 ms | — | — |
| Arabic Auto cold | 22686 ms | 22716 ms | — | — |
| Arabic Auto warm | 13523 ms | 13583 ms | — | — |

All four Hold presses preceded the estimated processed-source onset. The native source schedule is anchored to microphone acquisition, while the reference estimates actual processed speech from packet timing and samples; this explains why the measured press interval differs from the scheduled 100 ms. Capture-enable dispatch took 1.4–1.8 ms, with an empty output queue, and is separate from the later first captured packet. These are software timestamps with packet/message-delivery uncertainty, not physical acoustic latency.

Cold means first utterance on a fresh browser/audio/provider setup, and warm means the next utterance in that conversation. Warm Hold renews the used provider direction but retains the microphone. The 25-second lead allowed approximately 20–23 seconds after first readiness before the cold source began; it does **not** establish immediate cold-context onset robustness. The retained five-second English Auto case began approximately 2.8 seconds after first readiness. Different lead lengths are explicit and are not a matched timing comparison. Neither native fake-microphone nor controlled-stream results establish real iOS/Android microphone behavior.

English Hold and Arabic Hold each closed all three sockets, their one app track and one reference clone. Arabic Auto closed both sockets, its one app track and one reference clone. All three reported zero pending microphone acquisitions. Their costs were three, three and two units respectively. Warm Arabic Auto's first DOM-caption-presence timestamps can observe the previous identical text before the new VAD turn clears it; they are not used as fresh-caption latency evidence. Its current wire source-word comparison, current non-silent playback and processed-reference onset result were observed separately.

Auto still waited 3018–3337 ms after playback across these same-language native cells. Successful Arabic Auto cold/warm recognition does not resolve the earlier alternating-language `fi`/`ar` conflict. That failure remains open; no further alternating Auto retry was made.

### Spend at the end of Part 3

LAYOUT has now consumed **24 credential units**, including the two-unit failed setup attempt: ledger **134/150**, **16 remaining**, with no reserved entries or active lease. Historical entries and receipts remain preserved. The final ten-turn alternating interruption check remains reserved for the last application deployment after Part 5, under a new explicit execution GO. If it consumes its ten-unit ceiling, the full 34-unit plan ends at **144/150**, leaving six units. No further live call followed this native sequence.

## Final ten-turn interruption check — 13 November 2026

The one explicitly authorized final run completed at **19:48:06 UTC** on `https://alo-next.d0deh7.workers.dev`, Worker `669625c2-749d-42da-93a9-6fd465c1dfcc`. Execution followed the final build/lint/typecheck/unit/browser gate and the accepted `layout-review-after-20261113T192845Z` visual coverage. The application source stayed frozen, and no competing builds, tests or captures ran during the live check. [Safe final receipt](live-browser/layout-final-layout-ten-interrupt-1794599286361.json)

Command: `node scripts/live-browser.mjs --live --case layout-ten-interrupt --url https://alo-next.d0deh7.workers.dev --evidence layout-final`. It ran once, exited successfully and made nine credential requests: the initial pair plus eight singleton replacements, **ten charged units**. No retries, extra provider preflights or counter resets occurred.

All ten alternating English/Arabic turns returned current source and translated captions with non-silent playback. Each used its own input/source socket, numbered 1–10; the probe recorded no foreign caption socket IDs. All nine deliberate presses occurred while 3–4 old playback nodes were active, accepted capture in **0.8–1.7 ms** and stopped old playback in **0.6–0.8 ms**. Every press observed an empty output queue before capture, cleared current captions and a hidden previous reader. These dispatch/queue timestamps meet the 150ms software target; they are not measurements of physical sound cessation or microphone onset.

| Turn / direction | Current source, translation, non-silent playback | Next interruption: stop / capture dispatch | First 300ms versus processed reference | Known source first word |
| --- | --- | --- | --- | --- |
| 1 English → Arabic | All observed | 0.7 / 1.7 ms | No detected clipping; head correlation 1 | Exact match |
| 2 Arabic → English | All observed | 0.8 / 1.1 ms | No detected clipping; 0.9938 | Exact match |
| 3 English → Arabic | All observed | 0.8 / 1.0 ms | No detected clipping; 0.9949 | Exact match |
| 4 Arabic → English | All observed | 0.6 / 0.8 ms | No detected clipping; 1 | Exact match |
| 5 English → Arabic | All observed | 0.6 / 0.9 ms | No detected clipping; 0.9949 | Exact match |
| 6 Arabic → English | All observed | 0.7 / 0.8 ms | No detected clipping; 0.9938 | Exact match |
| 7 English → Arabic | All observed | 0.7 / 0.9 ms | No detected clipping; 1 | Exact match |
| 8 Arabic → English | All observed | 0.6 / 0.8 ms | No detected clipping; 0.9938 | Exact match |
| 9 English → Arabic | All observed | 0.7 / 1.0 ms | No detected clipping; 0.9949 | Exact match |
| 10 Arabic → English | All observed | Natural drain: ready after 610 ms | **Inconclusive**; head correlation 0.2701 | Exact match |

The first nine outputs were deliberately interrupted after captions and playback began. They do not establish complete spoken responses, and their natural drain-to-ready times are intentionally absent. Turn ten drained naturally and returned ready **610 ms after playback ended**, **4590 ms after input ended**, meeting the one-second readiness target in this observation. No provider completion flag was observed. The quiet/late-output safeguards remain in place.

The controlled input plays each committed synthetic fixture once through a generated MediaStream returned by normal acquisition, followed by the real application capture gate, worklet, 16kHz resampler and Gemini transport. It bypasses browser microphone DSP and is distinct from the native matrix above. The generated sample begins only after the accepted press and interruption checks, with a 30ms generator lead. This proves the observed controlled interruption path, not speech arriving before a press, acoustic echo, immediate cold physical capture or native iOS/Android behavior.

Processed-reference comparison found zero detected missing prefix for turns 1–9. Turn ten's alignment anchor remained strong (0.9943) but its first-300ms head differed (0.2701), so the recorded verdict is **inconclusive**, despite a numerical missing-prefix estimate of zero and an exact returned first word. Original-source waveform comparison was inconclusive for turns 8–10; original-source head energy coverage was 1 for all ten. These metrics do not establish the cause of the difference or prove universal absence of clipping. The exact known-word checks also do not establish complete translation correctness. The separately recorded eight native onset cells retain their narrower evidence; this final controlled run is not a replacement for them.

End closed **10/10 provider sockets**, ended the app microphone track and reference clone, and reported **zero pending microphone acquisitions**. The generated input track ended, its AudioContext closed and active sources fell to zero. Bounded in-page comparison buffers were cleared; no raw PCM, ordinary captions, keys, screenshots or traces were saved. The receipt contains only fixed-fixture classifications, timings, metadata and cleanup counts.

Final LAYOUT spend is **34 credential units**, including the earlier failed cases. The ledger is **144/150**, with **six remaining**, **144 entries**, zero reserved entries and no lease lock. All **134 previously committed ledger entries were compared and remained unchanged**. No further live calls are planned or were made after this run. Alternating Auto's earlier language-recognition conflict, its roughly three-second natural wait and real-phone verification remain unresolved.
