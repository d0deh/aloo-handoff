Method: initial sequential visual/detector review, later corroborated by an independent visual review; not simultaneous dual-agent assessment.
2026-11-12 · Impeccable critique of `src/app/page.tsx` and companion states. Initial spawn hit the thread limit; visual A was recorded before detector B. Later, `access_hardening` inspected all 17 images and DESIGN.md without reading this critique or its findings.
The two-facing-person conversation is specific to Alo. The entry screen and typeset-looking identity are still interchangeable with a form. The biggest opportunity is to carry the two-person structure from Home through recovery.
Keep: the translated line is unmistakably largest, participant colours are restrained, and rotated Arabic remains joined in these Chromium captures. These are not physical-phone or live-provider results.

| Nielsen heuristic | /4 | Finding |
|---|---:|---|
| System status | 3 | Turn cue is concentrated at the outer button. |
| Real-world match | 2 | Two people still look like two form fields. |
| Control and freedom | 3 | Recovery exists; its hierarchy is weak. |
| Consistency | 3 | Shell action alignment varies. |
| Error prevention | 3 | Provider availability blocks Start correctly. |
| Recognition | 2 | Centre controls require icon recognition. |
| Efficiency | 3 | Short path, except installation. |
| Minimalism | 3 | Debug and consent need grouping. |
| Error recovery | 2 | Small recovery action among dead controls. |
| Help | 2 | Install steps open below the viewport. |
| Total | 26/40 | Readable and functional; not yet distinctive. |

1. **P2 · Lettering:** the wordmark still reads as bold IBM Plex. Draw shared endings, weight and rhythm across both scripts; place the mark with intent. [Before](../qa/design-pass/before/home-ar.png) · `shape/typeset`.
2. **P2 · Symbol:** the two curves read as a smile. Make two separate voices legible at 48 px; no extra explanation. [Before](../qa/design-pass/before/offline-ar.png) · `shape`.
3. **P1 · Home:** coloured selects are still stacked form fields with detached labels. Make each person a coherent surface that previews their conversation half. [Before](../qa/design-pass/before/home-ar.png) · `layout`.
4. **P2 · Empty conversation:** repeated processing paragraphs occupy the future translation area. Keep required disclosure subordinate and reserve the centre for speech. [Before](../qa/design-pass/before/conversation-ready-ar.png) · `distill`.
5. **P1 · Turn ownership:** header mic, waveform, level bars and edge strokes repeat one state, yet the far participant still relies on the outer Hold bar. Consolidate one decisive participant cue; preserve large translation and equal near/far comfort. [Listening](../qa/design-pass/before/conversation-listening-ar.png), [translated](../qa/design-pass/before/conversation-translated-ar.png) · `polish`.
6. **P1 · Centre strip:** four equal icons feel leftover; Resume becomes a tiny triangle between inactive tools. Give pause/resume a clear named anchor and separate End. [Paused](../qa/design-pass/before/conversation-paused-ar.png), [idle](../qa/design-pass/before/conversation-idle-paused-en.png) · `layout/clarify`.
7. **P2 · Entry rhythm:** access and consent float in loose vertical space; consent is one dense paragraph. Align a consistent task column and group short factual sentences without dropping disclosures. After the hourly limit, stop promoting an immediately active Continue action. [Passcode](../qa/design-pass/before/passcode-ar.png), [consent](../qa/design-pass/before/consent-ar.png), [access limit](../qa/design-pass/before/access-limit-ar.png) · `typeset/harden`.
8. **P1 · Installation:** useful steps fall below the 812 px viewport while Start stays above. Open a bounded, visible instruction panel, move focus to it, and retain an obvious return. [Before](../qa/design-pass/before/install-ar.png) · `onboard/layout`.
9. **P1 · Recovery:** unavailable-provider action merges into validation; daily-limit Home is buried among dead controls; 404 gives both languages equal weight and offline has an inconsistent square icon. Use one strong state/action group and retain each essential error. [Provider](../qa/design-pass/before/provider-unconfigured-ar.png), [daily limit](../qa/design-pass/before/daily-limit-ar.png), [connection](../qa/design-pass/before/conversation-error-ar.png), [offline](../qa/design-pass/before/offline-ar.png), [404](../qa/design-pass/before/not-found.png) · `harden/polish`.
10. **P2 · Debug:** aggregate and per-turn metrics repeat at equal prominence; disabled utilities lead the empty state. Keep one summary and subordinate detail; make the empty-state route Home clear. [Populated](../qa/design-pass/before/debug-ar.png), [empty](../qa/design-pass/before/debug-empty-ar.png) · `distill`.

First-time and across-phone readers face the main risks: icon recall, weak turn cues and installation below the fold. Translation is the emotional peak; errors are the valley. No decision requires over four options, but installation leaves two tasks visible together.
Evidence: [before manifest](../qa/design-pass/before/manifest.json), 17 individually inspected images; five fixture capture scenarios passed. CLI `detect --json src/app`: `[]`, exit 0. The later independent review corroborated identity, Home, install and recovery weaknesses, and added redundant live cues, active limit-submit and icon-shape inconsistency. Live overlay omitted by owner instruction; no ignore file; target slug `src-app-page-tsx`.
Questions skipped: the owner explicitly required an unattended run and fixing all ten. No design changes were made for this critique.
