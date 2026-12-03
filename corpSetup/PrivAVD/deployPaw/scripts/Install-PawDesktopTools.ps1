# Installs the PAW desktop tools on a session host (machine-wide, run as
# SYSTEM by deployPaw's azurerm_virtual_machine_run_command "paw-desktop-tools").
# Idempotent.
#
# Nothing runs at sign-in. Every user gets shortcuts on the public desktop and
# starts them when they choose; none needs admin rights:
#   Approved files (P)             - maps the Artifact Keeper read-only share
#                                    for the session and opens it
#   Install developer tools        - installs the tools in
#                                    Installers\paw-user-tools.json for that
#                                    user (PAW_DEV_TOOLS_SHORTCUT)
#   Install approved apps (winget) - winget install --manifest, per user, for
#                                    every package in Manifests\ (PAW_WINGET_SHORTCUT)
# The scripts live in C:\ProgramData\Zenblox\PawTools (read-only for users).
# Machine policies: winget local manifest files allowed and .exe/.msi as
# low-risk file types (PAW_WINGET_SHORTCUT); VS Code updates and telemetry off
# and Windows long paths on (either switch).
# Also removes the earlier sign-in task (HKLM Run value ZenbloxPawSignIn and
# C:\ProgramData\Zenblox\PawSignIn), which installed the tools at every sign-in.
#
# Inputs are variables defined above this script by deployPaw (session_hosts.tf),
# not a param() block, because the user scripts travel inside the run command as
# base64 text:
#   $ZbShareRoot    \\<account>.file.core.windows.net\<share>
#   $ZbDriveLetter  drive letter for the share, '' = open the UNC path instead
#   $ZbUserTools    'true' / 'false'
#   $ZbWingetApps   'true' / 'false'
#   $ZbFiles        @{ '<file name>' = '<base64 content>'; ... }
$ErrorActionPreference = 'Stop'

foreach ($name in 'ZbShareRoot', 'ZbDriveLetter', 'ZbUserTools', 'ZbWingetApps', 'ZbFiles') {
    if ($null -eq (Get-Variable -Name $name -ValueOnly -ErrorAction SilentlyContinue)) { throw "input `$$name is not set" }
}
if ($ZbShareRoot -notmatch '^\\\\[^\\]+\\[^\\]+$') { throw "ShareRoot must look like \\host\share, got '$ZbShareRoot'" }
$userTools = $ZbUserTools -eq 'true'
$wingetApps = $ZbWingetApps -eq 'true'

$dir = Join-Path $env:ProgramData 'Zenblox\PawTools'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
# ProgramData lets standard users create files in subfolders; this folder holds
# code every user runs, so only SYSTEM and Administrators may change it.
& icacls.exe $dir /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-32-545:(OI)(CI)RX' | Out-Null
if ($LASTEXITCODE -ne 0) { throw "icacls failed on $dir" }

foreach ($file in $ZbFiles.Keys) {
    [IO.File]::WriteAllBytes((Join-Path $dir $file), [Convert]::FromBase64String($ZbFiles[$file]))
    Write-Output "wrote $file"
}
[pscustomobject]@{ shareRoot = $ZbShareRoot; driveLetter = $ZbDriveLetter } |
    ConvertTo-Json | Set-Content -Path (Join-Path $dir 'paw-tools.json') -Encoding ASCII
Write-Output "settings: share $ZbShareRoot, drive '$ZbDriveLetter'"

# The earlier sign-in task is retired: tools install only when a user asks.
$run = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
if ($null -ne (Get-ItemProperty -Path $run -Name 'ZenbloxPawSignIn' -ErrorAction SilentlyContinue)) {
    Remove-ItemProperty -Path $run -Name 'ZenbloxPawSignIn'
    Write-Output 'removed the old sign-in task (Run key ZenbloxPawSignIn)'
}
$old = Join-Path $env:ProgramData 'Zenblox\PawSignIn'
if (Test-Path $old) { Remove-Item -LiteralPath $old -Recurse -Force; Write-Output "removed $old" }

