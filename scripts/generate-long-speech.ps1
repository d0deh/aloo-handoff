# Regenerate only the longer English experiment sample; preserve all short fixtures.
# Run from any folder: powershell -File scripts/generate-long-speech.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$tarjimakFixtureDir = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../tests/fixtures/speech'))
[IO.Directory]::CreateDirectory($tarjimakFixtureDir) | Out-Null
$tarjimakVoiceName = 'Microsoft David Desktop'
$tarjimakSentence = 'Please tell me where the nearest entrance is. I am waiting here with my family and we need directions.'
$tarjimakFile = Join-Path $tarjimakFixtureDir 'en-long.wav'
$tarjimakSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $tarjimakVoice = $tarjimakSynth.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Name -eq $tarjimakVoiceName } | Select-Object -First 1
    if (-not $tarjimakVoice) { throw 'Microsoft David Desktop is required to reproduce this sample.' }
    $tarjimakSynth.SelectVoice($tarjimakVoiceName)
    $tarjimakSynth.Rate = 0
    $tarjimakSynth.Volume = 100
    $tarjimakFormat = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
    $tarjimakSynth.SetOutputToWaveFile($tarjimakFile, $tarjimakFormat)
    $tarjimakSynth.Speak($tarjimakSentence)
    $tarjimakSynth.SetOutputToNull()
} finally { $tarjimakSynth.Dispose() }

# Locate the PCM data chunk rather than assuming a fixed WAV header length.
$tarjimakBytes = [IO.File]::ReadAllBytes($tarjimakFile)
$tarjimakDataBytes = 0
for ($tarjimakOffset = 12; $tarjimakOffset + 8 -le $tarjimakBytes.Length;) {
    $tarjimakChunkSize = [BitConverter]::ToUInt32($tarjimakBytes, $tarjimakOffset + 4)
    if ($tarjimakOffset + 8 + $tarjimakChunkSize -gt $tarjimakBytes.Length) { throw 'Invalid generated WAV chunk.' }
    if ([Text.Encoding]::ASCII.GetString($tarjimakBytes, $tarjimakOffset, 4) -eq 'data') { $tarjimakDataBytes = $tarjimakChunkSize }
    $tarjimakOffset += 8 + $tarjimakChunkSize + ($tarjimakChunkSize % 2)
}
$tarjimakDuration = $tarjimakDataBytes / (24000 * 2)
if ($tarjimakDuration -lt 6 -or $tarjimakDuration -gt 8) { throw 'The generated sample must be between 6 and 8 seconds.' }
$tarjimakMetadata = [ordered]@{
    requestedLanguage='en'; spokenLanguage='en'; fallback=$false
    voice=$tarjimakVoiceName; sentence=$tarjimakSentence; file='en-long.wav'
    engine='Windows System.Speech'; sampleRate=24000; channels=1; bitsPerSample=16
    rate=0; volume=100; durationSeconds=$tarjimakDuration
}
[IO.File]::WriteAllText((Join-Path $tarjimakFixtureDir 'en-long.json'), ($tarjimakMetadata | ConvertTo-Json) + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
[PSCustomObject]$tarjimakMetadata | Select-Object file, voice, durationSeconds
