# M4 design pass

The reference concept is `docs/brand/deploy-concept.png`; its generated pixels and text are not shipped. The implementation uses shared SVG paths, real localized text and CSS tokens. Before screenshots use the prior working UI; after screenshots use a production build with local provider fixtures.

| Critique issue | Before | After | Change |
|---|---|---|---|
| 1. Typed-looking wordmark | [Home](before/home-ar.png) | [Home](after/home-ar.png) | Hand-drawn Latin/Arabic paths share bowls, weight and endings; paired mark is part of the lockup. |
| 2. Smile-like symbol | [Offline](before/offline-ar.png) | [Offline](after/offline-ar.png) | Two opposing speech contours replace the greeting curves; no overlap at their tails. |
| 3. Home as form | [Home](before/home-ar.png) | [Home](after/home-ar.png) | Blue/sand participant surfaces contain labels and native language selections; swap bridges them. |
| 4. Empty caption area | [Ready](before/conversation-ready-ar.png) | [Ready](after/conversation-ready-ar.png) | Required processing notice is subordinate near the talk control, leaving the translation area quiet. |
| 5. Redundant turn cues | [Listening](before/conversation-listening-ar.png) | [Listening](after/conversation-listening-ar.png) | Visible participant status replaces the separate header mic; real-sample meter remains; static waveform decoration removed. |
| 6. Weak Resume hierarchy | [Paused](before/conversation-paused-ar.png), [idle](before/conversation-idle-paused-en.png) | [Paused](after/conversation-paused-ar.png), [idle](after/conversation-idle-paused-en.png) | Named central Resume, standard media-play direction, separated End, quieter inactive talk controls. |
| 7. Access/consent rhythm | [Passcode](before/passcode-ar.png), [consent](before/consent-ar.png), [limit](before/access-limit-ar.png) | [Passcode](after/passcode-ar.png), [consent](after/consent-ar.png), [limit](after/access-limit-ar.png) | Consistent task grouping; disclosures retained as three facts; access-limit cooldown blocks repeated submit. |
| 8. Install below fold | [Install](before/install-ar.png) | [Install](after/install-ar.png) | Bounded native dialog, focused heading and explicit close/return. |
| 9. Inconsistent recovery | [Provider](before/provider-unconfigured-ar.png), [daily limit](before/daily-limit-ar.png), [connection](before/conversation-error-ar.png), [404](before/not-found.png) | [Provider](after/provider-unconfigured-ar.png), [daily limit](after/daily-limit-ar.png), [connection](after/conversation-error-ar.png), [404](after/not-found.png) | Strong shared recovery action; unrelated inactive tools recede; bilingual shell preserves a clear primary locale. |
| 10. Dense debug | [Populated](before/debug-ar.png), [empty](before/debug-empty-ar.png) | [Populated](after/debug-ar.png), [empty](after/debug-empty-ar.png) | One expanded summary; per-turn native disclosures; empty Home action replaces disabled utilities. |

[Translated result before](before/conversation-translated-ar.png) / [after](after/conversation-translated-ar.png) preserves the strongest original hierarchy. Both halves retain localized captions, full far-half rotation and 72 px talk controls.

Refresh explicitly with `UPDATE_DESIGN=1 npx playwright test tests/design-pass.spec.ts`; ordinary runs do not rewrite these images or their manifest. The capture manifest records source and image hashes. Chromium fixtures establish layout and interaction only, not live provider quality, physical iOS/Android shaping, or acoustic behavior.

Review status: all five production-fixture scenarios passed on 2026-11-13. All 17 after PNGs were opened and inspected individually: Home, passcode, consent, ready, listening, translated, paused, connection error, idle pause, install, offline, 404, access limit, unavailable provider, daily limit, populated debug and empty debug. No clipped text, horizontal overflow, unjoined Arabic or displaced primary action was found at 375×812. Debug scrolls vertically for its summary/disclosures. The 48 px symbol was also inspected during the draft review; the regenerated 192 px app icon was inspected after integration.

Post-edit Impeccable `detect --json src/app` completed with exit 0 and no findings; [raw result](after/detector.json). Project telemetry remained off; Live mode and overlay were not used. Deterministic scanning supplements the visual review and does not certify physical-phone rendering.

Removed or subordinated: font-derived logo outlines and smile curves; detached participant-field styling; separate header mic and static waveform graphics; outlined disabled talk controls; the icon-only Pause/Resume treatment; disabled Pause/Replay tools during recovery; dense single-paragraph consent presentation; inline below-fold installation; equal-weight duplicate recovery languages; default-expanded per-turn metrics and disabled empty-debug utilities. Required disclosures, both recovery languages, accessible microphone labels, real-sample meter, per-turn details and all useful actions remain.
