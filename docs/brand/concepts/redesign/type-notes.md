# Type specimen review

[Open the specimen](type-specimen.png). Rendered and visually inspected on 2026-11-13 in Chromium 158.0.8127.18 at 1560 px wide. Standalone HTML used the installed WOFF2 files; no app build, provider call or external request was needed. The 54 cells cover Arabic, English and Urdu at 13, 15, 18, 28, 34 and 48 px, each at 400/500/600. The final two rows cover diacritics, light surfaces, mixed direction and intentional system fallbacks.

Readex Pro is unsuitable as the only Arabic/Urdu family: its cmap lacks **ٹ U+0679, ک U+06A9, ہ U+06C1 and ے U+06D2**. All four exist in the shipped Noto Sans Arabic. Chromium's actual Urdu proof uses only Noto Sans Arabic (27 glyphs); the identical Readex-first proof splits into Readex (12 glyphs) and Noto Sans Arabic (14 glyphs). A successful browser render can therefore hide Readex's coverage problem.

The installed Noto WOFF2 files were checked separately from their larger source TTFs. Their combined cmap covers every character in the current Arabic/Urdu participant copy; Noto Sans covers every character in the current English/French/Spanish/Turkish/Indonesian copy. HarfBuzz shaping of the installed Arabic font reports zero missing glyphs for the fixed Arabic and Urdu strings at all three weights, with contextual joining substitutions observed each time. These are bounded checks of the actual strings, not a claim of universal Unicode coverage.

Visually, Arabic joins and vowel marks remain distinct at all requested sizes, the Urdu letters retain their dots/marks and connecting forms, and neither inspected board nor cells clip or overflow. At 13 px the dense Arabic/Urdu details are necessarily quieter than Latin; reserve this size for brief secondary labels. The 18 px controls and 34–48 px captions have a coherent weight relationship. At 48 px the English sample wraps, and the Urdu sample wraps at 500/600; the requested 1.15/1.35 caption leading leaves the lines separate. Noto is functional and more neutral than Readex; it is not a source of the product's personality, and the voice/light composition must carry that.

Chinese uses Microsoft YaHei and Hindi/Bengali use Nirmala UI on this Windows machine (plus Segoe UI punctuation/spaces). These observed system fallbacks are readable in the specimen; they will vary on physical iOS/Android. Urdu here uses Noto's Arabic sans forms, not Nastaliq. Native reader preference and real-device shaping remain unverified.

Reproduction scratch: `C:/Users/Admin/Documents/ChatGPT/ALO OPS/work/redesign/render-type.mjs`, `check-type.py`, `type-coverage.json`, `type-browser.json`. The HTML embeds local fonts and blocks external traffic. Full and enlarged 400-weight/diacritic proofs were opened during review. Screenshot source is real browser-rendered text, not generated raster lettering.

- Installed Noto Sans SHA-256: `1f7f37a28562b9fee29f863bbfae4427f6c4adb241c86330b3d158a8cfa7c435`
- Installed Noto Sans Arabic SHA-256: `238993971ff328d7f66d9f22716620fb458ea5adf163a32b0c9e1c3ce040e9ec`
