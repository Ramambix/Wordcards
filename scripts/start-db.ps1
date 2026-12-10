$ErrorActionPreference = "Stop"
$pgBin = "C:\Program Files\PostgreSQL\15\bin"
$dataDir = Join-Path $PSScriptRoot "..\.pgdata"
$logDir = Join-Path $PSScriptRoot "..\.pgdata-logs"
$logFile = Join-Path $logDir "postgres.log"

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$status = & "$pgBin\pg_ctl.exe" -D $dataDir status 2>&1
if ($LASTEXITCODE -eq 0) {
  Write-Output "PostgreSQL already running on port 5433"
  exit 0
}

& "$pgBin\pg_ctl.exe" -D $dataDir -l $logFile start
if ($LASTEXITCODE -ne 0) {
  throw "Failed to start PostgreSQL"
}

Write-Output "PostgreSQL started on port 5433"
