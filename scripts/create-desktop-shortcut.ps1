# Creates a "Work Progress Tracker" shortcut on your desktop with the app logo.
# Run with:  npm run shortcut
$projectDir = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath('Desktop') # also works when the Desktop is in OneDrive
$shortcutPath = Join-Path $desktop 'Work Progress Tracker.lnk'

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$shortcut.Arguments = '"' + (Join-Path $projectDir 'scripts\start-app.vbs') + '"'
$shortcut.WorkingDirectory = $projectDir
$shortcut.IconLocation = (Join-Path $projectDir 'public\app.ico') + ',0'
$shortcut.Description = 'Open Work Progress Tracker'
$shortcut.Save()
Write-Output "Shortcut created: $shortcutPath"
