# Integrated Part 4 source review

Reviewed actual main diff over `ca5b0a0`, read-only. Root owns the concurrent build/browser gate.

Material finding: new paused face-to-face Auto manual control is positioned at `bottom: var(--s2)` while its neighbouring 72 px indicator is in the safe-area-padded grid. At a 34 px bottom safe inset the manual target reaches 26 px into that protected band; the wide rule pins it at zero. Reserve the safe bottom in those offsets and test safe right/bottom geometry. Sent to root; no code edited here. Rendered confirmation/recheck is pending the gate boundary.

Reviewed without a new material finding: React hook ordering (no added hooks), Part 2 Hold interruption predicate and listener focus code preserved, native participant language/direction and polite live status preserved, native keyboard-operable details disclosure with decorative SVG, retained Home language description/accessibility labels, conditional omission only of identical interface subtitle, and unchanged 48/72 px minimum tokens.

Impeccable source detector ran with process-local `IMPECCABLE_HOME=C:/Users/Admin/Desktop/tarjimak/.impeccable/runtime`; existing project `telemetry:false` confirmed. Command: `.agents/skills/impeccable/scripts/impeccable.cmd detect src/app --json`. Exit 0, result `[]`, saved in `impeccable-source.json`. No context/setup rerun, Live server, overlay, browser, build or provider call. Empty source-detector results do not establish rendered quality or real-device safety.
