# ---------------------------------------------------------------------------
# Starts Work Progress Tracker as a desktop app (used by the desktop shortcut).
#
# 1. Rebuilds the app if the source code changed since the last build.
# 2. Starts a small local web server on http://localhost:4173 in the
#    background (only if it isn't already running).
# 3. Opens the app in its own window (Edge "app mode" – no tabs, no address bar).
#
# Always the same address (port 4173), because the browser keeps your data
# per address – a different port would look like an empty app.
# ---------------------------------------------------------------------------
$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$url = 'http://localhost:4173'
Set-Location $projectDir

function Test-Server {
    try {
        Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2 | Out-Null
        return $true
    } catch {
        return $false
    }
}

if (-not (Test-Server)) {
    # Rebuild if there is no build yet, or if any source file is newer than it.
    $built = Join-Path $projectDir 'dist\index.html'
    $needsBuild = -not (Test-Path $built)
    if (-not $needsBuild) {
        $builtTime = (Get-Item $built).LastWriteTime
        $newer = Get-ChildItem -Path (Join-Path $projectDir 'src'), (Join-Path $projectDir 'public') -Recurse -File |
            Where-Object { $_.LastWriteTime -gt $builtTime } | Select-Object -First 1
        $needsBuild = [bool]$newer
    }
    if ($needsBuild) {
        & npm.cmd run build | Out-Null
    }

    # Start the server hidden; it keeps running in the background.
    $vite = Join-Path $projectDir 'node_modules\vite\bin\vite.js'
    Start-Process -FilePath 'node' -ArgumentList "`"$vite`" preview --port 4173 --strictPort" `
        -WorkingDirectory $projectDir -WindowStyle Hidden

    # Wait up to ~20 seconds for it to answer
    for ($i = 0; $i -lt 40 -and -not (Test-Server); $i++) { Start-Sleep -Milliseconds 500 }
}

# Open in its own app window: Edge first, Chrome as a fallback.
#
# The app gets its OWN browser profile folder (next to the project, on the same
# drive). This makes it a separate browser instance, so:
#  - a hidden Edge running in the background can't "swallow" the click
#    (that made the shortcut do nothing), and
#  - your tracker data is stored on this drive, not on C:.
$profileDir = Join-Path (Split-Path -Parent $projectDir) 'app-browser-data'
$browserArgs = @(
    "--app=$url",
    "--user-data-dir=`"$profileDir`"",
    '--no-first-run',
    '--no-default-browser-check'
)

$candidates = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

$title = 'Work Progress Tracker'
$wsh = New-Object -ComObject WScript.Shell

# Is an app window already open? Then just bring it to the front.
if ($wsh.AppActivate($title)) { exit }

if (-not $browser) {
    Start-Process $url # last resort: the default browser
    exit
}

# Processes of the app's OWN browser instance (recognised by its profile
# folder). Your normal Edge windows are never touched.
function Get-AppBrowserProcesses {
    Get-CimInstance Win32_Process |
        Where-Object { $_.CommandLine -and $_.CommandLine -like "*$profileDir*" }
}

function Wait-ForWindow([int]$seconds) {
    for ($i = 0; $i -lt $seconds * 2; $i++) {
        Start-Sleep -Milliseconds 500
        if ($wsh.AppActivate($title)) { return $true }
    }
    return $false
}

Start-Process -FilePath $browser -ArgumentList $browserArgs
if (-not (Wait-ForWindow 10)) {
    # The app's browser instance is stuck in the background without a window:
    # close only that instance and try once more.
    Get-AppBrowserProcesses | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 1
    Start-Process -FilePath $browser -ArgumentList $browserArgs
    [void](Wait-ForWindow 10)
}
