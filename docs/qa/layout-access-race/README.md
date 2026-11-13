# Access-cookie test race

The full gate identified as session 50355 was interrupted after an observed browser-test failure; it is not a full pass. This package records that failure and its test-only correction. Application access handling and cookie flags were unchanged.

The failing assertion read the access cookie as `undefined`. The original screenshot shows the existing Tester access dialog still displaying “Checking…”. The later failure page snapshot shows the “Before you start” consent dialog. Those different capture moments support the asynchronous ordering problem: a generic visible-dialog assertion could pass on the old access dialog before the successful request settled.

The exact test change is in `test-fix.diff.txt`: register a POST `/api/access` response waiter before submitting, await it and assert HTTP 200, then require the dialog named exactly “Before you start”. Only then read the cookie and retain the existing HttpOnly, Secure and SameSite Strict assertions. No sleeps, test retries or weaker cookie checks were added.

Focused validation ran the named secure-cookie test three independent times: all three passed in 7.0 seconds. This is focused evidence only; it does not certify the replacement full gate. The screenshot was visually inspected and copied without alteration.

`focused.log` is a UTF-8 copy with trailing whitespace normalized. `manifest.json` records both raw and distributed hash fields and the unchanged raw local path. The hashes are identical here because the raw focused log already has normalized whitespace. The full failure trace, raw error context, original full-gate log and pre-fix test snapshot remain local under `work/layout-access-race`; none is distributed here. No key or passcode values are included in this explanation or diff.
