# Handheld conversation structure

The owner pinned the existing two-light visual system and asked for structure rather than a new style. The built-in ImageGen board, [upright-concept.png](upright-concept.png), was generated before implementation on 13 November 2026. It is a reference only; no generated image or raster text ships in the UI.

Chosen direction: a slim five-icon toolbar, an open exchange thread, two coloured talk controls at the bottom, and a listener reading view. Wide screens use both people's columns rather than a narrow phone column. The board's extra icons and conversation logo were rejected because the brief specifies five controls and the existing system has no conversation logo. Readex Pro remains the outlined brand mark; the existing coordinated Noto text fonts retain Urdu coverage.

Prompt: a high-fidelity concept board for Alo with portrait idle, portrait exchange/history, listener takeover and wide landscape. Keep #0A0B0D, #131518, #F2F3F5, #8B9099, warm #FF7A3D and cool #3EC8FF; native Arabic/English labels, 48 px toolbar targets and 72 px bottom microphone controls. Source smaller above translation; earlier exchanges quiet, without chat bubbles. Listener text takes the available screen. No purple, glass, decorative shadows or marketing headings. Arabic sample: أين مدخل المحطة؟ English sample: Where is the station entrance?

The implementation uses HTML, CSS and authored SVG. Final judgement comes from rendered states and audio interactions, not resemblance to every detail of the generated board.
