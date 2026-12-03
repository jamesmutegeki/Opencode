# Keeps the FCC proxy (free-claude-code on port 8082) available.
#
# The proxy runs as a systemd user unit inside the Ubuntu WSL distro, so it
# lives and dies with that distro. WSL shuts the distro down roughly 20-30
# seconds after boot once no wsl.exe client session remains, which silently
# takes the proxy down with it even though the systemd unit is enabled and
# the user manager has linger enabled.
#
# This script is the HEALTH CHECK only. It verifies the proxy answers on port
# 8082 and, if it does not, boots the distro so systemd starts
# fcc-server.service and waits for the port to come up.
#
# The long-lived wsl.exe client session that actually holds the distro open is
# a separate scheduled task, "FCC proxy keepalive (WSL)", so that this script
# always terminates and the task scheduler never inherits a child process that
# never exits.
#
# Installed at %USERPROFILE%\.local\bin\start-fcc-proxy.ps1 and registered by
# scripts\register-fcc-proxy-tasks.ps1.
$ErrorActionPreference = 'SilentlyContinue'

$port = 8082
$url = "http://127.0.0.1:$port/admin/api/status"
$wsl = "$env:WINDIR\System32\wsl.exe"

function Test-Proxy {
    try {
        $r = Invoke-WebRequest $url -TimeoutSec 4 -UseBasicParsing
        return ($r.StatusCode -eq 200)
    } catch {
        return $false
    }
}

# Fast path: already up, nothing to do.
if (Test-Proxy) { exit 0 }

# Booting the distro starts systemd, which starts fcc-server.service
# (enabled in ~/.config/systemd/user/default.target.wants).
& $wsl -d Ubuntu -u root -- /bin/true | Out-Null

$deadline = (Get-Date).AddSeconds(120)
while ((Get-Date) -lt $deadline) {
    if (Test-Proxy) { exit 0 }
    Start-Sleep -Seconds 3
}

exit 1
