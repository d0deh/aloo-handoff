Method: dual-agent (A: access_hardening · B: audio_engine)

# Deployed finish critique — 13 November 2026

Reviewed `a6b06326-131d-4161-9b0c-bb28fb7030ec` before finish edits. Independent Impeccable assessments used fresh Chromium contexts. The walkthrough used actual deployed pages and signed-out GET with fixture access, audio and provider responses. Live overlay was disabled by project rules.

- Waiting looks stopped. Both halves repeat static wait text. The receiver shows the idle processing notice instead of a progress cue. Use one localized status and the existing two-stroke motion in each talk slot. [Arabic](before/ar-en-ar/06-waiting.png) · [English](before/en-ar-en/06-waiting.png)
- Opening calls itself “Connecting…” before Start is pressed. Reserve the action label and its space while access status loads. English first paint can briefly show Arabic before browser preferences hydrate. Keep the Arabic-first server shell and confirm saved locale settles. [Launch](before/shell-en/01-first-paint.png)
- Hold's empty-turn “Use hold to talk” button does nothing. The message and session count are identical after the tap. Keep the error and let the two existing Hold controls retry. Keep Pause available. [Empty turn](before/en-ar-en/09-empty-turn.png)
- The long-turn “Continue” appears while output can still arrive. It can tear down pending translation and switch Auto to Hold. Show the limit while it drains and offer an explicit mode change only when ready. Long captions must remain scrollable within their panel. [Long turn](before/en-ar-en/14-long-turn.png)
- Loss of signal throws away the conversation. Both tested flows returned to Home. Keep the paused conversation and reveal it on connection recovery, with Resume in the user's control. [Offline](before/en-ar-en/11-no-signal.png) · [Return](before/en-ar-en/12-no-signal-return.png)
- End returns to the right language pair but leaves focus on the body. Return focus to Start without changing scroll position. [End](before/ar-en-ar/16-ended.png)
- The standalone Terms privacy link is 24 px high in English and 27.2 px in Arabic. Give it the shared 48 px minimum. Mixed provider names in Arabic consent need bidirectional isolation. [Terms](before/shell-en/08-terms.png) · [Consent](before/shell-ar/05-consent.png)
- Keep the two language surfaces, native modal focus and clear separate participant names. Same-language selection swaps the two existing languages, so the pair stays valid. The 180° panel stays joined and readable with the test captions. [Translation](before/en-ar-en/07-translation.png)
- Keep actionable microphone denial, provider failure, daily limit and idle pause. Confirm the connected/offline shell, 404, install and Debug independently. Native installation, prompts, phone layout and acoustic behavior need real devices.

The independent detector returned zero findings. Its signed-out Home, access and Debug samples showed no horizontal overflow or misplaced Arabic at 320, 390 and 1280 px. The fixture walkthrough added the conversation and Terms findings above. Both locales returned signed-out 200 with clean initial console. The 320 px conversation captures kept the 72 px talk controls and scrollable captions. [Walkthrough assessment](before/assessment-a.md) · [Detector assessment](assessment-b/assessment-b.md)

Questions skipped: the owner requested an unattended polish and asked for fixes to the observed issues.
