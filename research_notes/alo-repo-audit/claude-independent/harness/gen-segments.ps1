# Synthesises each fixture segment offline with Windows System.Speech (16 kHz PCM16 mono)
# and records word-boundary offsets. No network. Output: fixtures/segments/*.wav + segments.json
param([string]$Out = "$PSScriptRoot\fixtures\segments")
Add-Type -AssemblyName System.Speech
New-Item -ItemType Directory -Force $Out | Out-Null
$segments = Get-Content "$PSScriptRoot\segments.txt" | Where-Object { $_ -and -not $_.StartsWith('#') }
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$result = @()
foreach ($line in $segments) {
  $id, $voice, $text = $line -split '\|', 3
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.SelectVoice($voice)
  $words = New-Object System.Collections.ArrayList
  Register-ObjectEvent -InputObject $s -EventName SpeakProgress -SourceIdentifier "p$id" | Out-Null
  $s.SetOutputToWaveFile("$Out\$id.wav", $fmt)
  $s.Speak($text)
  $s.SetOutputToNull()
  foreach ($e in (Get-Event -SourceIdentifier "p$id")) {
    [void]$words.Add(@{ text = $e.SourceEventArgs.Text; ms = $e.SourceEventArgs.AudioPosition.TotalMilliseconds })
    Remove-Event -EventIdentifier $e.EventIdentifier
  }
  Unregister-Event -SourceIdentifier "p$id"
  $s.Dispose()
  $result += @{ id = $id; voice = $voice; text = $text; words = $words }
}
$result | ConvertTo-Json -Depth 5 | Out-File -Encoding utf8 "$Out\..\segments.json"
"$($result.Count) segments"
