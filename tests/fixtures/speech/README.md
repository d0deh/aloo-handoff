# OS speech fixtures

Generated locally on Windows with `scripts/generate-speech.ps1` using System.Speech, PCM16 mono 24 kHz. No provider was called. `manifest.json` records the actual sentence, voice and spoken language of each WAV.

Only English voices are installed on this PC. `ar.wav` and `zh.wav` therefore contain short **English fallback speech**, not Arabic or Mandarin. They exercise transport/audio delivery only; reverse-direction language detection and translation quality remain unverified. `en.wav` can still probe translated Arabic/Mandarin output and exact returned output language codes once live access is available.

After installing OS voices for Arabic/Mandarin, rerun the script and inspect the manifest before using results as language acceptance. The script automatically selects an installed matching voice; it does not download voices or contact a speech service.
