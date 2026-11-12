# Generate short, non-sensitive speech samples using Windows' installed voices.
# Run from any folder: powershell -File scripts/generate-speech.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$aloFixtureDir = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../tests/fixtures/speech'))
[IO.Directory]::CreateDirectory($aloFixtureDir) | Out-Null
$aloSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $aloVoices = @($aloSynth.GetInstalledVoices() | Where-Object Enabled | ForEach-Object VoiceInfo)
    $aloEnglish = $aloVoices | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1
    if (-not $aloEnglish) { throw 'An English speech voice is required to generate the fallback samples.' }
    $aloRequests = @(
        @{ language='en'; sentence='Where is the entrance?'; fallbackSentence='Where is the entrance?' },
        @{ language='ar'; sentence='أين المدخل؟'; fallbackSentence='The entrance is over there.' },
        @{ language='zh'; sentence='入口在哪里？'; fallbackSentence='Please show me the way.' }
    )
    $aloSamples = @()
    foreach ($aloRequest in $aloRequests) {
        $aloVoice = $aloVoices | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq $aloRequest.language } | Select-Object -First 1
        $aloFallback = -not [bool]$aloVoice
        if ($aloFallback) { $aloVoice = $aloEnglish }
        $aloSentence = if ($aloFallback) { $aloRequest.fallbackSentence } else { $aloRequest.sentence }
        $aloSynth.SelectVoice($aloVoice.Name)
        $aloFormat = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
        $aloFile = "$($aloRequest.language).wav"
        $aloSynth.SetOutputToWaveFile((Join-Path $aloFixtureDir $aloFile), $aloFormat)
        $aloSynth.Speak($aloSentence)
        $aloSynth.SetOutputToNull()
        $aloSamples += [ordered]@{ requestedLanguage=$aloRequest.language; spokenLanguage=$aloVoice.Culture.TwoLetterISOLanguageName; fallback=$aloFallback; voice=$aloVoice.Name; sentence=$aloSentence; file=$aloFile }
    }
    $aloManifest = [ordered]@{ engine='Windows System.Speech'; sampleRate=24000; channels=1; bitsPerSample=16; samples=$aloSamples }
    $aloJson = $aloManifest | ConvertTo-Json -Depth 5
    [IO.File]::WriteAllText((Join-Path $aloFixtureDir 'manifest.json'), $aloJson + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
    $aloSamples | ForEach-Object { [PSCustomObject]$_ } | Select-Object requestedLanguage, spokenLanguage, fallback, file | Format-Table
} finally { $aloSynth.Dispose() }
