# Upright layout evidence

These are production-build Chromium fixtures. They use synthetic captions and microphone/playback input, with external provider traffic blocked. They do not establish physical-phone acoustics, Safari behavior or translation quality.

The captures cover upright Home and listener text at 320×568, 375×812, 844×390 and 1280×800; Arabic and English; both detected Auto directions; held view changes; memory-only history; recovery sheets; and oversized keyboard scrolling. The later Part 5 review supplies the complete locale/theme/view/state matrix on the deployed preview.

`before-far-half/` preserves twelve reproductions of a clipping regression: long far-half text could disappear because transformed screen coordinates were used as local clip insets. The matching `far-half-*` captures verify local scroll coordinates at the top, middle and end of Arabic and English captions in portrait and landscape. Inspect the far half from its reader's edge; the original screenshot keeps its actual 180-degree orientation.

The listener text remains real, selectable text. The focusable reading region supports PageDown, Space and Escape; the underlying thread is inert while covered. End removes the active conversation and its text. Controls retain their DOM nodes when switching views; transient real-text bridges animate captions between the different render trees and are removed on new input or teardown.

`manifest.json` records image and source hashes. Its base revision precedes the commit containing this evidence; the hashes identify the actual captured source.
