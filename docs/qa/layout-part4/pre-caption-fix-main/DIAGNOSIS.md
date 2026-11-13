# Actual main failures before the caption repair

These two 320px captures show the earlier production-fixture failures with nonzero safe insets. They are separate from both scratch comparisons and final-main captures.

The short English translation was vertically cropped. A follow-up Arabic-UI diagnostic measured caption clientHeight 94, scrollHeight 102 and two 51px lines; the expected top boundary was at least 83px, while the text top was 75.953125px. This diagnostic describes the Arabic case only, not a new measurement of both screenshots.

The general English line-height rule overrode the intended 1.15 caption leading. The repair restores that leading with scoped specificity and classifies overflow from structural space, restoring scrollTop after measurement. Final safe-area originals and the fresh gate cover the repaired state, narrow shrink/grow, and rotated long-text scrolling.

Full trace ZIPs, raw error contexts and diagnostic logs remain local under work/layout-safe-area/failures-inset-320. No trace ZIP or raw protocol/audio payload is distributed here. Original source hashes and image hashes are preserved in the adjacent manifests.
