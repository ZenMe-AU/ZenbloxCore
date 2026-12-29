# Shared helpers for the PAW desktop shortcuts (dot-sourced by them).
# Settings: paw-tools.json next to this file, written by deployPaw
# (scripts/Install-PawDesktopTools.ps1). Logs: %LOCALAPPDATA%\Zenblox\logs.
$ErrorActionPreference = 'Stop'
$script:PawConfig = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'paw-tools.json') -Raw | ConvertFrom-Json
$script:PawLogDir = Join-Path $env:LOCALAPPDATA 'Zenblox\logs'
New-Item -ItemType Directory -Force -Path $script:PawLogDir | Out-Null

function Write-PawLog([string] $Log, [string] $Message, [string] $Color) {
    $file = Join-Path $script:PawLogDir $Log
    if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).Length -gt 1MB) { Move-Item -LiteralPath $file "$file.old" -Force }
    Add-Content -LiteralPath $file -Encoding UTF8 -Value ('{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message)
    if ($Color) { Write-Host $Message -ForegroundColor $Color } else { Write-Host $Message }
}

# Maps the Artifact Keeper read-only share to the configured drive letter (P:)
# for this session and returns the share's UNC root. Not persistent on purpose:
# a saved mapping reconnects at the next sign-in before the cloud Kerberos
# ticket exists, and Explorer then shows a broken drive.
function Connect-PawShare([string] $Log) {
    $root = [string]$script:PawConfig.shareRoot
    $letter = [string]$script:PawConfig.driveLetter
    if ($letter) {
        $drive = $letter.TrimEnd(':') + ':'
        for ($i = 1; $i -le 4; $i++) {
            $disk = Get-CimInstance -ClassName Win32_LogicalDisk -Filter "DeviceID='$drive'" -ErrorAction SilentlyContinue
            if ($disk -and $disk.ProviderName -ieq $root) { return $root }
            if ($disk) { & net.exe use $drive /delete /y 2>&1 | Out-Null }
            $out = & net.exe use $drive $root /persistent:no 2>&1
            if ($LASTEXITCODE -eq 0) {
                Write-PawLog $Log "mapped $drive to $root"
                return $root
            }
            Write-PawLog $Log "map $drive attempt ${i}: $(($out | Where-Object { $_ }) -join ' ')"
            Start-Sleep -Seconds 5
        }
    }
    if (Test-Path -LiteralPath $root) { return $root }
    throw "Cannot reach the approved files at $root. Wait a minute and try again; if it keeps failing, sign out and back in."
}

function Wait-PawClose([int] $ExitCode) {
    Write-Host ''
    Read-Host 'Press Enter to close this window' | Out-Null
    exit $ExitCode
}
