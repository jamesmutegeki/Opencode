# Registers the two scheduled tasks that keep the FCC proxy alive.
#
#   FCC proxy keepalive (WSL)   - runs `wsl.exe ... sleep infinity` at logon
#                                  and never exits. Its presence is what stops
#                                  WSL from tearing the distro down while the
#                                  proxy is still supposed to be serving.
#   FCC proxy autostart (WSL)   - health check at logon and every 10 minutes.
#                                  Verifies the proxy answers and boots the
#                                  distro if it does not.
#
# Run once as the user. Re-running it is safe: -Force overwrites both tasks.
$ErrorActionPreference = 'Stop'

$user = "$env:COMPUTERNAME\$env:USERNAME"
$healthScript = "$env:USERPROFILE\.local\bin\start-fcc-proxy.ps1"

# --- 0. install the health check, so this repo is the single source of truth -
$source = Join-Path $PSScriptRoot 'start-fcc-proxy.ps1'
New-Item -ItemType Directory -Force -Path (Split-Path $healthScript) | Out-Null
Copy-Item $source $healthScript -Force

# --- 1. keepalive: holds the WSL distro open --------------------------------
$kaName = 'FCC proxy keepalive (WSL)'
$kaAction = New-ScheduledTaskAction `
  -Execute "$env:WINDIR\System32\wsl.exe" `
  -Argument '-d Ubuntu -u root -- sleep infinity'
$kaTrigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$kaTrigger.Enabled = $true
$kaSettings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 999 `
  -RestartInterval (New-TimeSpan -Minutes 1)
$kaPrincipal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $kaName -Action $kaAction -Trigger $kaTrigger `
  -Settings $kaSettings -Principal $kaPrincipal -Force | Out-Null

# --- 2. health check: verifies the proxy, repeats every 10 minutes -----------
$hcName = 'FCC proxy autostart (WSL)'
$hcAction = New-ScheduledTaskAction `
  -Execute 'powershell.exe' `
  -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$healthScript`""
$hcLogon = New-ScheduledTaskTrigger -AtLogOn -User $user
$hcLogon.Enabled = $true
$hcRepeat = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
  -RepetitionInterval (New-TimeSpan -Minutes 10)
$hcRepeat.Enabled = $true
$hcSettings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 5) `
  -RestartCount 2 `
  -RestartInterval (New-TimeSpan -Minutes 1)
$hcPrincipal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $hcName -Action $hcAction -Trigger @($hcLogon, $hcRepeat) `
  -Settings $hcSettings -Principal $hcPrincipal -Force | Out-Null

Write-Host "Registered:"
Write-Host "  $kaName"
Write-Host "  $hcName"
