# Aloo / ألوو

## Two voices, two fills

Two people share one phone, usually held by one of them. Upright is the default; face-to-face is a remembered option for a table. Warm identifies the first person and cool the second. The listener reads the largest line. The structural [layout concept](docs/brand/concepts/layout/README.md) shows the earlier layout direction.

The two half discs mark the two voices. Aloo / ألوو is live text beside the SVG mark; install and share images use the symbol.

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
| Solid voice fills / on fill | #FF7A3D / #3EC8FF / #0A0B0D | #FF7A3D / #3EC8FF / #0A0B0D |

Start uses `--text` on `--bg` in reverse: a solid text-color fill and background-color lettering. Hairlines and focus rings identify controls.

IBM Plex Sans and IBM Plex Sans Arabic are self-hosted in 400/500/600 under OFL. Chinese, Hindi and Bengali keep system fonts. Type tokens are 14, 16, 19 and 28 px plus fluid captions. Arabic and Urdu use 1.7 running and 1.35 large-caption leading; Latin uses 1.5 and 1.15. Spacing follows 4 px steps; large and small radii are 24 and 12 px. Talk controls are 88 px, with a 72 px floor for narrow phones. Other touch targets are at least 48 px.

## Surfaces and states

- Home uses stacked language tiles on phones and the full width with two columns on wide/landscape screens. Tiles keep their own direction, seam swap and Start. Provider, Tap/Auto, Arabic voice and timing live on `/settings`, reached by the Home header's settings control; it uses the same hairline segmented rows as Debug and ends with the version. Choosing the other language swaps the pair.
- Upright Conversation has five 48 px toolbar icons, an exchange thread and two solid bottom talk controls with native language names. Source is smaller above the large listener translation; a localized Listening line fills its place until the first words arrive. Each caption uses its own language and direction. Wide screens align each person's content with their control. Auto has one detected-language surface. History is held only in conversation memory and cleared on End.
- Translated playback opens a listener reading view, retained until a tap or the next press. Real text fits the available area up to 96 px using whole-word boundaries; only a token wider than the screen at the 24 px floor may break within a word; test long Arabic and English sentences, not just a short heading. Text remains selectable in the exchange thread and reader. Focused reader paging moves by complete line groups and clips in the same step; modified selection keys and existing selections retain native behavior. Hide the inert thread visually while the reader is shown, then restore it on dismissal. Scroll edges show complete line boxes.
- Face-to-face keeps each person's source and incoming translation in their own half, with one rotation on the far half. Icon-only central controls avoid an upside-down toolbar label; recovery messages orient to their respective readers. Paused, speaking-limit and empty-turn notices reserve a grid row beside the toolbar so retained captions stay visible; blocking recovery states use the same sheet component. In portrait blocking recovery, omit the obscured far visual language label while retaining its native region name and status; show both labels in the wide layout. Auto's manual switch shares the near bottom control row in every phase, with safe-bottom and side clearance. Wide table view uses the full width in two columns. Mute affects playback.
- Passcode, consent, language, theme and install use bounded native dialogs. On phones their surfaces span the viewport and attach to the bottom edge; explicitly override the native dialog maximum width so either writing direction has equal edges. Preserve focus, Escape, Back and offline cancellation. Legal and recovery routes use the same type and surfaces. Debug uses hairline rows and tabular numbers. One recorded turn opens its details and shows each timing once; comparison summaries appear only with multiple turns. The disclosure chevron keeps its own column.
- Use logical spacing and explicit local direction. Isolate mixed-script fragments with `bdi` and mirror only directional glyphs. Keep rotated captions selectable and clear of the controls, including bottom and side safe insets. Caption leading must win over general language styles; measure facing paragraph line boxes at natural leading when content or bounds change, because Arabic font ink can inflate scroll height. Preserve scroll position and update full-line clipping in the scroll event and resize callback before paint. Wide exchange paragraphs align to their own text height rather than stretching a short source border through a long translation. Real devices require separate verification.

## Motion and effects

Use 90, 220 and 640 ms and the two existing easing curves. Press feedback begins immediately; an outline ring marks listening on the already filled talk control. Home tiles move to the corresponding upright talk buttons. View switches retain the Speaker, talk-control and toolbar DOM nodes without recreating capture or provider sessions. The thread, face captions and listener render trees remount: temporary, inert real-text bridges carry visible captions between their positions and orientations for 220 ms, independently of the controls. These bridges have no IDs or accessibility links and are removed on completion, a new press/turn, Pause, End, another switch or unmount. Canonical text remains selectable after motion. Reduced motion creates no bridges and switches immediately. A sheet's inner contents rise inside its bounded dialog. Handle computed CSS seconds as well as milliseconds when reading motion tokens.

One RAF reads actual post-gate microphone and playback levels. The outer-edge radial field and pill bars follow those levels. The waiting cue contracts into a band and moves toward the listener until playback or cancellation. With mute enabled, scheduled playback ends the wait. Reduced motion keeps stepped stationary bars and a static transfer color. Capture, audio and controls never wait for animation.

The voice field follows real levels and stays off at rest. The transfer and a 5% white top highlight carry light effects. No purple, gradient text, glass blur, decorative shadows or loops, emoji icons, small uppercase labels, taglines or raster text.
