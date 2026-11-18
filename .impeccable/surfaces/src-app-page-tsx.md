---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/conversation-view.tsx","src/app/settings/page.tsx"]
---

Scope: Home, Conversation (upright and face-to-face) and Settings. Mode: Operate.
Audience: two strangers sharing one phone, often a pilgrim and a Saudi local, outdoors or under hotel and shop lights. Task: pick two languages, start, talk, read the listener's line.
Constraints: behaviour, DOM contracts, audio invariants and accessibility stay as they are. Arabic-first, RTL mirrored. Dark by default, light available, both easy on the eyes.
History: the Unstitched build (plain white or grey fields, colour only while talking) was rejected by the user as too bright, then washed out and empty. The user approved this direction from a full-size mockup.

## Direction contract

THESIS: Two people, two soft colours. Each person owns a calm tint of their colour on every surface that is theirs, so the screen is never an empty grey box and never a loud block. Refuses both saturated colour slabs and colourless minimalism.
OWN-WORLD: Dark ground #111315 with gold and sky tints for the two people, soft off-white text, no pure white or black, one 12 px radius, IBM Plex Sans and Arabic. Full gold or sky appears only on the active talk control; a thin voice line follows the real level.
STORY: The pilgrim sees their language in their colour and one Start. In conversation the spoken words sit large in the middle, and the listener reads a large translation card in their own tint.
FIRST VIEWPORT: Home has the name, mark and settings on top, two stacked tinted language fields with a person dot, the name at display size and the native name beneath, swap on the seam, and a full-width primary Start with a microphone. Conversation has the toolbar row, the live words centred in the thread, the tinted translation card, and two tinted talk controls at the thumb.
FORM: user-pinned after review, the original two-person colour identity made calm; seed:95308393ed9be410. Signature move: a talk control turns from its tint to its full colour on the first frame of listening, and the voice line above it follows the level.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
