# Sets up the "PAW approved apps" task on a PAW session host. Run as SYSTEM by
# deployPaw (azurerm_virtual_machine_run_command "paw-apps", session_hosts.tf)
# on every session host whenever APPROVED_STORAGE_ACCOUNT is set. Idempotent.
#
# PAW_WINGET_AUTO_INSTALL = true:
#   C:\Program Files\Zenblox\PawApps\Update-PawApps.ps1 (the task's script; what
#   it installs is described there) and settings.json; the task
#   \Zenblox\PAW approved apps runs it as SYSTEM 5 minutes after every start-up
#   and every 4 hours (each session host up to 30 minutes later, so they do not
#   all download at once). The first run starts right away.
#   Program Files, not ProgramData: users cannot create or change anything
#   there, and the task runs this code as SYSTEM.
# PAW_WINGET_AUTO_INSTALL = false: the task and that folder are removed.
#
# It also owns the two machine policies winget needs for recipes on a PAW
# (until 2026-12-07 set by Install-PawDesktopTools.ps1): on while the task or
# the "Install approved apps (winget)" shortcut (PAW_WINGET_SHORTCUT) is on,
# back to the Windows default when both are off.
#
# Inputs are variables defined above this script by deployPaw, like
# Install-PawDesktopTools.ps1:
#   $ZbAutoInstall     'true' / 'false'
#   $ZbWingetPolicy    'true' / 'false'
#   $ZbStorageAccount  approved-files storage account (APPROVED_STORAGE_ACCOUNT)
#   $ZbClientId        client ID of the session hosts' identity for the task ('' when off)
#   $ZbTaskScript      base64 of scripts/paw-apps/Update-PawApps.ps1
$ErrorActionPreference = 'Stop'

foreach ($name in 'ZbAutoInstall', 'ZbWingetPolicy', 'ZbStorageAccount', 'ZbClientId', 'ZbTaskScript') {
    if ($null -eq (Get-Variable -Name $name -ValueOnly -ErrorAction SilentlyContinue)) { throw "input `$$name is not set" }
}
$auto = $ZbAutoInstall -eq 'true'
$policy = $ZbWingetPolicy -eq 'true'

# winget: allow installs from local manifest files (machine policy, Desktop App Installer ADMX).
$appInstaller = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppInstaller'
if ($policy) {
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
# them start; SmartScreen stays on.
$associations = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Associations'
$lowRisk = '.exe;.msi'
if ($policy) {
    if (-not (Test-Path $associations)) { New-Item -Path $associations -Force | Out-Null }
    Set-ItemProperty -Path $associations -Name 'LowRiskFileTypes' -Value $lowRisk -Type String
    Write-Output "attachment policy: $lowRisk are low-risk file types"
}
elseif ((Get-ItemProperty -Path $associations -Name 'LowRiskFileTypes' -ErrorAction SilentlyContinue).LowRiskFileTypes -eq $lowRisk) {
    Remove-ItemProperty -Path $associations -Name 'LowRiskFileTypes'
    Write-Output 'attachment policy: low-risk file types back to the default'
}

$taskPath = '\Zenblox\'
$taskName = 'PAW approved apps'
$dir = Join-Path $env:ProgramFiles 'Zenblox\PawApps'
if (-not $auto) {
    if (Get-ScheduledTask -TaskPath $taskPath -TaskName $taskName -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Confirm:$false
        Write-Output "task removed: $taskPath$taskName"
    }
    if (Test-Path -LiteralPath $dir) { Remove-Item -LiteralPath $dir -Recurse -Force; Write-Output "removed $dir" }
    return
}
if ($ZbStorageAccount -notmatch '^[a-z0-9]{3,24}$') { throw "StorageAccount must be a storage account name, got '$ZbStorageAccount'" }
if ($ZbClientId -notmatch '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$') { throw "ClientId must be a GUID, got '$ZbClientId'" }

New-Item -ItemType Directory -Force -Path $dir | Out-Null
$taskScript = Join-Path $dir 'Update-PawApps.ps1'
[IO.File]::WriteAllBytes($taskScript, [Convert]::FromBase64String($ZbTaskScript))
[pscustomobject]@{ storageAccount = $ZbStorageAccount; container = 'private'; clientId = $ZbClientId } |
    ConvertTo-Json | Set-Content -LiteralPath (Join-Path $dir 'settings.json') -Encoding ASCII
Write-Output "wrote $taskScript and settings.json (storage $ZbStorageAccount, container private)"

$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$action = New-ScheduledTaskAction -Execute $powershell -Argument "-NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$taskScript`""
$atStartup = New-ScheduledTaskTrigger -AtStartup
$atStartup.Delay = 'PT5M'
$next = (Get-Date).Date.AddHours((Get-Date).Hour + 1)
$every4h = New-ScheduledTaskTrigger -Once -At $next -RepetitionInterval (New-TimeSpan -Hours 4) -RandomDelay (New-TimeSpan -Minutes 30)
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 3) `
    -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Action $action -Trigger $atStartup, $every4h `
    -Principal $principal -Settings $settings -Force `
    -Description "Installs the Required apps approved in Artifact Keeper and updates the apps this PC already has (deployPaw PAW_WINGET_AUTO_INSTALL). Result: $dir\last-run.json" | Out-Null
Write-Output "task: $taskPath$taskName (SYSTEM, 5 minutes after start-up and every 4 hours)"
Start-ScheduledTask -TaskPath $taskPath -TaskName $taskName
Write-Output "first run started; result in $dir\last-run.json"
