# Goal

Replace Alo's visual design completely. The owner rejects the current look: bland, lifeless, wrong font, wrong colours, and layouts that break when the language is switched. Build the direction specified below, dark first with a light option, and put it on a separate preview link so the owner can compare before it replaces the current build. One unattended run. Do not stop to ask questions; record decisions in `docs/run-report.md`.

Start only after `POLISH_PROMPT.md` is finished and committed. Keep everything that run fixed.

# Read first

`AGENTS.md`, `DESIGN.md`, the last section of `docs/run-report.md`, and `docs/brand/next-concept.svg`. That SVG is the reviewer's sketch of this direction: Home on the left, a conversation with the Arabic speaker talking on the right. It shows intent and proportions; it is not pixel-final. Use Impeccable throughout.

This brief **overrides** these older rules, and you must update `AGENTS.md` and rewrite `DESIGN.md` to match: IBM Plex is replaced; the blue and cream palette and the "Call and answer" mark are retired; light-only becomes dark-first with a light theme; gradients and light effects are allowed exactly where specified below and nowhere else.

# Step 0, before any design work: project skills and a lean AGENTS.md

Do this first, in one commit, so the rest of the run can use it.

**Three project skills** in `.agents/skills/`, in the format the current Codex docs specify (check the docs and the installed Impeccable skill for the exact layout and front matter). Each `SKILL.md` under 80 lines, written as steps to follow, with a description that says precisely when to use it. Build them from what this repository already learned; do not pad them with generic advice.

1. `alo-rtl-audit`: how to check a screen for language and direction correctness. Per-element `lang` and `dir` for each person, bidi isolation of mixed text, logical properties, mirrored icons, the rotated half, switching language without a reload, and how to run the screenshot matrix and read its results. Include the real bugs found in this project as examples.
2. `alo-live-check`: the safe procedure for anything that touches a real provider. The budget file and lease, which commands are fixture-only and which are live, never retrying automatically, what may and may not be saved, how to read a result, and the incident that led to these rules.
3. `alo-design-review`: how to judge a screen before calling it done. The owner's taste as stated (hates bland, lifeless, generic; wants Linear, Raycast and Arc quality), the token and effect rules from this brief, a short list of specific things to look at on a 375 px screen at arm's length, the banned patterns, and the requirement to write what is still weak instead of declaring success.

**Trim `AGENTS.md`.** It has grown with every run and is read on every task. Cut it to under 60 lines of rules that apply to most work: commands, boundaries, security rules, the audio invariants in one short list, and pointers. Move procedure and history into the three skills and into `docs/` (link them). Nothing may be lost: every rule removed from `AGENTS.md` must exist in a skill or a linked doc, and you must list in the run report where each one went. Keep the Next.js block at the end unchanged.

Then use `alo-rtl-audit` and `alo-design-review` for the rest of this run, and update them at the end with anything new you learned.

# The idea: two voices, two lights

The screen is dark and quiet. Each person has their own colour of light. When a person speaks, their half of the screen fills with their light, driven by their real voice level. When the translation is on its way, the light travels across to the other person. Nothing glows unless a voice is making it glow. That is where the life comes from: the interface is still until someone talks, then it responds like something physical.

# References and what to take from each

Study the live products before designing; take the principle, never the look.

- **Linear:** layered near-black surfaces, one-pixel low-contrast borders, tight confident type, motion that is fast and ends crisply. Density without clutter.
- **Raycast:** the floating command bar as an object: a solid surface with a hairline border and a faint top highlight; controls that feel like keys; instant response to every press.
- **Arc:** colour as identity (each Space has its colour; here each person does), generous rounded shapes, and small moments of delight that never slow the task.
- **Apple Translate, conversation view:** the face-to-face split, and how little chrome a translator needs.
- **ChatGPT and Gemini voice modes:** a single shape driven by live audio level is enough to make a voice product feel alive.
- **Family (the wallet app):** transitions where every element visibly travels from where it was to where it goes; nothing pops in.
- **Nothing OS and Teenage Engineering:** personality from restraint and exact detail, not from decoration.

# Concept images first

