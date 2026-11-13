# Portrait modal alignment repair

The Access, Consent and Install sheets were 32px narrower than the viewport, anchored left in English and right in Arabic. The existing phone rule set full width and zero margins but left the native dialog maximum width in force. One shared `max-inline-size:100%` declaration removes that clamp for widths up to 600px.

The four new regression cases cover all three surfaces in Arabic and English at 320×568 and 375×812. Every case failed before the CSS change. Afterward, all 12 focused browser cases passed: the four new cases, two existing landscape Access/Consent checks, and six existing Install focus/Escape checks. Each new dialog measured left 0, right equal to viewport width and bottom equal to viewport height, without document overflow; all buttons were contained and at least 48px high. Scoped ESLint and diff checks passed.

The 16 included originals were separately opened and visually inspected: four actual failure examples and 12 repaired states. The new phone sheets meet both edges; Arabic is joined, text and buttons remain visible, and input focus rings fit. Existing landscape screenshots were also reviewed and remain centered. These are fixture-only local development captures, not the final production matrix or physical-phone verification. The shared dev server used fixture credentials and blocked external network traffic.

`validation.json` retains sanitized geometry and test counts. `catalog.json` maps copied originals to local provenance and SHA256. Source snapshots have `.txt` extensions. Raw reports, failure traces and contexts remain local under `work/layout-modal-fix`; they are intentionally excluded. No provider calls were made.
