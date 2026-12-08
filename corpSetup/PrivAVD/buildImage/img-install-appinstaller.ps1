#requires -RunAsAdministrator
# Installs a current App Installer (winget) for every user of the PAW image.
#
# Why: the Windows 11 24H2 multi-session marketplace image ships App Installer
# 1.26.509 (winget 1.11). On a PAW that winget fails every
# "winget install --manifest" with 0x8A150001 at its download security check
# (IAttachmentExecute), as SYSTEM and as users. App Installer 1.29.380 passes
# it (tested 2026-12-03 on a 24H2 VM behind the PAW firewall rules). App
# Installer is part of Windows, not a developer tool: it is provisioned here,
# and every user gets it at first sign-in.
#
# The build VM has internet (the only moment in the image's life that does).
# The files come from the winget-cli GitHub release and must match the SHA256
# values pinned below. Newer release: change $Release and the three hashes
# (GitHub shows a SHA256 for every release asset).
#
# Older versions still installed for a build-time user are removed at the end,
# so sysprep does not stop on "installed for a user, but not provisioned for
# all users".
#
# Windows can drop the provisioning between the image capture and a session
# host's first boot (erv16, 2026-12-04: provisioned at build, gone on the
# deployed host, only the unregistrable x64 files left, so nobody had winget).
# So the image also keeps its own copy of the release files in
# C:\ProgramData\Zenblox\AppInstaller (admins/SYSTEM write, users read), plus
# a startup task (SYSTEM) that provisions App Installer again from that copy
# whenever it is missing. Users then get winget at their next sign-in, and the
# PAW winget shortcut can install it for one user from the same copy.
#
# Sign-in: on 24H2 a new user gets App Installer "on demand" (state Installed)
# but no winget command until the package is registered for them (tested
# 2026-12-04 on a VM from the finished image). A sign-in task (any user, runs as
# that user, hidden, in the background) registers it when the user has no
# winget yet: about 20 seconds, once per user. Log per user:
# %LOCALAPPDATA%\Zenblox\logs\paw-winget-register.log
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Release = 'v1.29.380'
$MinVersion = [version]'1.29.379.0'   # App Installer package version in that release
$Files = [ordered]@{
    'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle' = '65DEA9C01CE08EE7B763366B27C0E651F97DB857C11CA9B9C301826C10092F2E'
    'DesktopAppInstaller_Dependencies.zip'                    = 'BA875AFE9D190F61218985AC0292A99D1DB710BF93E13C68944CA9D89F0D82D1'
    'e53e159d00e04f729cc2180cffd1c02e_License1.xml'           = 'BCB15118EC47DF24E3E6013A7006147C3A15B3A8104ED660FE87C8B4ED01F485'
}
$Work = Join-Path $env:SystemRoot 'Temp\appinstaller'
$BundleVersion = [version]'2026.917.151.0'   # what Get-AppxProvisionedPackage reports for that release
$Keep = Join-Path $env:ProgramData 'Zenblox\AppInstaller'
$TaskName = 'PAW App Installer repair'
$TaskPath = '\Zenblox\'
$LogonTaskName = 'PAW winget for this user'

function Write-Phase([string] $Message) {
    Write-Host ">> $Message" -ForegroundColor Cyan
}

function Get-AppInstallerState {
    Get-AppxPackage -AllUsers -Name 'Microsoft.DesktopAppInstaller' | ForEach-Object {
        $users = @($_.PackageUserInformation | ForEach-Object { "$($_.UserSecurityId.Username)=$($_.InstallState)" }) -join ';'
        "  $($_.Version) [$users]"
    }
}

function Save-ReleaseFiles {
    Write-Phase "Downloading App Installer $Release from GitHub"
    New-Item -ItemType Directory -Force -Path $Work | Out-Null
    $base = "https://github.com/microsoft/winget-cli/releases/download/$Release"
    foreach ($name in $Files.Keys) {
        $target = Join-Path $Work $name
        & curl.exe -sSfL --retry 5 --retry-delay 5 --max-time 1800 -o $target "$base/$name"
        if ($LASTEXITCODE -ne 0) { throw "download failed (curl exit $LASTEXITCODE): $base/$name" }
        $hash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
        if ($hash -ne $Files[$name]) { throw "SHA256 mismatch for $name : expected $($Files[$name]), got $hash" }
        Write-Host "  $name OK ($([math]::Round((Get-Item -LiteralPath $target).Length / 1MB, 1)) MB, SHA256 matches)"
    }
}

