$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

Write-Host ""
Write-Host "  Vastushilp Studio Portal - Clean Restart" -ForegroundColor White
Write-Host "  ----------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# 1. Stop any process listening on port 3000
Write-Host "[1/4] Stopping running portal server on port 3000..." -ForegroundColor Cyan
$listeners = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($listeners) {
  $portOwners = $listeners | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($procId in $portOwners) {
    try {
      Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    } catch {}
  }
  Start-Sleep -Seconds 1
  Write-Host "  Stopped old server." -ForegroundColor Green
} else {
  Write-Host "  No server was running on port 3000." -ForegroundColor DarkGray
}

# 2. Rebuild Next.js production bundle with latest changes
Write-Host "[2/4] Rebuilding portal (pnpm build)..." -ForegroundColor Cyan
& pnpm build
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "  Build failed (exit code $LASTEXITCODE)." -ForegroundColor Red
  Read-Host "Press Enter to exit"
  exit 1
}
Write-Host "  Build complete." -ForegroundColor Green

# 3. Start fresh Next.js production server on port 3000
Write-Host "[3/4] Starting fresh portal server on port 3000..." -ForegroundColor Cyan
Start-Process -FilePath "powershell.exe" `
  -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot'; pnpm start" `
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

if ($ready) {
  Write-Host "  Server listening on http://localhost:3000" -ForegroundColor Green
} else {
  Write-Host "  Server is still starting up. Check the minimized PowerShell window." -ForegroundColor Yellow
}

# 4. Keep existing Tailscale Funnel or start it if not running
Write-Host "[4/4] Checking Tailscale Funnel..." -ForegroundColor Cyan
$funnelRunning = Get-CimInstance Win32_Process -Filter "Name = 'tailscale.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -match "funnel" }

if ($funnelRunning) {
  Write-Host "  Tailscale Funnel is already active — your HTTPS link is live with the new build." -ForegroundColor Green
  Write-Host ""
  Read-Host "Press Enter to close this window"
} else {
  $tsPath = $null
  $tsCmd = Get-Command tailscale -ErrorAction SilentlyContinue
  if ($tsCmd) { $tsPath = $tsCmd.Source }
  elseif (Test-Path "C:\Program Files\Tailscale\tailscale.exe") { $tsPath = "C:\Program Files\Tailscale\tailscale.exe" }

  if ($tsPath) {
    Write-Host "  Starting Tailscale Funnel on port 3000..." -ForegroundColor Cyan
    & $tsPath funnel 3000
  } else {
    Write-Host "  Tailscale not found. Portal is available locally at http://localhost:3000" -ForegroundColor Yellow
    Read-Host "Press Enter to close this window"
  }
}
