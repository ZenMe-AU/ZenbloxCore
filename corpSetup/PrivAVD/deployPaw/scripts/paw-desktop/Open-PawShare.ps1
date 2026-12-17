# Desktop shortcut "Approved files" on a PAW session host: maps the Artifact
# Keeper read-only share (P:) for this session and opens it in Explorer.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'PawShare.ps1')
try {
    $root = Connect-PawShare 'paw-share.log'
    $letter = [string]$script:PawConfig.driveLetter
    $target = if ($letter) { $letter.TrimEnd(':') + ':\' } else { $root }
    Start-Process -FilePath (Join-Path $env:SystemRoot 'explorer.exe') -ArgumentList $target
}
catch {
    $null = (New-Object -ComObject WScript.Shell).Popup($_.Exception.Message, 0, 'Approved files', 48)
    exit 1
}
