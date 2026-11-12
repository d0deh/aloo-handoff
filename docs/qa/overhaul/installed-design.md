Rename note — 12 November 2026: the product is now Alo / ألو; this earlier review is retained as historical evidence.

# Installed-app design direction

Concept: `installed-concept.png`, generated with the built-in image tool before implementation, using the prompt below. It is reference only; no generated raster is shipped as UI.

Prompt: Create a restrained design concept sheet for Tarjimak, a shared-phone speech translation web app for two people standing face to face. Flat vector aesthetic, paper, deep teal, mint and ink tokens only. One text-free app icon with two opposed rounded speech panels and an open central passage; show spare install/offline mobile layouts with real share/add icons and one main action. No gradients, shadows, microphone or letters. Final icon will be hand-drawn SVG and UI text real HTML.

Direction: two speech panels face each other across a clear gap, matching the conversation's two-person layout. Preserve the established IBM Plex typography, paper/teal palette and open layout. Installation instructions are two steps; offline recovery is one action.

Critique: remove the concept's texture, browser/device frames, slightly blended colors and pill-like button silhouette. The final SVG is flat, text-free and geometric, with opposing tails and one strong teal field. The operating system supplies its own icon mask; do not pre-round or add a shadow. Both icon colors and launch metadata come from globals.css via the export script.

Exports: `node scripts/build-icons.mjs` writes public/icon.svg, icon-192.png, icon-512.png, icon-maskable.svg, icon-maskable-512.png, apple-touch-icon.png, favicon.ico and opengraph.png, plus generated theme metadata. The script uses sharp already supplied by Next.js; no package was added. The maskable mark remains within the centered 40%-radius safe circle. The favicon includes 16 and 32 px PNG frames.

Visual inspection: generated concept, final 512px mark and 1200x630 Open Graph export inspected. The opposing panels remain distinct at small sizes; exported art has no baked text. Unit tests verify dimensions, full opacity, mask-safe pixels, actual ICO directory sizes, required manifest fields and CSS-token provenance. These are manifest/asset prerequisites, not proof of a phone install prompt or physical-device rendering.

Visual review: all 16 install-home/install-instructions/inapp-browser/offline screenshots opened individually (ar/en, 375x812/1280x800). Start stays above fold; instructions may scroll; no horizontal overflow. Chromium CDP manifest/installability errors empty. Physical phone checks pending.