Before building, use image generation to explore, and save what is useful in `docs/brand/concepts/redesign/`: at least six full-screen phone mockups of the conversation screen in this direction (idle, speaking, the travelling light, playing; dark and light), six app-icon ideas for "two overlapping lights", and a four-frame storyboard of the travelling-light moment. If the owner has put images in `docs/brand/owner-picks/`, those outrank your own concepts and this brief's sketch: match their mood and colour. Pick the strongest of each, say why, and build toward them. Generated images are references only; everything that ships is SVG, CSS and code, and no shipped image contains text.

# Tokens (all in `src/app/globals.css`, nothing hardcoded elsewhere)

Dark theme (default):
- `--bg` #0A0B0D, `--surface` #131518, `--surface-2` #1B1E22, `--line` white at 8%, `--line-strong` white at 14%
- `--text` #F2F3F5, `--muted` #8B9099, `--danger` #FF5A5A
- `--voice-a` #FF7A3D (warm, first person), `--voice-b` #3EC8FF (cool, second person)
- `--on-voice` #050607 (text on a filled voice colour)

Light theme:
- `--bg` #F5F6F8, `--surface` #FFFFFF, `--surface-2` #ECEEF1, `--line` black at 9%, `--line-strong` black at 16%
- `--text` #0B0C0E, `--muted` #5C626B, `--danger` #D92D2D
- `--voice-a` #D9541A, `--voice-b` #0B84C6, `--on-voice` #FFFFFF

Adjust any value that fails WCAG AA for its use, and say which you changed. Theme follows the system by default; a three-way control (system, dark, light) on Home stores the choice locally and applies before first paint with no flash. `theme-color`, the manifest and the icons follow the dark theme.

Type: **Readex Pro** (variable, Latin and Arabic drawn as one family, OFL), self-hosted with its license; remove IBM Plex. Before committing to it, render the real strings in Arabic, English and Urdu at every size and check joining, diacritics and weight balance; if Readex Pro lacks needed glyphs or looks wrong, pick another Latin and Arabic pair designed together and explain. Chinese, Devanagari and Bengali keep system fonts. Five sizes: 13, 15, 18, 28, and a fluid caption size from 34 to 48. Weights 400, 500, 600. Arabic and Urdu line height 1.7 for running text and 1.35 for the large caption; Latin 1.5 and 1.15.

Shape: radius 24 for large surfaces, 12 for small controls, full pill for the talk buttons, the Start button and the centre dock. Spacing in multiples of 4. One icon set, 1.75 stroke.

Light effects, the only ones allowed:
1. The **voice field**: a soft radial light in a person's colour, anchored at that person's outer edge. Idle opacity about 10%; while they speak it follows the real post-gate microphone level; while their translation plays to them it follows the real playback level. Transform and opacity only, one animation frame loop, off-screen when paused.
2. The **Start button**: a horizontal blend from `--voice-b` to `--voice-a`. The only gradient fill on a control.
3. A faint top highlight (white at 4 to 6%) on raised surfaces.

Still banned: purple, indigo or violet anywhere; gradient text; glass blur; drop shadows as decoration; decorative loops while idle; emoji as icons; small uppercase labels; taglines; marketing words; text inside raster images.

# Screens

**Home.** Top row: the wordmark at the start side; at the end side two small square buttons, interface language and theme. Then two large tiles, one per person, each tinted by a low voice field in that person's colour, with a small dot of the colour. Each tile shows the language name very large in its own script, aligned to its own writing direction, with the name in the interface language small beneath. Tapping a tile opens a bottom sheet with the ten languages as large rows (own-script name, interface-language name, a check on the current one); the native `<select>` is gone. A round swap button sits on the seam between the tiles; on swap the two tiles physically trade places. Below: the mode control as a two-segment switch. At the bottom, in thumb reach, the Start pill. Choosing the same language for both people is prevented in the sheet by swapping instead. Everything fits 375x812 and 320x568 without scrolling. On wide screens the same column is centred at phone width; do not stretch it.

**Conversation.** Full-bleed `--bg`. Two halves; the far half rotated 180 degrees. In each half, from the outer edge inward: the talk pill (72 px tall, full width minus margins), the caption area, a small language label in that person's colour near the centre. The translated line that person must read is the largest text on screen, in `--text`; their own words appear smaller in `--muted` and fade back once the translation arrives. In the centre, a floating dock: a pill-shaped `--surface` bar with a hairline border holding the four icon controls (pause or resume, replay, mute, end), each 48 px, end in `--danger`. No logo.

