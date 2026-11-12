Rename note — 12 November 2026: the product is now Alo / ألو; this earlier review is retained as historical evidence.

# Overhaul direction

Purpose: two people sharing one phone face to face, with legible captions and unmistakable capture state.

Palette: paper #ffffff, ink #19342f, primary #08675e, mint #e9f4ef, blue #eef3fa; retain muted/line/danger tokens. Light only.
Type: self-host IBM Plex Sans and IBM Plex Sans Arabic, regular/semibold. Five sizes: 16, 20, 24, 32, 40. System script fallback for Chinese, Devanagari and Bengali.
Spacing: 4/8/12/16/24/32/48. One 12px radius. One SVG set with a 2px stroke.

Home: start-aligned name and locale switch; two generously sized language rows, swap between, mode choice, one Start button. No hero or cards.

Conversation (top half rotates as a whole):
```
outer edge: full-width talk control (rotated)
language + microphone symbol
large incoming caption / smaller own speech
-------------------------------
pause    replay    speaker    end
-------------------------------
large incoming caption / smaller own speech
language + microphone symbol
outer edge: full-width talk control
```
In DOM each panel places its talk button last; rotating the upper panel puts it at the top physical edge. Each panel uses only its own language. Captions scroll inside their area; controls never scroll out of reach.

Debug: provider choice followed by measurement summaries and compact utterance rows. Mobile uses vertical measurement groups rather than page-wide tables.

Concept critique: keep the generated composition and calm palette, discard its gradients, mixed-language subtitles and browser/device framing. Real HTML text only. Large translation typography is the sole visual emphasis.

Font source: https://github.com/IBM/plex (complete WOFF2 files, SIL OFL license included alongside fonts). No runtime font requests to Google/IBM.
