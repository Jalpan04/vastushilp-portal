$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

$ServerMarker = "SangathPortalServer"
$RootPattern = [regex]::Escape($PSScriptRoot)

function Stop-AllPortalProcesses {
  # 1. Stop any process listening on port 3000 and its process tree
  $listeners = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
  if ($listeners) {
    $portOwners = $listeners | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $portOwners) {
      try {
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
      } catch {}
    }
  }

  # 2. Stop any spawned PowerShell/cmd/node wrapper windows belonging to this portal
  $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object {
      $_.ProcessId -ne $PID -and
      $_.Name -in @("powershell.exe", "pwsh.exe", "cmd.exe", "node.exe") -and
      (
        ($_.CommandLine -and $_.CommandLine -match $ServerMarker) -or
        ($_.CommandLine -and $_.CommandLine -match $RootPattern -and $_.CommandLine -match "pnpm\s+start|pnpm\s+dev|next-server|next\s+start|next\s+dev")
      )
    }

  foreach ($p in $procs) {
    try {
      Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    } catch {}
  }

  # Also stop any orphaned PowerShell window titled "Sangath Portal Server"
  Get-Process -Name "powershell", "pwsh" -ErrorAction SilentlyContinue |
    Where-Object { $_.Id -ne $PID -and $_.MainWindowTitle -like "*Sangath Portal*" } |
    ForEach-Object {
      try {
        Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
      } catch {}
    }
}

Write-Host ""
Write-Host "  Vastushilp Studio Portal - Clean Restart" -ForegroundColor White
Write-Host "  ----------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# 1. Stop all existing portal servers and wrapper windows
Write-Host "[1/3] Stopping all running portal windows and servers..." -ForegroundColor Cyan
Stop-AllPortalProcesses
Start-Sleep -Seconds 1
Write-Host "  All old portal processes stopped." -ForegroundColor Green

# 2. Rebuild Next.js production bundle with latest changes
Write-Host "[2/3] Rebuilding portal (pnpm build)..." -ForegroundColor Cyan
& pnpm build
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "  Build failed (exit code $LASTEXITCODE)." -ForegroundColor Red
  Read-Host "Press Enter to exit"
  exit 1
}
Write-Host "  Build complete." -ForegroundColor Green

# 3. Start ONE fresh portal server (auto-closes window when stopped; no -NoExit)
Write-Host "[3/3] Starting fresh portal server on port 3000..." -ForegroundColor Cyan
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
