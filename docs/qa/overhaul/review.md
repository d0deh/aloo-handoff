Rename note — 12 November 2026: the product is now Alo / ألو; this earlier review is retained as historical evidence.

# Visual review

Reviewed locally on 12 November 2026 using desktop Chromium and controlled microphone/provider fixtures. All 43 application PNGs were opened individually and inspected; the separate generated concept was also inspected before implementation.

| Matrix | States | Count |
|---|---|---|
| Arabic / English, 375x812 / 1280x800 | Home, passcode, consent, conversation idle, listening, speaking, error, rotated Arabic, debug, privacy | 40 |
| English, 320x568 / 844x390 | Conversation error with caption and all controls | 2 |
| Bilingual | Custom 404 | 1 |

Findings resolved: native panel text replaced interface-language labels; central controls use one SVG set with accessible names; large captions and 72 px talk controls remain reachable; debug measurement groups stack without horizontal scroll. Arabic letters render joined and RTL under desktop rotation. No clipped controls or horizontal page overflow remained. Small-screen long captions scroll within each panel. The language header hides in short landscape; mic state remains on the talk control.

Home Start fits 375x812 without scrolling. Font readiness is awaited before capture; all four local faces load. Arabic caption line height is 1.7. Tests assert control bounds, 48/72 px targets, reduced-motion styling, icon-only central controls and zero console/page errors for each main matrix. Privacy/debug may scroll vertically as intended.

No screenshot uses real provider output. Debug values are fixture timings, not performance claims. Physical iOS/Android Arabic shaping, sound, echo and interruptions remain pending. Normal E2E preserves these reviewed images; UPDATE_QA=1 explicitly refreshes them for a new visual review.

## Installed-app follow-up

Twenty new application screenshots (sixteen shell/install and four terms) were opened individually in this run. Eight install Home/instruction images were reopened after Terms was linked. Two later equivalent captures were also inspected. Start remains visible on phones; document/instruction scrolling is intentional, with no horizontal overflow. Normal tests preserve these reviewed files; UPDATE_QA=1 refreshes them. See installed-design.md and terms-design.md. These remain desktop fixtures, not physical-phone acceptance.
