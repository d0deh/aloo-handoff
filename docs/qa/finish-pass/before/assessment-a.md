# Assessment A — deployed finish pass, 13 November 2026

Independent design review by `/root/access_hardening`; Assessment B and its findings were not read. Initial findings were sent before the root's synthesis. Project-local Impeccable context and critique guidance were used; no Live overlay or UI edit.
Target: `https://alo-test.d0deh7.workers.dev`, intermediate version `a6b06326-131d-4161-9b0c-bb28fb7030ec`.
Method: ten fresh desktop Chromium phone-emulation contexts, Arabic/English, both facing ar/en orders, 375×812 and 320×568. Real deployed HTML/JS and signed-out GET; synthetic mic, access POST, sessions and provider sockets. No provider connection or real passcode.

The visual system feels specific to a shared two-person translator: paired blue/sand surfaces, opposing speech geometry, joined bilingual identity and a quiet, logo-free conversation. The recovery states are less finished than the main layout.

| Heuristic | Score /4 | Observation |
|---|---:|---|
| System status | 2 | Waiting repeats static labels but does not feel active. |
| Real-world match | 3 | Participant languages and facing orientation are clear. |
| Control and freedom | 2 | No-signal return discards the session; End loses focus. |
| Consistency | 3 | Main controls and task dialogs share a coherent hierarchy. |
| Error prevention | 3 | Same-language selection keeps a valid pair; modal background is inert. |
| Recognition | 3 | Speak, Pause/Resume and separate End are understandable. |
| Efficiency | 3 | Hold is direct; long-turn recovery is offered too early. |
| Minimalism | 3 | Compact task screens, with redundant waiting labels. |
| Error recovery | 1 | Empty-turn primary action has no effect in Hold. |
| Help | 3 | Install, privacy and error instructions are available. |
| Total | **26/40** | Strong main surfaces; recovery requires work. |

Strengths: Home's language pair is immediately scannable; install/passcode/consent remain legible in both scripts; translated text is largest and Arabic remains joined and correctly rotated in these Chromium captures.
Cognitive load is low in the ordinary flow: one primary action, grouped language choices, native selects and progressive debug detail. The native language menu necessarily exposes more than four choices; it is a familiar control, not a wall of custom buttons.
The emotional valley is the delay after release, followed by empty-output/network failures. The final Home screen looks calm, but keyboard focus is left on BODY after End.

1. **P1 — Empty Hold recovery is a dead primary action.** Both main receipts retain phase `ready`, message count 1 and fixture request count 1 after tapping it; compare `ar-en-ar/09-empty-turn.png` and `10-empty-recovery-action.png`. Keep the existing Hold affordance instead of a redundant mode action.
2. **P1 — No signal destroys conversational context.** Both main flows show a generic Offline shell and return to Home, not a paused conversation (`11-no-signal.png` → `12-no-signal-return.png`). Preserve the mounted session and offer explicit Resume after reconnection.
3. **P2 — Waiting appears stalled.** Both panels repeat the same static wait text; an empty panel shows a privacy notice instead of useful progress (`06-waiting.png`, `08-waiting-after-caption.png`). Make the existing talk surface communicate bounded waiting without changing its geometry.
4. **P1 — Long-turn Continue appears before completion.** `14-long-turn.png` offers Continue while both talk surfaces still say Wait. Do not invite a new turn while the previous translation is pending.
5. **P2 — Finish the accessibility edges.** Terms' privacy link is 24px high in English/27.19px in Arabic (`shell-*/08-terms.png`); End focus is BODY in both main and compact receipts. Restore focus to Start and give the Terms link a 48px target.

Persona risks: a first-time pilgrim may read silent waiting as failure and press again; a keyboard/switch user loses their place after End; a user with unreliable connectivity must repeat setup after a brief outage.
The denied-mic and daily-limit messages are clear and localized. Idle notices use each participant's language. Long captions stay scrollable within their panel; ordinary controls remain visible. No horizontal document overflow was measured in any case; measured controls meet 48px except the Terms link.
Every case observed signed-out GET 200 and zero first-load console/page errors. Both access/consent modal checks pass, including rejected background focus, Escape/Back return, and native browser-chrome Tab allowance.
Initial Arabic shell capture timed out waiting for network idle after Debug had rendered; the failed receipt is preserved. DOM/hydration readiness completed the rerun. English Debug's early Arabic/loading capture is preserved beside `06-debug-stable.png`; it is not evidence of a persistent locale fault.
The first two main translation captures contain duplicate fixed source text from the fixture emitting it twice; this is not an app defect. Subsequent captures avoid that artifact.
Limits: screenshots and synthetic state transitions do not prove native permission sheets, an installed home-screen launch, physical-phone Arabic shaping, acoustic behavior or live translation quality. Root independently verifies actual service-worker/offline caching. No detector result is claimed by Assessment A.
Questions omitted under the explicit unattended brief; this review supplies concrete findings for the authorized finish pass.
