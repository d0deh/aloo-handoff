# Alo / ألو

## Two voices, two lights

Two people share one phone, usually held by one of them. Upright is the default; face-to-face is a remembered option for a table. Warm identifies the first person and cool the second. The listener reads the largest line. The structural [layout concept](docs/brand/concepts/layout/README.md) preserves the existing visual world.

The reviewer sketch set the proportions. The selected concept and its alternatives are in [the concept boards](docs/brand/concepts/redesign/README.md). Production uses CSS and SVG, with symbol-only install and social raster exports. The path-only wordmark uses shaped Readex Pro outlines with a redrawn A, shared weight and adjusted Arabic spacing. Both scripts stay upright.

## Tokens

Use `src/app/globals.css` for all design tokens. Dark is the built-in palette. System is the initial preference, with Dark and Light overrides in the Home theme sheet. The document sets its resolved theme before painting. Manifest, theme-color and exported icons use the dark palette.

| Token | Dark | Light |
| --- | --- | --- |
| Background | #0A0B0D | #F5F6F8 |
| Surface / raised surface | #131518 / #1B1E22 | #FFFFFF / #ECEEF1 |
| Hairline / strong hairline | White 8% / 14% | Black 9% / 16% |
| Text / muted | #F2F3F5 / #8B9099 | #0B0C0E / #5C626B |
| Danger | #FF5A5A | #CF2727 |
| Warm / cool | #FF7A3D / #3EC8FF | #BC3E0F / #056BA5 |
| On voice | #050607 | #FFFFFF |
| Start warm / cool / text | #FF7A3D / #3EC8FF / #050607 | #FF7A3D / #3EC8FF / #050607 |

The light danger and voice colors are darker than the proposal for AA on raised surfaces and filled controls. Start keeps the bright blend and near-black text in both themes, clearing 4.5:1 across sampled interior stops. Hairlines separate surfaces. Text, icons and visible focus rings identify controls.

Noto Sans and Noto Sans Arabic are self-hosted variable fonts under OFL. Readex Pro misses letters used in the Urdu copy. The [type specimen](docs/brand/concepts/redesign/type-notes.md) verifies the replacement on Arabic, English and Urdu. Use system fonts for Chinese, Hindi and Bengali. The five sizes are 13, 15, 18, 28 and 34–48 px. Use weights 400, 500 and 600. Arabic and Urdu use 1.7 running and 1.35 large-caption leading. Latin uses 1.5 and 1.15. Spacing follows 4 px steps. Radius is 24 px for large surfaces and 12 px for controls, with pill talk, Start and dock shapes. Touch targets are at least 48 px and talk pills are 72 px. The icon stroke is 1.75.

## Surfaces and states

- Home uses stacked language tiles on phones and the full width with two columns on wide/landscape screens. Tiles keep their own direction, seam swap, speaking mode and Start. Choosing the other language swaps the pair.
- Upright Conversation has five 48 px toolbar icons, an exchange thread and two 72 px bottom talk controls with native language names. Source is smaller above the large listener translation. Wide screens align each person's content with their control. Auto has one detected-language surface. History is held only in conversation memory and cleared on End.
- Translated playback opens a listener reading view, retained until a tap or the next press. Real text fits the available area up to 96 px using whole-word boundaries; only a token wider than the screen at the 24 px floor may break within a word; test long Arabic and English sentences, not just a short heading. Text remains selectable in the exchange thread and reader. Focused reader paging moves by complete line groups and clips in the same step; modified selection keys and existing selections retain native behavior. Hide the inert thread visually while the reader is shown, then restore it on dismissal. Scroll edges show complete line boxes.
- Face-to-face keeps each person's source and incoming translation in their own half, with one rotation on the far half. Icon-only central controls avoid an upside-down toolbar label; recovery messages orient to their respective readers. Paused, speaking-limit and empty-turn notices reserve a grid row beside the toolbar so retained captions stay visible; blocking recovery states use the same sheet component. In portrait blocking recovery, omit the obscured far visual language label while retaining its native region name and status; show both labels in the wide layout. Auto's manual switch shares the near bottom control row in every phase, with safe-bottom and side clearance. Wide table view uses the full width in two columns. Mute affects playback.
- Passcode, consent, language, theme and install use bounded native dialogs. On phones their surfaces span the viewport and attach to the bottom edge; explicitly override the native dialog maximum width so either writing direction has equal edges. Preserve focus, Escape, Back and offline cancellation. Legal and recovery routes use the same type and surfaces. Debug uses hairline rows and tabular numbers. One recorded turn opens its details and shows each timing once; comparison summaries appear only with multiple turns. The disclosure chevron keeps its own column.
- Use logical spacing and explicit local direction. Isolate mixed-script fragments with `bdi` and mirror only directional glyphs. Keep rotated captions selectable and clear of the controls, including bottom and side safe insets. Caption leading must win over general language styles; measure facing paragraph line boxes at natural leading when content or bounds change, because Arabic font ink can inflate scroll height. Preserve scroll position and update full-line clipping in the scroll event and resize callback before paint. Wide exchange paragraphs align to their own text height rather than stretching a short source border through a long translation. Real devices require separate verification.

## Motion and effects

Use 90, 220 and 640 ms and the two existing easing curves. Press feedback begins immediately; the active talk surface grows and fills in its voice colour. Home tiles move to the corresponding upright talk buttons. View switches retain the Speaker, talk-control and toolbar DOM nodes without recreating capture or provider sessions. The thread, face captions and listener render trees remount: temporary, inert real-text bridges carry visible captions between their positions and orientations for 220 ms, independently of the controls. These bridges have no IDs or accessibility links and are removed on completion, a new press/turn, Pause, End, another switch or unmount. Canonical text remains selectable after motion. Reduced motion creates no bridges and switches immediately. A sheet's inner contents rise inside its bounded dialog. Handle computed CSS seconds as well as milliseconds when reading motion tokens.

One RAF reads actual post-gate microphone and playback levels. The outer-edge radial field and pill bars follow those levels. The waiting cue contracts into a band and moves toward the listener until playback or cancellation. With mute enabled, scheduled playback ends the wait. Reduced motion keeps stepped stationary bars and a static transfer color. Capture, audio and controls never wait for animation.

Only the voice field and transfer, the Start blend and a 5% white top highlight carry light effects. Idle fields hold around 10% without pulsing. No purple, gradient text, glass blur, decorative shadows or loops, emoji icons, small uppercase labels, taglines or raster text.
