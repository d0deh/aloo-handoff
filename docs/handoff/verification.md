# What has been verified

Aloo 1.2 can be built and exercised from the published source using a simulated microphone and translation responses. Earlier milestones also ran a small number of real provider sessions with controlled speech. The remaining product question is how well two people understand each other on an actual phone, in their own voices, on speaker.

## Handoff checks · 2 December 2026

The original private repository exposed four branches. Its `redesign` head and the desktop checkout both resolved to `35a623ae671f2bfba1da60303963e6bae661b6d2`. The deployed preview's public Settings page returned HTTP 200 and rendered **1.2 · 35a623a**. These were read-only public page requests. The historical `alo-test` homepage also returned 200. [Preview build identifier](https://alo-next.d0deh7.workers.dev/settings) · [Source revision map](source-map.md#revision-map)

| Check on the handoff application | Result |
| --- | --- |
| Clean dependency install | `npm ci` installed the locked packages in a new checkout with no copied environment file. Windows, Node 24.12.0, npm 11.6.2. |
| Production build | `npm run build` passed, including regeneration of the PWA assets. |
| ESLint | Exit 0, zero errors. Three existing unused-variable warnings in the historical research replay script. [File](../../research_notes/alo-repo-audit/claude-independent/harness/replay.mjs) |
| TypeScript | App and Cloudflare configurations passed. |
| Unit and integration | 589 tests passed across 55 files. |
| Browser suite | 286 passed, four opt-in baseline/recording cases skipped, zero failures. The full standard Chromium run took 12.2 minutes with one worker, test-only credentials and blocked provider traffic. |
| Provider protocol fixtures | Six synthetic directional sessions completed, two on the GPT translation adapter and four on Gemini. All six produced caption and audio events. The numbers in this receipt come from simulated transports. [Protocol receipt](../fixture-check-2026-12-02.md) |
| Screen tour | Seven 1.2 screenshots from controlled browser journeys document Home, upright and face-to-face views, source speech, listener, thread and Settings. The inputs and replies are scripted. [Screen tour](design.md) |
| Historical evidence tooling | Ten recovered evidence-verifier regression tests passed. The source manifest records byte-level hashes for 31 additional originals. A separate provenance record describes the two account-specific attachment links replaced in the historical research brief. [Archive map](archive-map.md) · [Research brief provenance](archive/research-brief/README.md) |

No paid provider call or deployment was made for this handoff. The steps in the [runbook](run-and-operate.md) reproduce the app checks. The build code on a fresh clone reflects its own Git head, including later handoff documentation.

## What the earlier experiments show

| Question | Evidence and scope |
| --- | --- |
| Did Gemini return speech in both directions? | Earlier browser checks used controlled English and Arabic inputs. The November 17 version 1.0 record reports three completed synthetic turns with source captions, translations and non-silent playback. A single fixed-versus-adaptive English-to-Arabic comparison finished within 25 ms of one another. That sample cannot establish a general speed improvement. [Release journal](../run-report.md) · [Browser receipts](../live-browser) |
| Does the Arabic sound Saudi? | Fixed prompts compared wording across generations. The November 17 GPT Voice run produced the expected Riyadh vocabulary on six scripted checks. Accent, naturalness, longer answers and real-speaker comprehension require a listener. The optional Saudi speech path can add delay and can fall back when quota is exhausted. [Arabic register experiments](../polish-dialect.md) · [Sound failures and fallback](../sound-check.md) |
| Did GPT Voice handle both sides? | An early live test got the expected output script on ten turns but attributed none to the correct side. After the script-based attribution change, the 1.0 run reported correct-side complete captions on 14/14 scripted turns, a confirmed close and 102 billed seconds. These figures apply to the recorded language pair and run. GPT Voice uses a different API from the six-language GPT translation adapter. [Earlier GPT Voice test](../gptlive-test.md) · [Later version 1.0 result](../run-report.md) |
| Does the layout survive narrow screens, Arabic and rotation? | The November 13 final layout review captured 4,438 images from 32 general cases, 32 Auto cases and 14 interaction journeys. These belong to an earlier design. The 1.2 screen tour shows the later colors and typography. [Original matrix](../qa/layout-review-after/README.md) · [1.2 screens](design.md) |
| Is it an installable mobile app? | The repo includes a manifest, icons, fonts, an offline shell and worker update behavior. Browser fixtures exercise install guidance and offline behavior. The native-distribution document is a proposal. [PWA sources](../../public) · [Physical-device record](../qa/real-device-status.md) · [Native plan](../native-plan.md) |

## Known gaps and conflicting historical records

- **Phones and people.** Physical iPhone Safari and Android Chrome checks remain open for permission prompts, cut-off first words, loudness, echo after playback, incoming calls, background/foreground, wake lock, safe areas, install and restart. Real speakers are needed to judge dialect and comprehension across the advertised language pairs. [Acceptance record](../acceptance.md)
- **Live limits.** The GPT Voice app has a five-minute client cutoff and a scheduled server close on Cloudflare. The records confirm a client-ended live call. They do not demonstrate an abandoned, billable call being closed at exactly five minutes by the deployed server. The server's retry path and clean-up changes have local coverage. [GPT Voice limits and close evidence](../gptlive-test.md)
- **Budget accounting.** The November 17 release journal describes the Gemini test ledger moving from 174 to 180. The file actually shipped at 1.2 records 178 used, 178 entries, and a cap of 180. Both records are preserved. Reconcile them against the original operator's records before any future live-test budget decision. [Checked-in ledger](../live-fix-budget.json) · [Release journal](../run-report.md)
- **Research counts.** The independent research write-up says 198 synthetic replays. The saved input contains 99 cases across three noise conditions and the results contain 1,584 case-policy combinations. The [research provenance](archive/research-brief/README.md) explains the units and preserves the source data.
- **Older labels.** Early documents use Tarjimak, Alo, Hold and GPT-Live. Version 1.2 displays Aloo, Tap and GPT Voice, and places provider, speaking mode and Arabic voice controls in Settings. Some retained text still refers to Measurements or to earlier defaults. [Current Settings UI](../../src/app/settings/page.tsx) · [Historical engineering README](../../DEVELOPMENT-NOTES.md)
- **Laptop coverage.** The synchronized branches, the current desktop source, the hosted build identifier and the local operations archive were available to inspect. Work held only on another machine has no verifiable snapshot here. [Archive coverage](archive-map.md)
