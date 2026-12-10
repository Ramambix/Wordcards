$ErrorActionPreference = "Stop"
$pgBin = "C:\Program Files\PostgreSQL\15\bin"
$dataDir = Join-Path $PSScriptRoot "..\.pgdata"

& "$pgBin\pg_ctl.exe" -D $dataDir stop
