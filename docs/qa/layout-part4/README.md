# Layout Part 4 evidence

All 66 fresh final screenshots were visually reviewed after the successful five-check gate: build, lint, typecheck, 443 unit tests in 43 files, and 208 browser tests (4 opt-in skips). No new material visual findings were found.

- `final-main/`: 66 original PNGs: 4 Debug, 48 layout/Home, 6 safe-area, 8 Auto recovery.
- `review/`: ten derived contact sheets, an image catalog, and the explicit review result. All narrow Debug and safe-area originals were also inspected full size.
- `scratch/`: 76 earlier before/after originals, kept separate with their actual scratch provenance. They are not final main captures.
- `pre-caption-fix-main/`: 2 actual failed 320px inset captures, sanitized diagnosis, and original source hashes. Full traces remain local and are not included.
- `source-review/`: independent source audit and empty detector result. This supplements the visual review; it does not establish rendered correctness.

The 66 final image hashes and all 96 frozen runtime/test/config hashes matched during packaging. The freeze remains `2026-11-13T15:22:48.452471+00:00`; the supplemental pre-gate test hash retains its explicit earlier provenance. Final production BUILD_ID: `W7ef0BZcvjNQqgsK4NgYx`. See `final-main-manifest.json`, `scratch-manifest.json`, and `package-files.json` for paths and SHA-256 values.

Debug scratch captures have no historical capture-time source-hash manifest; no later draft is presented as such proof. Auto scratch capture hashes remain distinct from its later rebased patch hashes. Local production fixtures establish these UI states only, not physical iOS/Android rendering, live-provider correctness, or deployed browser behavior.

144 original PNGs are included (66 final + 76 scratch + 2 failures), plus ten derivative contact sheets. No trace ZIPs or raw protocol/audio payloads are included.

`final-gate.log` is a copy with trailing whitespace normalized. The unchanged raw log remains local at `work/layout-part4-package/collected-20261113T153019Z/final-gate.log`, SHA-256 `2d32231b59f199d534a80d12f4d29169cb7c4371c48a750cbd4ae5b09374bb07`. The distributable SHA-256 is `4e30d46335ffd7645a4b020358d684d2703ab76a5af2c741e6e52eb80b1ef505`; both are explicitly recorded in `final-main-manifest.json`. No gate was rerun for this formatting-only adjustment.
