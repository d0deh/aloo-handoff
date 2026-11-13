# Reader edge and recovery evidence

This focused repair follows the real findings in the preserved [deployed reader-before review](../layout-review-reader-before/). The two evidence sets below are local, network-blocked browser fixtures. They do not establish provider quality, physical iOS/Android behavior or final deployed acceptance.

- [Recovery and timing evidence](recovery/README.md): the rotated no-signal viewport retained stale clipping until another frame; native PageDown could keep moving after a position reset. Includes genuine before controls, timing geometry, four final recovery captures and source hashes.
- [Listener edge evidence](listener/README.md): independent English/Arabic scrolling, hidden history, selection, dismissal and readable-size regressions across four viewports, with inspected captures.

The repair clips after recovery layout changes and reader fitting, keeps focused keyboard paging and clipping in the same paint, and hides the inert history while the reader is visible. Native wheel/touch scrolling, selection extension, modifier shortcuts, Escape and tap dismissal remain available. No interface copy, target size or caption font floor was removed or reduced.

Copied source snapshots end in `.txt`; raw bytes and SHA-256 mappings are preserved. Raw traces, credentials and ordinary transcripts are excluded. Final production checks, deployment, fresh matrix inspection and live acceptance are recorded separately by the parent run.
