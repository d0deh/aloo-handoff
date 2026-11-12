Rename note — 12 November 2026: the product is now Alo / ألو; this earlier review is retained as historical evidence.

# Real-device Arabic rendering check

Checked on 2026-11-12 (Asia/Riyadh).

**Status: pending by user instruction — no accessible physical iPhone/iPad or Android phone was found, and the user chose to leave real-phone verification pending.** Real iOS Safari and Android Chrome rendering has not been verified. Desktop Chromium, desktop WebKit, mobile viewport emulation, and a rotated desktop screenshot cannot establish this acceptance check.

## Read-only access discovery

- Available tool inventory contains desktop/browser automation, but no connected physical-device lab or mobile-device control connector.
- `adb`, `idevice_id`, `ideviceinfo`, `iproxy`, `appium`, `tidevice`, `pymobiledevice3`, and `xcrun` are unavailable on PATH.
- The usual local Android SDK/platform-tools locations, Android Studio location, and Apple Mobile Device Support directory were not present.
- No matching Android/iOS device-control processes were running.
- Windows present-device inventory did not identify an Android phone, iPhone, iPad, ADB interface, or Apple mobile-device interface. A Samsung SSD and a generic portable volume are not phone evidence.
- BrowserStack, Sauce Labs, LambdaTest, and Appium connection environment variables were absent. Only presence was inspected; no secret values were read or printed.
- Computer-use inventory exposed a desktop Opera browser. Desktop Chrome was running but no physical mobile-browser surface was exposed. LonelyScreen was installed but not running; there was no active iOS mirroring session.

No device software was installed, no remote testing account was created or signed into, and no paid device session was started.

## Required access to unblock

Provide an authorized, accessible physical iPhone/iPad running Safari and an Android phone running Chrome, or an already-authorized real-device testing session that supports screenshots and touch input. Screen mirroring alone can supply visual evidence if the physical-device/browser identity and interaction are observable; it does not automatically provide remote input. Do not treat a device simulator as equivalent.

The deployed app is https://tarjimak.vercel.app. Its provider keys were still missing at discovery, so live spoken caption generation also requires configured Gemini credentials. A deterministic caption fixture running the same UI code may be used to isolate shaping/layout, but its result must be labeled a **real-device rendering fixture**, not live translation acceptance.

## Minimal test plan once access exists

Record the deployed commit/build, physical device model, OS version, browser version, date, viewport/orientation, font readiness, and whether captions are live or fixture-driven. Do not record device serial numbers, credentials, or personal conversations. Capture screenshots on the physical device, including an original unrotated screenshot of the whole conversation screen.

| Check | Procedure | Pass condition |
| --- | --- | --- |
| Arabic in the rotated upper half | Select Gemini, set Person A to English and Person B to Arabic, then start. Put `السلام عليكم ورحمة الله وبركاته` into the upper person's original-caption path and into the upper incoming-translation path in separate turns. | Upper panel is rotated exactly 180 degrees. Viewed from the opposite person's position, words read right to left and Arabic shaping is normal. Connected letter sequences remain connected; inherently non-joining Arabic letters are not incorrectly classified as defects. |
| Incremental live shaping | Append `الس` then `لام عليكم` to the same Arabic caption. Also test `بسم الله` and `مكة المكرمة`. | Intermediate and final text reshape correctly at each update. No letter-by-letter spacing, reversed characters, isolated joining forms, duplicate text, or clipping. |
| Diacritics and mixed direction | Render `السَّلامُ عَلَيْكُمْ` and `البوابة 12 — Gate B — الساعة 10:30`. | Diacritics stay with their letters. Arabic and Latin runs remain readable; numbers and time are not reversed. Text content matches the fixture's logical string. |
| Wrapping and scrolling | Use a caption long enough to wrap to at least three lines; test portrait and landscape. Scroll the upper caption from the opposite user's position. | Words shape correctly across natural line breaks. No horizontal overflow, clipped marks, overlap with controls, or inaccessible caption content. |
| Touch controls after rotation | Hold and release the top talk button, including dragging a finger outside before release. Pause/resume, then repeat. | Correct speaker direction is selected; release/cancel stops capture; the text stays on the intended half. |

Repeat the same cases in **real iOS Safari** and **real Android Chrome**. Save device screenshots and a short result row per case. If a screenshot is rotated for easier review, retain the original and label the derivative. A CSS transform/RTL assertion is supporting evidence; visual Arabic shaping on each physical device is the acceptance criterion.

## Current result matrix

| Platform | Physical device reached | Joined RTL Arabic in rotated top half | Evidence |
| --- | --- | --- | --- |
| iOS Safari | No | **Not verified** | Access discovery above; no native-device screenshot |
| Android Chrome | No | **Not verified** | Access discovery above; no native-device screenshot |

Existing desktop fixture screenshots and browser tests remain useful for layout and routing, but do not change either result above.
