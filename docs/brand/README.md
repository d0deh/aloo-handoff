# Alo identity directions — original exploration

Historical record of the first three directions. M4 on 2026-11-13 replaced the font-derived wordmark and curved smile-like symbol with the hand-drawn two-voice geometry described in [the current direction](deploy-direction.md). The original SVG/PNG alternatives below remain unchanged. Current production `wordmarkViewBox` is `0 0 480 146`; the `0 0 270 116` geometry and outline provenance below describe the earlier iteration, not the current source.

Three SVG directions were drawn and rendered before production integration. `directions.svg` is the comparison source; `directions.png` is its inspected 1440×780 rendering, and `directions-screenshot.png` is the inspected Chromium screenshot of that SVG in a margin-free document. Each includes icons at an actual 48×48 pixels. Each separate direction and wordmark stays here so the owner can revisit the choice. The generated reference in `concepts/` supplied mood only; none of its pixels or lettering ships.

| Direction | Idea | Honest weakness |
|---|---|---|
| Call and answer — selected | Two voices curve toward a shared pause. | The isolated mark can read as a smile; it needs the name on unfamiliar surfaces. The pale answering stroke belongs on the blue icon background, not alone on white at small sizes. |
| Open doorway | Two open passages make room for the other. | Its angular glyphs feel institutional and make the Arabic word less fluid. The icon can suggest transport or navigation. |
| Common thread | A continuous path carries one voice into another. | The lighter, wider wordmark weakens at small sizes. The wave is familiar and less distinctive than the paired greeting. |

The selected direction combines the strongest 48px silhouette with an Arabic/Latin pair whose weight stays balanced. Both curved strokes have the same visual weight and stay separate: one person speaks, the other answers. The interface keeps its existing IBM Plex Sans/Arabic pairing. No tagline is added.

Selected production palette: primary `#2448A6`, ink `#152E54`, paper `#FFFFFF`, first speech surface `#EAF0FF`, second speech surface `#FFF3D6`, muted `#53617B`, border `#7888A6`, danger `#A12E36`. These are proposal records; production colors come only from `src/app/globals.css` tokens. The initial border proposal `#8292B0` was strengthened for control contrast before integration.

## Geometry and lettering

`scripts/brand-art.mjs` is the selected geometry source: `markPaths` at `0 0 512 512` and `wordmarkPaths` at `0 0 270 116`. Its exports contain no color or runtime font dependency. Render the paired wordmark as a whole; never reverse paths for RTL, stretch its aspect ratio, or split its two scripts.

The wordmark starts with the bundled, licensed IBM Plex Sans and IBM Plex Sans Arabic outlines. Arabic was shaped before outlining, retaining the separate hamza/alif on the right and the lam–waw join on the left. The Latin A has a custom lower, wider crossbar. The doorway version facets the outlines; the thread version uses lighter, expanded proportions. All wordmark SVG files contain paths, not SVG text or embedded raster images. The informational captions in the comparison boards remain ordinary SVG text.

The existing Next fontkit bundle was used only while constructing the outline source; no package was added. Font attribution and OFL are retained in `src/app/fonts/LICENSE.txt`. Production export uses the existing icon script and Sharp. This review inspected the rendered Arabic shapes and 48px icons; it does not replace the pending physical-phone Arabic rendering acceptance.

To regenerate a review PNG from its preserved SVG without changing geometry, pass that SVG to the repository's existing Sharp library. Rebuild production assets with `npm run assets` after CSS token changes.