function Install-AppInstaller {
    Write-Phase 'Provisioning App Installer for all users'
    Write-Host '  before:'
    Get-AppInstallerState | Write-Host
    $deps = Join-Path $Work 'deps'
    Expand-Archive -LiteralPath (Join-Path $Work 'DesktopAppInstaller_Dependencies.zip') -DestinationPath $deps -Force
    $x64 = @(Get-ChildItem -LiteralPath $deps -Recurse -File |
        Where-Object { $_.FullName -match '\\x64\\' -and $_.Extension -in '.appx', '.msix' } |
        ForEach-Object FullName)
    if ($x64.Count -eq 0) { throw 'no x64 dependency packages in DesktopAppInstaller_Dependencies.zip' }
    Write-Host "  dependencies: $(($x64 | ForEach-Object { Split-Path $_ -Leaf }) -join ', ')"
    $script:DependencyFiles = $x64
    Add-AppxProvisionedPackage -Online `
        -PackagePath (Join-Path $Work 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle') `
        -DependencyPackagePath $x64 `
        -LicensePath (Join-Path $Work 'e53e159d00e04f729cc2180cffd1c02e_License1.xml') | Out-Null
    $provisioned = @(Get-AppxProvisionedPackage -Online | Where-Object DisplayName -eq 'Microsoft.DesktopAppInstaller' | ForEach-Object Version)
    Write-Host "  provisioned: $($provisioned -join ', ')"
}

function Save-RepairCopy {
    Write-Phase "Keeping a copy for the startup repair task in $Keep"
    New-Item -ItemType Directory -Force -Path $Keep | Out-Null
    # Only admins and SYSTEM may change what a SYSTEM task runs; users read.
    $acl = New-Object System.Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    $inherit = [System.Security.AccessControl.InheritanceFlags]'ContainerInherit, ObjectInherit'
    $none = [System.Security.AccessControl.PropagationFlags]::None
    foreach ($rule in @(
            @('S-1-5-18', 'FullControl'),       # SYSTEM
            @('S-1-5-32-544', 'FullControl'),   # Administrators
            @('S-1-5-32-545', 'ReadAndExecute') # Users
        )) {
        $sid = New-Object System.Security.Principal.SecurityIdentifier($rule[0])
        $acl.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($sid, $rule[1], $inherit, $none, 'Allow')))
    }
    Set-Acl -LiteralPath $Keep -AclObject $acl
    $depsKeep = Join-Path $Keep 'deps'
    New-Item -ItemType Directory -Force -Path $depsKeep | Out-Null
    Copy-Item -LiteralPath (Join-Path $Work 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle') -Destination $Keep -Force
    Copy-Item -LiteralPath (Join-Path $Work 'e53e159d00e04f729cc2180cffd1c02e_License1.xml') -Destination $Keep -Force
    foreach ($d in $script:DependencyFiles) { Copy-Item -LiteralPath $d -Destination $depsKeep -Force }

    $repair = @'
# Provisions App Installer (winget) for every user again when Windows has
# dropped it. Runs at startup as SYSTEM (task \Zenblox\PAW App Installer repair),
# from the copy the image build left in this folder. Log: repair.log here.
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $dir 'repair.log'
$want = [version]'__BUNDLE_VERSION__'
function Write-Log([string] $m) {
    if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 200KB) { Remove-Item -LiteralPath $log -Force }
    Add-Content -LiteralPath $log -Value ('{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m)
}
try {
    $have = @(Get-AppxProvisionedPackage -Online | Where-Object { $_.DisplayName -eq 'Microsoft.DesktopAppInstaller' -and [version]$_.Version -ge $want })
    if ($have.Count -gt 0) { Write-Log "ok: App Installer $($have[0].Version) is provisioned"; exit 0 }
    Write-Log 'App Installer is not provisioned - provisioning it from the image copy'
    Add-AppxProvisionedPackage -Online `
        -PackagePath (Join-Path $dir 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle') `
        -DependencyPackagePath @(Get-ChildItem -LiteralPath (Join-Path $dir 'deps') -File | ForEach-Object FullName) `
        -LicensePath (Join-Path $dir 'e53e159d00e04f729cc2180cffd1c02e_License1.xml') | Out-Null
    $now = @(Get-AppxProvisionedPackage -Online | Where-Object DisplayName -eq 'Microsoft.DesktopAppInstaller' | ForEach-Object Version)
    Write-Log "provisioned again: $($now -join ', ') (users get it at their next sign-in)"
}
catch {
    Write-Log "FAILED: $($_.Exception.Message)"
    exit 1
}
'@
    $repair = $repair.Replace('__BUNDLE_VERSION__', $BundleVersion.ToString())
    $repairScript = Join-Path $Keep 'Repair-PawAppInstaller.ps1'
    [System.IO.File]::WriteAllText($repairScript, $repair, (New-Object System.Text.UTF8Encoding($false)))

    $action = New-ScheduledTaskAction -Execute 'powershell.exe' `
        -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$repairScript`""
    $trigger = New-ScheduledTaskTrigger -AtStartup
    $principal = New-ScheduledTaskPrincipal -UserId 'S-1-5-18' -LogonType ServiceAccount -RunLevel Highest
    $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -StartWhenAvailable
    Register-ScheduledTask -TaskName $TaskName -TaskPath $TaskPath -Action $action -Trigger $trigger `
        -Principal $principal -Settings $settings -Force | Out-Null
    Write-Host "  copy kept, startup task $TaskPath$TaskName registered"

    $userScript = @'
# Makes winget usable for the signed-in user (task \Zenblox\PAW winget for this
# user, at every sign-in, runs as that user). Does nothing when the user
# already has winget. Log: %LOCALAPPDATA%\Zenblox\logs\paw-winget-register.log
$ErrorActionPreference = 'Stop'
$alias = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'
if (Test-Path -LiteralPath $alias) { exit 0 }
$logDir = Join-Path $env:LOCALAPPDATA 'Zenblox\logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'paw-winget-register.log'
function Write-Log([string] $m) { Add-Content -LiteralPath $log -Value ('{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) }
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
try {
    Add-AppxPackage -RegisterByFamilyName -MainPackage 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe'
    Write-Log 'App Installer registered for this user'
}
catch {
    Write-Log "registering failed ($($_.Exception.Message.Split([char]10)[0].Trim())) - installing from $dir"
    try {
        $deps = @(Get-ChildItem -LiteralPath (Join-Path $dir 'deps') -File | ForEach-Object FullName)
        Add-AppxPackage -Path (Join-Path $dir 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle') -DependencyPath $deps
        Write-Log 'App Installer installed for this user from the image copy'
    }
    catch { Write-Log "FAILED: $($_.Exception.Message)"; exit 1 }
}
for ($i = 0; $i -lt 15 -and -not (Test-Path -LiteralPath $alias); $i++) { Start-Sleep -Seconds 2 }
Write-Log "winget command present: $(Test-Path -LiteralPath $alias)"
'@
    $userScriptPath = Join-Path $Keep 'Register-PawWinget.ps1'
    [System.IO.File]::WriteAllText($userScriptPath, $userScript, (New-Object System.Text.UTF8Encoding($false)))
    $logonAction = New-ScheduledTaskAction -Execute 'powershell.exe' `
        -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$userScriptPath`""
    $logonTrigger = New-ScheduledTaskTrigger -AtLogOn
    $usersGroup = New-ScheduledTaskPrincipal -GroupId 'S-1-5-32-545' -RunLevel Limited
    $logonSettings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    Register-ScheduledTask -TaskName $LogonTaskName -TaskPath $TaskPath -Action $logonAction -Trigger $logonTrigger `
        -Principal $usersGroup -Settings $logonSettings -Force | Out-Null
    Write-Host "  sign-in task $TaskPath$LogonTaskName registered"
}

function Remove-OldUserCopies {
    # A build-time user that still has the old version installed would stop
    # sysprep. Remove those copies; users get the provisioned version.
    Write-Phase 'Removing older App Installer copies installed for build-time users'
    $old = @(Get-AppxPackage -AllUsers -Name 'Microsoft.DesktopAppInstaller' | Where-Object {
            [version]$_.Version -lt $MinVersion -and
            @($_.PackageUserInformation | Where-Object { "$($_.InstallState)" -eq 'Installed' }).Count -gt 0
        })
    if ($old.Count -eq 0) { Write-Host '  none'; return }
    foreach ($p in $old) {
        Write-Host "  removing $($p.PackageFullName)"
        Remove-AppxPackage -AllUsers -Package $p.PackageFullName
    }
}

function Test-AppInstaller {
    Write-Phase 'Checking the result'
    Write-Host '  after:'
    Get-AppInstallerState | Write-Host
    $new = @(Get-AppxPackage -AllUsers -Name 'Microsoft.DesktopAppInstaller' | Where-Object { [version]$_.Version -ge $MinVersion })
    if ($new.Count -eq 0) { throw "App Installer $MinVersion or newer is not on the image after provisioning" }
    $stillOld = @(Get-AppxPackage -AllUsers -Name 'Microsoft.DesktopAppInstaller' | Where-Object {
            [version]$_.Version -lt $MinVersion -and
            @($_.PackageUserInformation | Where-Object { "$($_.InstallState)" -eq 'Installed' }).Count -gt 0
        })
    if ($stillOld.Count -gt 0) { throw "an older App Installer is still installed for a user (sysprep would stop): $($stillOld.PackageFullName -join ', ')" }
    if (-not (Get-ScheduledTask -TaskName $TaskName -TaskPath $TaskPath -ErrorAction SilentlyContinue)) { throw "startup task $TaskPath$TaskName is missing" }
    if (-not (Get-ScheduledTask -TaskName $LogonTaskName -TaskPath $TaskPath -ErrorAction SilentlyContinue)) { throw "sign-in task $TaskPath$LogonTaskName is missing" }
    Write-Host "  App Installer $($new[0].Version) is provisioned for every user." -ForegroundColor Green
}

Save-ReleaseFiles
Install-AppInstaller
Save-RepairCopy
Remove-OldUserCopies
Test-AppInstaller
Remove-Item -LiteralPath $Work -Recurse -Force -ErrorAction SilentlyContinue
Write-Phase 'App Installer done'
