# Native distribution plan

Checked against official documentation on 12 November 2026. Planning only: no native project, account, service or store submission was created.

## Recommendation

Finish the installed PWA's live-provider and physical iPhone/Android acceptance first; both remain pending. Keep the existing Next.js site and credential server. If testers need a Play Store listing, start with a Trusted Web Activity (TWA). Consider React Native only when measured audio or operating-system limitations justify native development. An iOS website wrapper is a smaller experiment, with material review and media-permission risks.

## Android: Trusted Web Activity

- Package the existing HTTPS PWA with Bubblewrap, configure an Android application ID and signing, and produce the current Play submission bundle. A TWA displays the site through a compatible browser; it does not replace the web audio implementation. Android builds can use Windows with the required JDK/Android SDK. [Chrome TWA guide](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start)
- Publish `/.well-known/assetlinks.json` on the website, linking the package to its signing certificate; use the Play App Signing certificate for Play installs. Failed Digital Asset Links verification falls back to a Custom Tab with browser UI. The owner needs domain/deployment access and protected signing credentials. [Ownership verification](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start#enable_asset_links)
- The owner needs a verified Play Console account: **US$25 one-time registration**, with applicable local payment/tax conditions checked at signup. New personal accounts created after 13 November 2023 must have at least **12 testers opted into a closed test continuously for 14 days**, then apply for production access; satisfying the numbers is not automatic approval. [Account setup](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en), [testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)

## iOS: thin website wrapper

- Build a signed iOS host around `WKWebView`, configure microphone usage text and capture-permission handling, and test audio activation, interruptions, navigation and lifecycle on an actual iPhone. Web content reuse does not establish equivalent browser/media behavior. [Capture permission delegate](https://developer.apple.com/documentation/webkit/wkuidelegate/webview(_:requestmediacapturepermissionfor:initiatedbyframe:type:decisionhandler:))
- App Review guideline 4.2 requires sufficient app functionality and explicitly addresses repackaged websites. A useful translation workflow may support the case, but acceptance cannot be promised; document its native value before choosing this route. Supply a working backend and reviewer access to the tester gate. [App Review guidelines](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)
- The owner needs Apple Developer Program membership: **US$99 per membership year**, or local currency where available; regional pricing and eligibility vary. Enrollment requires identity verification; organizations also need legal-entity details and a D-U-N-S Number. Prepare signing, App Store Connect metadata, screenshots, support and privacy URLs. [Enrollment](https://developer.apple.com/programs/enroll/)
- Local iOS development needs a Mac with Xcode. A macOS cloud build service is an alternative to owning the build machine, subject to its setup/signing requirements and charges; Apple's Xcode Cloud initial workflow setup itself uses Xcode. Neither route replaces physical-device testing. [Xcode Cloud setup](https://developer.apple.com/documentation/xcode/configuring-your-first-xcode-cloud-workflow)

## React Native client

- Proposed reuse: the portable TypeScript conversation core, provider protocol code and existing trusted credential server. Implement native screens, microphone capture, translated-audio playback, storage and lifecycle adapters; browser DOM/Web Audio adapters cannot be carried over directly. Preserve playback gating, user-initiated resume/reconnect and the interaction/empty-turn guards. This is an engineering plan, not a completed portability test.
- Android local builds require the Android toolchain; local iOS builds require Mac/Xcode/CocoaPods. Expo EAS can build iOS in the cloud from another operating system, including projects with native code, but requires an Expo account, Apple membership and signing/provisioning. Check current cloud quotas/pricing before approval; no paid service is authorized by this plan. [React Native environment](https://reactnative.dev/docs/set-up-your-environment), [Expo local/cloud build distinction](https://docs.expo.dev/more/expo-cli/), [EAS Build](https://expo.dev/services/build)
- React Native still needs the same store accounts, testing, signing, listings and review. It offers control over native media integration at the cost of maintaining another client; it does not establish translation quality or guarantee background microphone operation.

## Owner prerequisites, in order

1. Fund/configure provider access securely and complete [live checks](live-check.md) plus [physical-phone acceptance](acceptance.md); do not treat fixtures as either result.
2. Decide whether store distribution is needed; choose the legal account owner, enrollment region and approved account/build costs. Do not enroll or purchase until that decision.
3. Arrange website/signing access, real devices and testers; for iOS choose Mac/Xcode or a suitable cloud build workflow. Keep signing secrets and provider keys outside the client and repository.
4. Prepare store listings, reviewer access, privacy/support URLs and accurate data disclosures. Review actual provider transmission/retention before answering; “we do not save audio” does not alone settle store declarations. Play requires Data Safety for closed/open/production tracks; Apple requires app privacy details for submission. [Play Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), [Apple app privacy](https://developer.apple.com/app-store/app-privacy-details/)
