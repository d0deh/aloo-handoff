# Alo redesign concepts

The reviewer sketch defines Home and participant proportions. No owner picks were present. The three boards were generated with built-in ImageGen on 13 November 2026 and remain development references only.

- [Six conversation views](conversation-board.png). The dark speaking view gives the clearest voice-to-field relationship. Use its bright-to-quiet contrast with the sketch's full-width talk pills, actual reader rotation and clean dock. Light uses the same geometry and restrained near-white.
- [Six marks](icon-board.png). The bottom-right overlapping lenses read at small size and survive the maskable crop. The SVG redraw gives them an offset along the voice axis and a clear overlap. The full-width arcs and touching bars lose their distinctive shape under masking.
- [Four transfer frames](transfer-board.png). The second and third frames give the cue a source, direction and destination. At playback the remaining light belongs to the real output level. The illustrated glow is softened and the illustrated extra controls are omitted.

## Direction contract

Thesis. Two people, two distinct lights. Sound is the only source of motion after setup.

World. Layered neutral dark surfaces, warm and cool ownership, large readable captions, shallow hairlines and a compact tactile dock. Light mode uses the same arrangement.

Story. Choose both languages, start, speak, see the turn cross and read the response. Recovery keeps the same orientation and action location.

First viewport. Home centers two language tiles between its header and thumb-height Start. Conversation puts the talk pills at opposite outer edges, captions in the interior and four controls in the centre.

Form. seed: none (pinned). “Two voices, two lights.” Concepts refine proportion and the voice transfer.

Finish. unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Shipping artwork

The install PNGs, Apple icon, favicon and Open Graph PNG are raster exports of the shared SVG geometry in `scripts/brand-art.mjs` through `scripts/build-icons.mjs`. They contain the symbol only and use the dark tokens. The [48 px proof](brand-48px-proof.png) includes the maskable crop and the outlined bilingual mark. At 16 px the overlap detail is reduced.
