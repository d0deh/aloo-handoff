# Aloo · ألوو

**Two people, one phone, two languages.** Each person chooses the language they speak. One asks a question aloud. The other sees and hears the translation and can answer on the same phone. Aloo opens in Arabic with an Arabic–English conversation, Gemini translation, and a button for each speaker.

**[اقرأ دليل المشروع بالعربية](docs/handoff/start-ar.md)** · **[Open the tester preview](https://alo-next.d0deh7.workers.dev)** · **[Build it locally](docs/handoff/run-and-operate.md)**

<img src="docs/handoff/screens/home-ar.png" alt="Arabic Home screen with the two languages selected" width="210"> <img src="docs/handoff/screens/source-en.png" alt="Upright view showing the speaker's Arabic question" width="210"> <img src="docs/handoff/screens/reader-en.png" alt="English translation in the listener's reading view" width="210">

These images follow one scripted question through version **1.2**. The words in the pictures are test dialogue. The [illustrated design tour](docs/handoff/design.md) also shows the across-the-table view, where the far half turns toward the other person.

## Start here

If you have five minutes, open the [tester guide in Arabic or English](docs/tester-guide.md), then look at [what was verified](docs/handoff/verification.md). To try a real conversation, the project owner supplies tester access separately. Reading this repository or running its automated tests requires no translation subscription.

| What would you like to understand? | Where to go |
| --- | --- |
| What happens from the first tap to the spoken reply? | [Follow a conversation through the system](docs/handoff/architecture.md) |
| Why these colours, controls, layouts and Arabic type? | [Design, accessibility and screen tour](docs/handoff/design.md) · [Design specifications](DESIGN.md) |
| What is the difference between Gemini, GPT and GPT Voice? Where do words and audio go? | [Provider paths, API contracts, privacy and limits](docs/handoff/api.md) |
| How do I install it, run the tests, configure it or maintain the preview? | [Setup, operation and troubleshooting](docs/handoff/run-and-operate.md) |
| What actually worked, and what still needs a phone or a listener? | [Verification and open questions](docs/handoff/verification.md) |
| How did Tarjimak become Aloo? Which experiments informed it? | [Development history and research](docs/handoff/history-and-research.md) |
| Where are the original briefs, design alternatives, measurements and archived test tools? | [Archive map and provenance](docs/handoff/archive-map.md) |
| Where should I start reading code? | [Repository map](docs/handoff/source-map.md) |

## One example

Imagine the Arabic speaker asking **وين المدخل؟** (“Where is the entrance?”). They tap the Arabic control and speak. Aloo shows the source words, sends microphone audio to the selected translation service and plays the English reply for the other person. In the default Gemini Tap mode, selecting the English control for the answer tells Aloo which way to translate next. When that answer is rendered in Arabic with the Saudi voice selected, Aloo also relays the translated Arabic sentence to Google's speech model.

The turn-based modes coordinate the microphone and speaker so the phone can play the translation without treating its own reply as the next speaker. A separate GPT Voice path uses one hands-free realtime call. Captions and replay audio live in the active conversation. Ending clears the exchange. Preferences and content-free timing records can remain on the device. [Audio and session walkthrough](docs/handoff/architecture.md) · [Data inventory](docs/handoff/api.md)

## Which version is this?

This handoff follows the **18 November 2026** Aloo 1.2 application commit [`35a623a`](https://github.com/d0deh/aloo-handoff/commit/35a623ae671f2bfba1da60303963e6bae661b6d2). On **2 December 2026**, the original GitHub `redesign` branch, desktop checkout and version shown by the hosted preview agreed. The handoff's `main` adds the reader guides and recovered project materials. Open "Commits" to follow the original implementation. The historical layout harness has its own [archive branch](https://github.com/d0deh/aloo-handoff/tree/archive/layout-harness).

The older [engineering README](DEVELOPMENT-NOTES.md), [release journal](docs/run-report.md), and [original laptop setup](LAPTOP_SETUP.md) preserve the language and decisions of earlier phases. Use the guides above for current controls, defaults and clone instructions.
