# Alo redesign critique — LAYOUT, 13 November 2026

Upright gives a person holding the phone more room for the current translation and retains an in-memory thread. Face-to-face remains one tap away. Wide Home and one-turn Debug use space more carefully. [Part 4](../qa/layout-part4/README.md).

The final preview is Worker `669625c2-749d-42da-93a9-6fd465c1dfcc`. All five checks passed: build, lint, typecheck, 456 unit tests and 264 browser tests; four opt-in recordings were skipped. Public checks passed. Run `192845` passed all 78 deployed fixture cases and validated 4,438 fresh originals. Review covered 1,043 images through 533 new native segments/138 sheets; 3,395 exact-byte recaptures inherit the named `165328` review. No new material visual defect was observed. [Final review and receipts](../qa/layout-review-after/README.md).

The major repairs are concrete:

- **Broken:** Auto's dock and insets covered text; controls now reserve their space. [Before](../qa/layout-auto-dock/before/deployed/ar-ar-320-0-before.png), [focused after](../qa/layout-auto-dock/after/ar-ar-320-speaking-b.png).
- **Confusing:** ordinary words split and nonblocking notices hid captions; word fitting and a reserved notice row preserve reading. [Word repair](../qa/layout-listener-fix/README.md), [notice after](../qa/layout-notices/upright-hold-320-limit.png).
- **Broken/untidy:** scrolled or resized readers showed sliced edges or a history rule underneath. Synchronous clipping, immediate focused paging and hidden underlying history repair these; the final matching-source review confirmed complete visible line edges. [Reader evidence](../qa/layout-reader-edges/README.md), [final narrow reader](../qa/layout-review-after/matrix/upright-ar-ar-en-320x568-dark/layout-listener-oversized-scrolled-fresh-ar.jpg).
- **Untidy:** portrait dialogs left a 32px side gap; the common modal now meets both edges. [Before](../qa/layout-modal-fix/before/install-ar-320.png), [after](../qa/layout-modal-fix/after/install-ar-320.png).
- **Broken:** rapid released Holds could keep listening because a previous ready effect erased a newer gesture owner. Synchronous ownership cleanup and four input/layout regressions repair the race; both final hostile journeys passed. [Before](../qa/layout-rapid-taps/before/deployed-upright.png), [focused after](../qa/layout-rapid-taps/after/rapid-pointer-upright.png).

The `181102` review found the reader defects and remains preserved as before evidence. Run `185426` failed two hostile journeys despite 4,352 passing matrix captures; it was not a successful full review. Neither result is relabelled as the final `192845` pass. [Reader-before review](../qa/layout-review-reader-before/README.md), [rapid-release diagnosis](../qa/layout-rapid-taps/README.md).

Five residual candidates, ranked by current evidence:

1. **High — alternating Auto recognition failure.** Arabic after English received conflicting provider language labels despite intact sent input, and no accepted translation. Manual Hold remains the recovery; successful same-language Arabic cases do not close this. [Live evidence](../layout-live.md).
2. **Medium — Auto pacing.** Native cases took 3.018–3.337 seconds after playback to become ready. A deliberate Hold press permits a different safety boundary; Auto does not share its sub-second pacing.
3. **Medium tradeoff — Hold connection renewal.** Reusing a direction needs a fresh credential/session to isolate late old output. The final ten-turn check used ten charged units and passed all nine deliberate interruptions; setup latency and per-turn cost remain.
4. **Low tradeoff — reading density.** Long facing replies at 320px require scrolling at the 24px floor; short wide exchanges can look sparse. This is distinct from sliced lines. Preserve legibility rather than add filler labels.
5. **Acceptance gap — onset and physical phones.** Final turn ten's first-300ms comparison was inconclusive (0.2701), despite its exact first word. iOS Safari/Android Chrome, native installation, acoustics and immediate cold onset remain unverified. Desktop fixtures and the 25-second native source lead do not establish them.

The final live run returned captions and non-silent playback for all ten turns. Nine deliberate interruptions stopped old playback in 0.6–0.8ms and reopened capture in 0.8–1.7ms; only turn ten drained naturally, becoming ready after 610ms. These are software timestamps, not acoustic measurements or complete-response evidence for interrupted turns. All ten sockets and capture/generator resources closed; the ledger ended at 144/150. [Final live result and limits](../layout-live.md#final-ten-turn-interruption-check--13-november-2026). Local fixtures, newly inspected pixels, inherited exact bytes, provider behavior and real phones remain separate evidence scopes.

Warm/cool voices and restrained typography support the two-person task, but Home tiles and the mode row remain conventional. Linear's precision is useful for density, not a reason to shrink captions; Arc's continuity is a useful control reference. More decoration would not resolve provider, pacing or device limits.

[Concepts and references](concepts/redesign/README.md) · [Type specimen](concepts/redesign/type-notes.md)
