$ErrorActionPreference = "Stop"
$mongoRoot = Join-Path $PSScriptRoot "..\.tools"
$dataDir = Join-Path $PSScriptRoot "..\.mongo-data"
$logDir = Join-Path $PSScriptRoot "..\.mongo-data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

$mongod = Get-ChildItem -Path $mongoRoot -Filter "mongod.exe" -Recurse -ErrorAction SilentlyContinue |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $mongod) {
  $fromPath = Get-Command mongod -ErrorAction SilentlyContinue
  if ($fromPath) {
    $mongod = $fromPath.Source
  }
}

if (-not $mongod) {
  throw "mongod.exe не найден. Поставь MongoDB Community или распакуй архив в D:\itivp\.tools, либо пропиши Atlas URI в MONGO_URI."
}

$running = Get-NetTCPConnection -LocalPort 27017 -ErrorAction SilentlyContinue
if ($running) {
  Write-Output "MongoDB already running on port 27017"
  exit 0
}

Start-Process -FilePath $mongod -ArgumentList "--dbpath `"$dataDir`" --bind_ip 127.0.0.1 --port 27017" -WindowStyle Hidden
Start-Sleep -Seconds 2
Write-Output "MongoDB started on port 27017"
