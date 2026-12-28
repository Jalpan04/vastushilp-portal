$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

Write-Host ""
Write-Host "  Vastushilp Studio Portal - Dev Mode (Live Reload)" -ForegroundColor White
Write-Host "  -------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# Stop any server currently on port 3000
$listeners = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($listeners) {
  $portOwners = $listeners | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($procId in $portOwners) {
    try {
      Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    } catch {}
  }
  Start-Sleep -Seconds 1
}

# Print local & Wi-Fi LAN URL
$lanIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object {
    $_.IPAddress -notlike "127.*" -and
    $_.IPAddress -notlike "169.254.*" -and
    $_.IPAddress -notlike "192.168.56.*" -and
    $_.InterfaceAlias -notlike "*Tailscale*" -and
    $_.InterfaceAlias -notlike "*VirtualBox*"
  } |
  Select-Object -First 1 -ExpandProperty IPAddress

Write-Host "  Local URL  : http://localhost:3000" -ForegroundColor Green
if ($lanIp) {
  Write-Host "  Office URL : http://${lanIp}:3000" -ForegroundColor Green
}
Write-Host ""
Write-Host "  Changes auto-refresh in your browser. Close this window to stop." -ForegroundColor DarkGray
Write-Host ""

& pnpm dev
