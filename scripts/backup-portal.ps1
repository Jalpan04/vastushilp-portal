param(
  [int]$KeepDays = 30
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $Root "data"
$DbPath = Join-Path $DataDir "portal.db"
$FilesDir = Join-Path $DataDir "files"
$BackupsRoot = Join-Path $DataDir "backups"

if (!(Test-Path $DbPath)) {
  Write-Error "Database not found at $DbPath"
  exit 1
}

$Stamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$TargetDir = Join-Path $BackupsRoot $Stamp
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

$BackupDb = Join-Path $TargetDir "portal.db"
$env:SANGATH_DB_SRC = $DbPath
$env:SANGATH_DB_DST = $BackupDb

Push-Location $Root
try {
  node -e "const Database = require('better-sqlite3'); const db = new Database(process.env.SANGATH_DB_SRC, { readonly: true }); db.backup(process.env.SANGATH_DB_DST).then(() => { db.close(); const chk = new Database(process.env.SANGATH_DB_DST, { readonly: true }); const row = chk.prepare('PRAGMA integrity_check').get(); chk.close(); const val = Object.values(row)[0]; if (val !== 'ok') { console.error('Integrity check failed:', val); process.exit(1); } console.log('SQLite backup integrity: ok'); }).catch((e) => { console.error(e); process.exit(1); });"
  if ($LASTEXITCODE -ne 0) {
    throw "SQLite backup failed"
  }
} finally {
  Remove-Item Env:SANGATH_DB_SRC -ErrorAction SilentlyContinue
  Remove-Item Env:SANGATH_DB_DST -ErrorAction SilentlyContinue
  Pop-Location
}

if (Test-Path $FilesDir) {
  Copy-Item -Path $FilesDir -Destination (Join-Path $TargetDir "files") -Recurse -Force
}

if (Test-Path $BackupsRoot) {
  $Cutoff = (Get-Date).AddDays(-$KeepDays)
  Get-ChildItem -Path $BackupsRoot -Directory | Where-Object { $_.LastWriteTime -lt $Cutoff } | Remove-Item -Recurse -Force
}

Write-Host "Backup complete: $TargetDir"
