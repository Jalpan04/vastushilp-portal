$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

Write-Host ""
Write-Host "  Vastushilp Studio Portal (Tailscale Funnel)" -ForegroundColor White
Write-Host "  -------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# 1. Build only if .next does not exist
if (-not (Test-Path (Join-Path $PSScriptRoot ".next\BUILD_ID"))) {
  Write-Host "[1/4] Building portal (first run)..." -ForegroundColor Cyan
  pnpm build
} else {
  Write-Host "[1/4] Production build found." -ForegroundColor Green
}

# 2. Check / install Tailscale
$ts = Get-Command tailscale -ErrorAction SilentlyContinue
if (-not $ts) {
  Write-Host "[2/4] Installing Tailscale (one-time setup)..." -ForegroundColor Cyan
  winget install --id Tailscale.Tailscale --accept-source-agreements --accept-package-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
  $ts = Get-Command tailscale -ErrorAction SilentlyContinue
  if (-not $ts -and (Test-Path "C:\Program Files\Tailscale\tailscale.exe")) {
    $ts = Get-Command "C:\Program Files\Tailscale\tailscale.exe"
  }
} else {
  Write-Host "[2/4] Tailscale ready." -ForegroundColor Green
}

if (-not $ts) {
  Write-Host "  Tailscale was not found yet. Close this window and double-click Start Portal.bat again." -ForegroundColor Yellow
  Pause
  exit 1
}

# 3. Start Next.js production server if port 3000 is not already listening
$portBusy = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if (-not $portBusy) {
  Write-Host "[3/4] Starting local portal server on port 3000..." -ForegroundColor Cyan
  Start-Process -FilePath "powershell.exe" `
    -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot'; pnpm start" `
    -WindowStyle Minimized
  Start-Sleep -Seconds 3
} else {
  Write-Host "[3/4] Local server already running on port 3000." -ForegroundColor Green
}

# 4. Ensure signed into Tailscale & start permanent Funnel
Write-Host "[4/4] Checking Tailscale login..." -ForegroundColor Cyan
& $ts.Source status *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host "  Opening browser to sign in to Tailscale (one-time)..." -ForegroundColor Yellow
  & $ts.Source up
}

Write-Host ""
Write-Host "  Starting permanent public HTTPS link via Tailscale Funnel..." -ForegroundColor Cyan
Write-Host "  (If prompted to enable Funnel, open the URL Tailscale prints and click Enable.)" -ForegroundColor DarkGray
Write-Host "  Local URL: http://localhost:3000" -ForegroundColor White
Write-Host ""

& $ts.Source funnel 3000
