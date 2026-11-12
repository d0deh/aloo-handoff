# Generate short, non-sensitive speech samples using Windows' installed voices.
# Run from any folder: powershell -File scripts/generate-speech.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$tarjimakFixtureDir = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../tests/fixtures/speech'))
[IO.Directory]::CreateDirectory($tarjimakFixtureDir) | Out-Null
$tarjimakSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $tarjimakVoices = @($tarjimakSynth.GetInstalledVoices() | Where-Object Enabled | ForEach-Object VoiceInfo)
    $tarjimakEnglish = $tarjimakVoices | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1
    if (-not $tarjimakEnglish) { throw 'An English speech voice is required to generate the fallback samples.' }
    $tarjimakRequests = @(
        @{ language='en'; sentence='Where is the entrance?'; fallbackSentence='Where is the entrance?' },
        @{ language='ar'; sentence='أين المدخل؟'; fallbackSentence='The entrance is over there.' },
        @{ language='zh'; sentence='入口在哪里？'; fallbackSentence='Please show me the way.' }
    )
    $tarjimakSamples = @()
    foreach ($tarjimakRequest in $tarjimakRequests) {
        $tarjimakVoice = $tarjimakVoices | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq $tarjimakRequest.language } | Select-Object -First 1
        $tarjimakFallback = -not [bool]$tarjimakVoice
        if ($tarjimakFallback) { $tarjimakVoice = $tarjimakEnglish }
        $tarjimakSentence = if ($tarjimakFallback) { $tarjimakRequest.fallbackSentence } else { $tarjimakRequest.sentence }
        $tarjimakSynth.SelectVoice($tarjimakVoice.Name)
        $tarjimakFormat = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
        $tarjimakFile = "$($tarjimakRequest.language).wav"
        $tarjimakSynth.SetOutputToWaveFile((Join-Path $tarjimakFixtureDir $tarjimakFile), $tarjimakFormat)
        $tarjimakSynth.Speak($tarjimakSentence)
        $tarjimakSynth.SetOutputToNull()
        $tarjimakSamples += [ordered]@{ requestedLanguage=$tarjimakRequest.language; spokenLanguage=$tarjimakVoice.Culture.TwoLetterISOLanguageName; fallback=$tarjimakFallback; voice=$tarjimakVoice.Name; sentence=$tarjimakSentence; file=$tarjimakFile }
    }
    $tarjimakManifest = [ordered]@{ engine='Windows System.Speech'; sampleRate=24000; channels=1; bitsPerSample=16; samples=$tarjimakSamples }
    $tarjimakJson = $tarjimakManifest | ConvertTo-Json -Depth 5
    [IO.File]::WriteAllText((Join-Path $tarjimakFixtureDir 'manifest.json'), $tarjimakJson + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
    $tarjimakSamples | ForEach-Object { [PSCustomObject]$_ } | Select-Object requestedLanguage, spokenLanguage, fallback, file | Format-Table
} finally { $tarjimakSynth.Dispose() }
