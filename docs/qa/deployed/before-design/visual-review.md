# Public deployment visual review

2026-11-12. All 11 PNGs in `iphone/` and all 11 in `android/` were opened individually at full image size. These are desktop Chromium phone-emulation captures of the public deployment, before the design pass.

| Capture | iPhone set | Android set |
|---|---|---|
| `01-open.png` | Arabic Home, language choices, Start and footer fit without overlap. | Same; Arabic/English pair and Hold selection are clear. |
| `02-install-instructions.png` | Joined Arabic Safari instructions and dismissal are readable. | Joined Arabic Chrome instructions and dismissal are readable. |
| `03-install-dismissed.png` | Install section removed; selected English/Arabic pair remains. | Install section removed; Arabic/English pair remains. |
| `04-passcode-empty.png` | Empty focused field, label, Continue and Back are unclipped. | Same; no passcode characters are visible. |
| `05-consent.png` | Full Arabic disclosure, mixed provider names and both actions fit. | Full disclosure wraps differently but remains readable and complete. |
| `06-microphone-simulated.png` | English near half and fully rotated Arabic far half show ready controls. | Arabic near half and fully rotated English far half show ready controls. |
| `07-listening.png` | English Listening state; Arabic waits; active microphone is distinct. | Arabic listening state; English waits; active microphone is distinct. |
| `08-translation.png` | Joined Arabic translation and Arabic playback state are readable at 180 degrees. | Arabic source is joined; English translation and playback state are readable at 180 degrees. |
| `09-paused.png` | Both localized pause states, retained captions and central resume icon appear. | Same, with the language halves reversed. |
| `10-resumed.png` | Hold controls return; captions remain; microphones show inactive. | Same, with the language halves reversed. |
| `11-ended.png` | Home returns with the selected pair retained and no conversation overlay. | Same. |

No visible horizontal clipping, overlapping controls, detached Arabic letters or incorrectly rotated far-half elements were found. The central translated-audio mute control uses a speaker icon. Both installation screenshots are taller full-page captures: their instructions extend beyond the initial viewport. They do not establish a visible in-viewport install panel; this is the known design critique to address.

After the canonical-origin redeployment, independent unauthenticated GETs of Home, sitemap and robots succeeded. OG/Twitter images use `https://alo-test.d0deh7.workers.dev/opengraph.png`; sitemap entries use the same origin for `/`, `/privacy` and `/terms`; robots points to that origin's `/sitemap.xml`. None of these metadata URLs contains localhost. An explicit `rel="canonical"` link remains absent, as before.

The separate public limit follow-up and [run report](../../../run-report.md) record HTTP 429 persisting after redeployment `ac768d15-12e4-423f-9f37-f71ad5c436ae`, with the same SQLite Durable Object. That is request/receipt evidence, not something the screenshots prove. The store header identifies configuration; requests do not establish which Worker isolates served them.

Limits: neither screenshot set establishes physical iOS Safari or Android Chrome behavior, native installation/permission sheets, OS keyboard/toolbar/notch behavior, hardware microphone/speaker quality, echo or acoustic latency. Android's far half is English in this set, so its images do not test rotated Arabic. The iPhone set shows rotated Arabic only in desktop Chromium emulation. Screenshots alone do not prove provider correctness or timing; use the separate live-test receipts for those claims. This review made no provider calls or application changes.