# Shortcuts on the public desktop (every user sees them; users cannot change them).
$desktop = [Environment]::GetFolderPath('CommonDesktopDirectory')
$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$shell = New-Object -ComObject WScript.Shell
function Set-Shortcut([string] $Name, [string] $Script, [bool] $Wanted, [string] $Icon, [string] $Description, [switch] $Hidden) {
    $path = Join-Path $desktop "$Name.lnk"
    if (-not $Wanted) {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force; Write-Output "shortcut removed: $Name" }
        return
    }
    $style = if ($Hidden) { '-WindowStyle Hidden ' } else { '' }
    $lnk = $shell.CreateShortcut($path)
    $lnk.TargetPath = $powershell
    $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass $style-File `"$(Join-Path $dir $Script)`""
    $lnk.IconLocation = $Icon
    $lnk.Description = $Description
    $lnk.Save()
    Write-Output "shortcut: $Name"
}
$filesName = if ($ZbDriveLetter) { "Approved files ($($ZbDriveLetter.TrimEnd(':')))" } else { 'Approved files' }
Get-ChildItem -LiteralPath $desktop -Filter 'Approved files*.lnk' | Where-Object { $_.BaseName -ne $filesName } | Remove-Item -Force
Set-Shortcut $filesName 'Open-PawShare.ps1' $true "$env:SystemRoot\explorer.exe,0" 'Opens the files approved in Artifact Keeper (read-only)' -Hidden
Set-Shortcut 'Install developer tools' 'Install-PawDeveloperTools.ps1' $userTools "$env:SystemRoot\System32\msiexec.exe,0" 'Installs the developer tools for you, without admin rights'
Set-Shortcut 'Install approved apps (winget)' 'Install-PawWingetApps.ps1' $wingetApps "$env:SystemRoot\System32\msiexec.exe,0" 'Installs the approved winget packages for you, without admin rights'

# winget: allow installs from local manifest files (machine policy, Desktop App Installer ADMX).
$appInstaller = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppInstaller'
if ($wingetApps) {
    # Create the key only when missing: New-Item -Force on an existing key wipes its values.
    if (-not (Test-Path $appInstaller)) { New-Item -Path $appInstaller -Force | Out-Null }
    Set-ItemProperty -Path $appInstaller -Name 'EnableLocalManifestFiles' -Value 1 -Type DWord
    Write-Output 'winget policy: local manifest files allowed'
}
elseif ($null -ne (Get-ItemProperty -Path $appInstaller -Name 'EnableLocalManifestFiles' -ErrorAction SilentlyContinue)) {
    Remove-ItemProperty -Path $appInstaller -Name 'EnableLocalManifestFiles'
    Write-Output 'winget policy: local manifest files back to the default (off)'
}

# winget leaves every download marked as from the internet (its own
# Mark-of-the-Web removal fails on 24H2), so with no internet Windows holds
# .exe/.msi installers (Git, VS Code) at a "run this file?" prompt nobody can
# answer. Attachment Manager policy "Inclusion list for low file types" lets
# them start; SmartScreen stays on. Removed again when the switch is off.
$associations = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Associations'
$lowRisk = '.exe;.msi'
if ($wingetApps) {
    if (-not (Test-Path $associations)) { New-Item -Path $associations -Force | Out-Null }
    Set-ItemProperty -Path $associations -Name 'LowRiskFileTypes' -Value $lowRisk -Type String
    Write-Output "attachment policy: $lowRisk are low-risk file types"
}
elseif ((Get-ItemProperty -Path $associations -Name 'LowRiskFileTypes' -ErrorAction SilentlyContinue).LowRiskFileTypes -eq $lowRisk) {
    Remove-ItemProperty -Path $associations -Name 'LowRiskFileTypes'
    Write-Output 'attachment policy: low-risk file types back to the default'
}

if ($userTools -or $wingetApps) {
    $vscode = 'HKLM:\SOFTWARE\Policies\Microsoft\VSCode'
    if (-not (Test-Path $vscode)) { New-Item -Path $vscode -Force | Out-Null }
    Set-ItemProperty -Path $vscode -Name 'UpdateMode' -Value 'none' -Type String
    Set-ItemProperty -Path $vscode -Name 'TelemetryLevel' -Value 'off' -Type String
    Set-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name 'LongPathsEnabled' -Value 1 -Type DWord
    Write-Output 'VS Code policy: updates none, telemetry off; long paths on'
}
