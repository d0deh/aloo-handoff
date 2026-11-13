# FIX live browser observations

These checks target `https://alo-next.d0deh7.workers.dev` using Chromium's non-looping native fake microphone and committed speech fixtures. They record caption presence, the leading source word, native audio-node timing and cleanup. No ordinary captions or output audio are retained. Physical-device speech and acoustic onset remain unverified.

## Before Part 1

| Case | Outcome | Leading source word | Last playback node to ready | Last voiced input to ready | Receipt |
| --- | --- | --- | --- | --- | --- |
| English to Arabic Hold | Both captions and non-silent playback | Present | 1174 ms | Unrecorded | [Receipt](live-browser/fix-before-en-ar-hold-1794567016860.json) |
| English to Arabic Auto | No captions or playback observed within the check, final phase ready | Unverified | Unavailable | Unavailable | [Receipt](live-browser/fix-before-en-ar-auto-1794567086869.json) |
| Arabic to English Hold | Both captions and non-silent playback | Present | 1231 ms | 10350 ms | [Receipt](live-browser/fix-before-ar-en-hold-1794567173150.json) |

The Arabic Hold playback ended 9119 ms after the last voiced capture packet. Its translated caption first appeared 3167 ms after the first voiced packet. The native audio graph therefore remained active well after caption arrival. Wire audio continued until 10285 ms after the last input. The corrected binary-message observer saw neither completion flag in this case.

The first two cases used an observer that did not decode ArrayBuffer socket messages. Their null completion fields are unavailable evidence. The Arabic case used the corrected decoder. Both Hold cases observed each talk button's semantic `aria-disabled` state before recording readiness. The Auto failure does not establish whether provider output existed on the wire, because that baseline only recorded the expected rendered panel and playback meter.

All three cases reserved two units before credential requests, taking the ledger from 90 to 96. Both successful cases ended both sockets and their microphone track. The Auto case closed its browser context and finished its failed reservation without retrying.
