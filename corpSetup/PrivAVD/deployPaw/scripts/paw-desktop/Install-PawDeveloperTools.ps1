# Desktop shortcut "Install developer tools" on a PAW session host.
# Runs as the signed-in user, without admin rights: maps the approved files
# (P:) and installs, for this user only, the tools listed in
# <share>\Installers\paw-user-tools.json (Install-PawUserTools.ps1 does the
# work). Safe to run again: tools that are already current are skipped.
param([switch] $NoPause)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'PawShare.ps1')
try { $Host.UI.RawUI.WindowTitle = 'Install developer tools' } catch { }

Write-Host 'Installing the developer tools for you from the approved files (P:).' -ForegroundColor Cyan
Write-Host 'The first time takes about 5 minutes; later runs only check. You can keep working.'
Write-Host ''
$code = 1
try {
    $root = Connect-PawShare 'paw-user-tools.log'
    # Show the installer's progress lines without their timestamps.
    & (Join-Path $PSScriptRoot 'Install-PawUserTools.ps1') -ShareRoot $root -WaitForShareSeconds 60 |
        ForEach-Object { Write-Host ($_ -replace '^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d ', '') }
    $code = $LASTEXITCODE
}
catch {
    Write-PawLog 'paw-user-tools.log' "FAILED - $($_.Exception.Message)" 'Red'
}
Write-Host ''
if ($code -eq 0) {
    Write-Host 'Done. Open a NEW terminal (or restart VS Code) to use the new commands.' -ForegroundColor Green
}
else {
    Write-Host "Something failed. Details: $env:LOCALAPPDATA\Zenblox\logs\paw-user-tools.log" -ForegroundColor Yellow
}
if ($NoPause) { exit $code }
Wait-PawClose $code
