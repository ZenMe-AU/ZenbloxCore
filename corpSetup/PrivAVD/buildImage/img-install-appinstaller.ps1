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
    Add-AppxProvisionedPackage -Online `
        -PackagePath (Join-Path $Work 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle') `
        -DependencyPackagePath $x64 `
        -LicensePath (Join-Path $Work 'e53e159d00e04f729cc2180cffd1c02e_License1.xml') | Out-Null
    $provisioned = @(Get-AppxProvisionedPackage -Online | Where-Object DisplayName -eq 'Microsoft.DesktopAppInstaller' | ForEach-Object Version)
    Write-Host "  provisioned: $($provisioned -join ', ')"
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
    Write-Host "  App Installer $($new[0].Version) is provisioned for every user." -ForegroundColor Green
}

Save-ReleaseFiles
Install-AppInstaller
Remove-OldUserCopies
Test-AppInstaller
Remove-Item -LiteralPath $Work -Recurse -Force -ErrorAction SilentlyContinue
Write-Phase 'App Installer done'
