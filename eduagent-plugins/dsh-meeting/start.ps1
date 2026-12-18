$ErrorActionPreference='Stop'
$origin=Read-Host 'EduAgent origin (copy exactly from Meeting > Connection, e.g. http://127.0.0.1:3299)'
if ($origin -notmatch '^https?://(localhost|127\.0\.0\.1)(:\d{1,5})?$') { throw 'Expected a trusted local EduAgent origin' }
$env:MEETING_ORIGIN=$origin
$env:MEETING_PORT='8765'
$whisper=Join-Path $PSScriptRoot '../../dist/EduWork-0.4.15/EduWork/resources/product/r/a'
if (!$env:MEETING_WHISPER_DIR -and !$env:MEETING_MODEL_PATH -and (Test-Path "$whisper/whisper-cli.exe")) {
  $env:MEETING_WHISPER_DIR=(Resolve-Path $whisper).Path
}
python -B (Join-Path $PSScriptRoot 'speech/server.py')
