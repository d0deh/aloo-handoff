# Alo redesign critique

Reviewed Home, the live-level fixture turn and the paused dock at 320, 375, 390 and 844 px, plus the font specimen and concept boards. The owner sketch remains the main composition reference. Native product interactions and physical-phone audio remain outside this review.

1. **The wordmark looked broken.** The first rendered A had stacked cutouts and the Arabic hamza sat outside the SVG viewBox. Redrew the counter as one shape and extended the viewBox around the Arabic form.
2. **The second language looked detached from its label.** In Arabic Home, English sat at one edge and its Arabic label jumped to the other. Kept both at the tile's writing start and isolated the label's direction.
3. **The install sheet moved outside the viewport.** Its whole box translated during opening. Kept the native modal bounds fixed and moved the inner content.
4. **The stopped dock resembled a generic prompt.** Its icon floated at one end between two facing labels. Centered the icon in the action, kept two readers' labels and added one bounded state change to the dock.
5. **Swap hid language names.** In landscape it crossed Urdu and English; at 320 px it touched the Mandarin label. Reserved a horizontal gap and padded the top tile in compact portrait.
6. **Landscape recovery could clip a full line of Arabic.** The expanded dock left less height than a single caption line. Reduced the landscape caption size within the prescribed range and fit the recovery controls on one row.
7. **English startup could still show Arabic.** The Polish capture showed this on a saved English visit. Resolve the locale and theme before the body paints and hold visible text until localized hydration. Keep a bounded fallback if JavaScript stalls.

## What remains weak

- Home still has two familiar rounded tiles. Linear's economy comes from tighter hierarchy across more complex data. Alo's large empty areas trade density for an easy two-language setup. The mode row and footer are the least distinctive pieces.
- The dock's pill and hairline recall the precision of Raycast. Recovery labels in two reading orientations require more space. Long messages on the shortest viewport have less room beside the four controls.
- The two voice colors give each person a stable identity. Arc's transitions can feel more continuous because it controls the native window. Alo animates the fields from tile geometry, while the interactive DOM changes immediately to preserve audio and hit testing.
- The transfer ends on observed audio graph output, or scheduled output when muted. Phone displays, native audio onset and the perceived crossing still need hands-on verification.
- At 844×390, the passcode and consent sheets can require scrolling to see all actions. The native dialog keeps the action and Back within reach by scrolling. A shorter landscape header would make them visible sooner.
- The 16 px favicon reads mainly as a cool disc with a warm rim. Both lenses read at 48 px.
- Noto is intentionally quiet. Readex has more personality but cannot carry the Urdu copy by itself. The mark and voice response carry the identity.

[Concepts and references](concepts/redesign/README.md) · [Type specimen](concepts/redesign/type-notes.md)


## Fresh FIX preview review — 13 November

The fresh deployed review found misleading first-turn invitations, frozen System theme, cropped Auto landscape captions and hidden landscape Back actions. Those defects mattered more than decorative polish; they now have regressions and deployed rechecks. The Start blend is bright in both themes. A live six-turn check also exposed stale pre-voice audio completing a later turn too early; that is an audio defect, not something visual polish can hide.

What still looks weak in the new captures: long caption viewports end in partial lines, paused Auto at320px needs scrolling even for a short sentence, landscape Home wastes width while Start wraps, and Debug repeats one-turn measurements. Its narrow disclosure marker can wrap alone. These are observed in the fresh [self-review](../qa/self-review.md), not inherited conclusions. Noto and rounded surfaces remain restrained; the product's personality still depends mostly on the two voice colors. Real-device typography and audio remain separate unfinished acceptance work.
