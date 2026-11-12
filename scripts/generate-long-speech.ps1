# Regenerate only the longer English experiment sample; preserve all short fixtures.
# Run from any folder: powershell -File scripts/generate-long-speech.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$aloFixtureDir = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../tests/fixtures/speech'))
[IO.Directory]::CreateDirectory($aloFixtureDir) | Out-Null
$aloVoiceName = 'Microsoft David Desktop'
$aloSentence = 'Please tell me where the nearest entrance is. I am waiting here with my family and we need directions.'
$aloFile = Join-Path $aloFixtureDir 'en-long.wav'
$aloSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $aloVoice = $aloSynth.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Name -eq $aloVoiceName } | Select-Object -First 1
    if (-not $aloVoice) { throw 'Microsoft David Desktop is required to reproduce this sample.' }
    $aloSynth.SelectVoice($aloVoiceName)
    $aloSynth.Rate = 0
    $aloSynth.Volume = 100
    $aloFormat = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
    $aloSynth.SetOutputToWaveFile($aloFile, $aloFormat)
    $aloSynth.Speak($aloSentence)
    $aloSynth.SetOutputToNull()
} finally { $aloSynth.Dispose() }

# Locate the PCM data chunk rather than assuming a fixed WAV header length.
$aloBytes = [IO.File]::ReadAllBytes($aloFile)
$aloDataBytes = 0
for ($aloOffset = 12; $aloOffset + 8 -le $aloBytes.Length;) {
    $aloChunkSize = [BitConverter]::ToUInt32($aloBytes, $aloOffset + 4)
    if ($aloOffset + 8 + $aloChunkSize -gt $aloBytes.Length) { throw 'Invalid generated WAV chunk.' }
    if ([Text.Encoding]::ASCII.GetString($aloBytes, $aloOffset, 4) -eq 'data') { $aloDataBytes = $aloChunkSize }
    $aloOffset += 8 + $aloChunkSize + ($aloChunkSize % 2)
}
$aloDuration = $aloDataBytes / (24000 * 2)
if ($aloDuration -lt 6 -or $aloDuration -gt 8) { throw 'The generated sample must be between 6 and 8 seconds.' }
$aloMetadata = [ordered]@{
    requestedLanguage='en'; spokenLanguage='en'; fallback=$false
    voice=$aloVoiceName; sentence=$aloSentence; file='en-long.wav'
    engine='Windows System.Speech'; sampleRate=24000; channels=1; bitsPerSample=16
    rate=0; volume=100; durationSeconds=$aloDuration
}
[IO.File]::WriteAllText((Join-Path $aloFixtureDir 'en-long.json'), ($aloMetadata | ConvertTo-Json) + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
[PSCustomObject]$aloMetadata | Select-Object file, voice, durationSeconds