States, each recognisable from across the phone without reading:
- *Idle:* both fields low, talk pills outlined in their person's colour at low strength.
- *Speaking:* the speaker's pill fills with their colour, shows a live level waveform and the word for listening; their field blooms with their voice; the other pill dims and shows it is blocked.
- *Translating (the wait):* the speaker's field contracts into a band of light that travels through the dock to the other half and settles there; the listener's half shows a quiet arriving state. This is the signature moment; it must cover the real wait and end exactly when audio starts, never on a fixed timer.
- *Playing:* the listener's field follows playback level; the caption fills in as it arrives.
- *Paused, idle-paused, error, limit reached, no signal, microphone denied:* fields off; the dock grows to hold one short message in each person's language and one action. Same component for all of them.

**Passcode, consent, install, in-app-browser, offline, 404, error, privacy, terms, `/debug`.** Same surfaces, type and controls. Dialogs are bottom sheets on phones. `/debug` uses the same system, dense like a Linear list: rows, hairlines, tabular numbers.

**Wordmark and icon.** Retire the two-stroke mark. Draw a new wordmark as SVG paths from Readex Pro letterforms, customised so "Alo" and "ألو" share terminals and weight. The app icon is two overlapping lights, one in each voice colour, on `--bg`; it must read at 48 px. Regenerate all icon, favicon, share-image and offline assets through the existing script.

# Motion

Keep the token system (three durations, two curves); retune if needed and document it. Every state change above is animated as a physical move: tiles trade places, the sheet rises from the control that opened it, Home's two tiles become the two halves of the conversation, the dock message grows from the dock. Press feedback on every control within one frame: a quick scale to 0.97 and a brightening of its border or fill. No fade-in of everything at load. Reduced motion: instant changes, static level bars, the travelling light becomes a simple colour change. Animation never delays input or audio; rerun the existing motion timing tests.

# Layout and language correctness

The owner sees broken formatting after switching language. Find and fix all of it.

- Reproduce by switching the interface language on every screen without reloading, and by loading each screen fresh in each language; compare the two. Check `lang` and `dir` on the document and on every element whose language differs from the page: each conversation half and each Home tile carries its own person's `lang` and `dir`, independent of the interface language.
- Isolate mixed-direction text (`unicode-bidi: isolate` or `<bdi>`): Latin names, numbers, times and punctuation inside Arabic lines, and Arabic inside English lines. Check trailing punctuation and question marks.
- Logical properties only; mirrored icons where direction matters; nothing positioned with left or right.
- Add an automated matrix: every screen and state, in ar and en interface, with pairs ar/en, en/ar, ur/en, zh/ar, at 320x568, 375x812, 844x390 and 1280x800, in dark and light. Assert no overflow, no clipped text, no overlapping controls, correct `dir`, and capture screenshots to `docs/qa/redesign/`. Look at them all yourself; fix what is wrong.

# Delivery

- Work on a new branch `redesign`, including Step 0. Commit per screen group; all five checks before each commit.
- Do not replace the current live build. Publish the redesign at a separate address: prefer a Cloudflare preview URL for a new version of the existing Worker; if that cannot serve the app correctly with its bindings, create one additional free Worker named `alo-next` with its own counter storage and the same two secrets, and nothing else. Record how to delete it.
- On the preview link, run the deployed checks and one live conversation in each direction (10 more live Gemini sessions are authorized through the existing budget mechanism).
- Before finishing, write a blunt self-critique against this brief and the references (`docs/brand/redesign-critique.md`, under 40 lines): where it still looks generic, where it falls short of Linear, Raycast and Arc, what a designer would change next. Fix the top five and say what is left.

# Done when

- The preview link serves the redesign in dark and light, Arabic and English, and you have seen a live translation on it.
- All five checks pass on the final commit of `redesign`; pushed.
- `DESIGN.md`, `AGENTS.md`, `README.md`, `docs/acceptance.md` are current.
- `docs/run-report.md` has a new dated section under 50 lines: both links, what changed, token values you adjusted and why, the language and layout bugs found and fixed, the critique's remaining items, and how to promote the redesign to the main link or delete it.
- Your final chat message starts with the preview link, then the old link, then what did not work. Never claim something you did not observe.
