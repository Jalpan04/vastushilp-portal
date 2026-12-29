$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

$ServerMarker = "SangathPortalServer"
$RootPattern = [regex]::Escape($PSScriptRoot)

Write-Host ""
Write-Host "  Vastushilp Studio Portal" -ForegroundColor White
Write-Host "  ------------------------" -ForegroundColor DarkGray
Write-Host ""

# 1. Build only if .next does not exist
if (-not (Test-Path (Join-Path $PSScriptRoot ".next\BUILD_ID"))) {
  Write-Host "[1/2] Building portal (first run)..." -ForegroundColor Cyan
  & pnpm build
  if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "  Build failed (exit code $LASTEXITCODE)." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
  }
  Write-Host "  Build complete." -ForegroundColor Green
} else {
  Write-Host "[1/2] Production build found." -ForegroundColor Green
}

# 2. Start ONE portal server if port 3000 is not already listening
$portBusy = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if (-not $portBusy) {
  Write-Host "[2/2] Starting portal server on port 3000..." -ForegroundColor Cyan
  $safeRoot = $PSScriptRoot.Replace("'", "''")
  $serverCmd = "`$host.UI.RawUI.WindowTitle = '$ServerMarker'; Set-Location '$safeRoot'; pnpm start"
  Start-Process -FilePath "powershell.exe" `
    -ArgumentList "-NoProfile", "-Command", $serverCmd `
    -WindowStyle Minimized

  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    $check = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
    if ($check) {
      $ready = $true
      break
    }
  }
} else {
  $ready = $true
  Write-Host "[2/2] Portal server is already running on port 3000." -ForegroundColor Green
}

$lanIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object {
    $_.IPAddress -notlike "127.*" -and
    $_.IPAddress -notlike "169.254.*" -and
    $_.IPAddress -notlike "192.168.56.*" -and
    $_.InterfaceAlias -notmatch "WSL|Hyper-V|vEthernet|VMware|VirtualBox|Loopback"
  } |
  Select-Object -First 1 -ExpandProperty IPAddress

Write-Host ""
if ($ready) {
  Write-Host "  Local URL:  http://localhost:3000" -ForegroundColor Green
  if ($lanIp) {
    Write-Host "  Office URL: http://$($lanIp):3000" -ForegroundColor Green
  }
  Write-Host ""
  Write-Host "  Closing this window in 2 seconds..." -ForegroundColor DarkGray
  Start-Sleep -Seconds 2
} else {
  Write-Host "  Server is still starting up. Check the minimized $ServerMarker window." -ForegroundColor Yellow
  Write-Host ""
  Read-Host "Press Enter to close this window"
}
