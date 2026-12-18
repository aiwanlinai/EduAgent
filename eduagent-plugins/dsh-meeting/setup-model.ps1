param([ValidateSet('tiny','base','small')][string]$Model='base',[string]$Python=$env:MEETING_PYTHON)
$ErrorActionPreference='Stop'
$root=Join-Path $HOME '.edu-meeting'
$venv=Join-Path $root 'venv'
$dest=Join-Path $root "models\$Model"
Write-Host "Downloads faster-whisper from PyPI and Systran/faster-whisper-$Model from Hugging Face to $root."
if ((Read-Host 'Continue? Type YES') -cne 'YES') { exit 0 }
if (!$Python) { $Python=(& py -3.12 -I -c 'import sys; print(sys.executable)') }
if (!$Python -or !(Test-Path -LiteralPath $Python -PathType Leaf)) { throw 'Pass -Python with an absolute Python 3.12 executable path.' }
$exe=Join-Path $venv 'Scripts\python.exe'
if (!(Test-Path -LiteralPath $exe)) {
    & $Python -I -m venv $venv
    if ($LASTEXITCODE) { throw 'Failed to create the virtual environment.' }
}
& $exe -I -m pip install 'faster-whisper>=1.1,<2' 'huggingface-hub>=0.24,<2'
if ($LASTEXITCODE) { throw 'Dependency installation failed.' }
& $exe -I -c "import sys; from huggingface_hub import snapshot_download; from faster_whisper import WhisperModel; snapshot_download('Systran/faster-whisper-'+sys.argv[1], local_dir=sys.argv[2]); WhisperModel(sys.argv[2],device='cpu',compute_type='int8',local_files_only=True)" $Model $dest
if ($LASTEXITCODE) { throw 'Download or offline model validation failed.' }
Write-Host "Ready. Restart the host. Explicit host settings override automatic detection: MEETING_PYTHON=$exe MEETING_MODEL_PATH=$dest"
