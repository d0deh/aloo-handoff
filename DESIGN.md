# Aloo / ألوو

## Two voices, two fills

Two people share one phone, usually held by one of them. Upright is the default; face-to-face is a remembered option for a table. Calm color: each person owns a soft tint of their own colour, gold for the first person and sky blue for the second. The tint marks their language field, talk control and the translation card they read. Their full colour appears only while they talk, and a thin voice line above the active talk control follows the real level. The listener reads the largest line. The structural [layout concept](docs/brand/concepts/layout/README.md) shows the earlier layout direction.

The two half discs mark the two voices. Aloo / ألوو is live text beside the SVG mark; install and share images use the symbol.

## Tokens

Use `src/app/globals.css` for all design tokens. Dark is the default on a first visit. The Home theme sheet offers System (follow the phone), Dark and Light. Both themes avoid pure white and pure black so the screen stays easy on the eyes. The document sets its resolved theme before painting. Manifest, theme-color and exported icons use the dark palette.

| Token | Dark (default) | Light |
| --- | --- | --- |
| Background | #111315 | #F1F2F4 |
| Surface / pressed surface | #1A1C1F / #24272B | #FAFAFB / #E6E8EB |
| Hairline / strong hairline | Off-white 9% / 16% | Ink 9% / 16% |
| Text / muted | #ECEDEF / #9095A0 | #1B1D21 / #5F646E |
| Danger | #F07B7B | #B83232 |
| Person text: gold / sky | #E8B04F / #74A9EC | #845508 / #2C66B8 |
| Person tint / tint line, gold | #2B261C / #453923 | #F5E8C8 / #E8D4A2 |
| Person tint / tint line, sky | #1D252F / #273444 | #DCE7F6 / #C2D4EE |
| Person fills / on fill | #E8B04F / #74A9EC / #141618 | same |
| Primary (Start, selected segment) | #DADCDF | #1B1D21 |

Start and the selected segment use `--primary` with background-colour lettering. `brand.test.ts` checks every text colour against every surface and both person tints. Hairlines and focus rings identify controls.

IBM Plex Sans and IBM Plex Sans Arabic are self-hosted in 400/500/600 under OFL. Chinese, Hindi and Bengali keep system fonts. Type tokens are 14, 16, 19 and 28 px plus fluid captions. Arabic and Urdu use 1.7 running and 1.35 large-caption leading; Latin uses 1.5 and 1.15. Spacing follows 4 px steps; one 12 px radius covers fields, buttons, sheets and toolbars (round shapes only for dots and meter bars). Talk controls are 88 px, with a 72 px floor for narrow phones. Other touch targets are at least 48 px.

## Surfaces and states

- Home uses two stacked language fields in each person's tint, with a person dot and the name at display size, on phones and the full width with two columns on wide/landscape screens. Tiles keep their own direction, seam swap and Start. Provider, Tap/Auto, Arabic voice and timing live on `/settings`, reached by the Home header's settings control; it uses the same hairline segmented rows as Debug and ends with the version. Choosing the other language swaps the pair.
- Upright Conversation has five 48 px toolbar icons, an exchange thread and two bottom talk controls in each person's tint that fill with their colour while listening and take a coloured edge while their translation plays, with native language names. While someone speaks, their words sit large in the middle of the thread; once translated, the source turns small above the large listener translation. A localized Listening line fills its place until the first words arrive. Each caption uses its own language and direction. Wide screens align each person's content with their control. Auto has one detected-language surface. History is held only in conversation memory and cleared on End.
- Translated playback opens a listener reading view, retained until a tap or the next press. Real text fits the available area up to 96 px using whole-word boundaries; only a token wider than the screen at the 24 px floor may break within a word; test long Arabic and English sentences, not just a short heading. Text remains selectable in the exchange thread and reader. Focused reader paging moves by complete line groups and clips in the same step; modified selection keys and existing selections retain native behavior. Hide the inert thread visually while the reader is shown, then restore it on dismissal. Scroll edges show complete line boxes.
- Face-to-face keeps each person's source and incoming translation in their own half, with one rotation on the far half. Icon-only central controls avoid an upside-down toolbar label; recovery messages orient to their respective readers. Paused, speaking-limit and empty-turn notices reserve a grid row beside the toolbar so retained captions stay visible; blocking recovery states use the same sheet component. In portrait blocking recovery, omit the obscured far visual language label while retaining its native region name and status; show both labels in the wide layout. Auto's manual switch shares the near bottom control row in every phase, with safe-bottom and side clearance. Wide table view uses the full width in two columns. Mute affects playback.
- Passcode, consent, language, theme and install use bounded native dialogs. On phones their surfaces span the viewport and attach to the bottom edge; explicitly override the native dialog maximum width so either writing direction has equal edges. Preserve focus, Escape, Back and offline cancellation. Legal and recovery routes use the same type and surfaces. Debug uses hairline rows and tabular numbers. One recorded turn opens its details and shows each timing once; comparison summaries appear only with multiple turns. The disclosure chevron keeps its own column.
- Use logical spacing and explicit local direction. Isolate mixed-script fragments with `bdi` and mirror only directional glyphs. Keep rotated captions selectable and clear of the controls, including bottom and side safe insets. Caption leading must win over general language styles; measure facing paragraph line boxes at natural leading when content or bounds change, because Arabic font ink can inflate scroll height. Preserve scroll position and update full-line clipping in the scroll event and resize callback before paint. Wide exchange paragraphs align to their own text height rather than stretching a short source border through a long translation. Real devices require separate verification.

## Motion and effects

Use 90, 220 and 640 ms and the two existing easing curves. Press feedback begins immediately; the talk control fills with its speaker's colour on the first frame of listening. Home tiles move to the corresponding upright talk buttons. View switches retain the Speaker, talk-control and toolbar DOM nodes without recreating capture or provider sessions. The thread, face captions and listener render trees remount: temporary, inert real-text bridges carry visible captions between their positions and orientations for 220 ms, independently of the controls. These bridges have no IDs or accessibility links and are removed on completion, a new press/turn, Pause, End, another switch or unmount. Canonical text remains selectable after motion. Reduced motion creates no bridges and switches immediately. A sheet's inner contents rise inside its bounded dialog. Handle computed CSS seconds as well as milliseconds when reading motion tokens.

One RAF reads actual post-gate microphone and playback levels. The voice line on the gap and the pill bars follow those levels. The waiting cue is that line crossing the gap toward the listener until playback or cancellation. With mute enabled, scheduled playback ends the wait. Reduced motion keeps stepped stationary bars and a static transfer color. Capture, audio and controls never wait for animation.

The voice line follows real levels and stays off at rest. No highlights, glows or decorative fills. No purple, gradient text, glass blur, decorative shadows or loops, emoji icons, small uppercase labels, taglines or raster text.
