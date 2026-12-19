# Desktop shortcut "Install approved apps (winget)" on a PAW session host.
# Runs as the signed-in user, without admin rights. Installs every winget
# app in the approved files' Apps folder that this user does not have yet, one
# at a time (Artifact Keeper stacks from before 2026-12-07: Manifests folder):
#     winget install --manifest P:\Apps\<App>\<Version> --scope user
# The Artifact Keeper publish job writes those manifests; their installers
# download from the PAW's private blob store. Only the newest version of each
# package is installed. What this script installed is remembered in
# %LOCALAPPDATA%\Zenblox\paw-winget-state.json, so a second run only installs
# what is new; winget's own "already installed" answer counts as done too.
# Needs App Installer 1.29.380 or newer (PAW image 2026-12) and the machine
# policies EnableLocalManifestFiles and LowRiskFileTypes (deployPaw PAW_WINGET_SHORTCUT).
# Log: %LOCALAPPDATA%\Zenblox\logs\paw-winget.log. Exit 0 = nothing failed.
param(
    [string] $ManifestRoot,   # default: <share>\Apps (older stacks: <share>\Manifests)
    [switch] $NoPause
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
. (Join-Path $PSScriptRoot 'PawShare.ps1')
$log = 'paw-winget.log'
$stateFile = Join-Path $env:LOCALAPPDATA 'Zenblox\paw-winget-state.json'
try { $Host.UI.RawUI.WindowTitle = 'Install approved apps (winget)' } catch { }

# winget exit codes (APPINSTALLER_CLI_ERROR_*) as PowerShell sees them (signed 32-bit).
$Done = @(0, -1978335189, -1978335135)   # ok, 0x8A15002B no newer version, 0x8A150061 already installed
$NoUserInstaller = -1978335216           # 0x8A150010 no installer fits (e.g. no per-user one)
$Why = @{
    -1978335231 = 'winget stopped at its download security check: this PC has an old App Installer (the PAW image needs 1.29.380 or newer) - use the Install developer tools shortcut'  # 0x8A150001
    -1978335230 = 'winget local manifests are not allowed on this PC (machine policy EnableLocalManifestFiles; deployPaw PAW_WINGET_SHORTCUT sets it)'  # 0x8A150002
    -1978335224 = 'download failed - the link in the manifest may have expired (the Artifact Keeper publish job renews them and must run daily), or this PC cannot reach the private blob store'  # 0x8A150008
    -1978335216 = 'no installer in the manifest fits this PC'                                    # 0x8A150010
    -1978335215 = 'the downloaded installer does not match the checksum in the manifest'         # 0x8A150011
    -1978335187 = 'the installer failed the security check - is the blob store a trusted site?'  # 0x8A15002D
    -2147023673 = 'the installer was stopped - it may have waited for a security prompt (deployPaw PAW_WINGET_SHORTCUT sets the low-risk file types policy for .exe and .msi)'  # 0x800704C7
}

function Compare-Version([string] $A, [string] $B) {
    $va = $null; $vb = $null
    if ([version]::TryParse($A, [ref]$va) -and [version]::TryParse($B, [ref]$vb)) { return $va.CompareTo($vb) }
    return [string]::Compare($A, $B, $true)
}

# One package version per folder (singleton or multi-file manifest); the
# newest version of each PackageIdentifier wins.
function Get-Packages([string] $Root) {
    $newest = @{}
    # -LiteralPath + Where-Object: Windows PowerShell 5.1 returned nothing for
    # -Include on the share's UNC path (seen on a test VM, 2026-11-29).
    $files = @(Get-ChildItem -LiteralPath $Root -Recurse -File -ErrorAction Stop |
        Where-Object { $_.Extension -eq '.yaml' -or $_.Extension -eq '.yml' })
    foreach ($group in ($files | Group-Object DirectoryName)) {
        $id = $null; $version = $null; $commands = @()
        foreach ($file in $group.Group) {
            $inCommands = $false
            foreach ($line in (Get-Content -LiteralPath $file.FullName -TotalCount 120)) {
                if (-not $id -and $line -match '^PackageIdentifier:\s*[''"]?([^''"\s#]+)') { $id = $Matches[1] }
                if (-not $version -and $line -match '^PackageVersion:\s*[''"]?([^''"\s#]+)') { $version = $Matches[1] }
                # top-level "Commands:" list (the commands the package puts on PATH)
                if ($line -match '^Commands:\s*$') { $inCommands = $true; continue }
                if ($inCommands) {
                    if ($line -match '^-\s*[''"]?([A-Za-z0-9_.-]+)') { $commands += $Matches[1] } else { $inCommands = $false }
                }
            }
        }
        if (-not ($id -and $version)) { continue }
        $old = $newest[$id]
        if (-not $old -or (Compare-Version $version $old.Version) -gt 0) {
            $newest[$id] = [pscustomobject]@{ Id = $id; Version = $version; Folder = $group.Name; Commands = $commands }
        }
    }
    if ($files.Count -gt 0 -and $newest.Count -eq 0) {
        Write-PawLog $log "found $($files.Count) manifest file(s) in $Root, but none has a PackageIdentifier and PackageVersion"
    }
    return @($newest.Values | Sort-Object Id)
}

function Test-AlreadyOnPath([object] $Package) {
    # True when the package's first command is already on PATH and reports
    # this version or newer, e.g. the developer tools built into the PAW image
    # for the whole machine. Installing again would only add a per-user copy.
    if (-not $Package.Commands -or $Package.Commands.Count -eq 0) { return $false }
    $cmd = Get-Command $Package.Commands[0] -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $cmd) { return $false }
    $eap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $out = (@(& $cmd.Source --version 2>$null) | Select-Object -First 3) -join ' ' }
    catch { $out = '' }
    finally { $ErrorActionPreference = $eap }
    foreach ($m in [regex]::Matches($out, '\d+(\.\d+){1,3}')) {
        if ((Compare-Version $m.Value $Package.Version) -ge 0) { return $true }
    }
    return $false
}

function Get-Winget {
    # App Installer (winget) is part of Windows; for a brand-new profile it can
    # take a moment after the first sign-in before winget exists for the user.
    $alias = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'
    if (-not (Test-Path -LiteralPath $alias)) {
        Write-PawLog $log 'winget is not set up for you yet - registering App Installer'
        try { Add-AppxPackage -RegisterByFamilyName -MainPackage 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe' }
        catch {
            # Windows can drop the image's App Installer provisioning (erv16).
            # Images from 2026-12 on keep a copy of the release files; install
            # it for this user from there (no admin rights needed).
            $keep = Join-Path $env:ProgramData 'Zenblox\AppInstaller'
            $bundle = Join-Path $keep 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe.msixbundle'
            if (-not (Test-Path -LiteralPath $bundle)) { throw }
            Write-PawLog $log "registering failed ($($_.Exception.Message.Split([char]10)[0].Trim())) - installing App Installer from $keep"
            $deps = @(Get-ChildItem -LiteralPath (Join-Path $keep 'deps') -File -ErrorAction SilentlyContinue | ForEach-Object FullName)
            Add-AppxPackage -Path $bundle -DependencyPath $deps -ForceApplicationShutdown
        }
        for ($i = 0; $i -lt 10 -and -not (Test-Path -LiteralPath $alias); $i++) { Start-Sleep -Seconds 2 }
    }
    if (Test-Path -LiteralPath $alias) { return $alias }
    throw "winget is not available for $env:USERNAME (App Installer is missing on this PC)"
}

function Read-State {
    $h = @{}
    if (Test-Path -LiteralPath $stateFile) {
        try { (Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value } }
        catch { Write-PawLog $log "state file unreadable, starting fresh: $($_.Exception.Message)" }
    }
    return $h
}

function Save-State([hashtable] $State) {
    $tmp = "$stateFile.tmp"
    ($State | ConvertTo-Json -Depth 3) | Set-Content -LiteralPath $tmp -Encoding UTF8
    Move-Item -LiteralPath $tmp -Destination $stateFile -Force
}

$failed = 0
try {
    Write-Host 'Installing the approved apps for you (winget, from the approved files).' -ForegroundColor Cyan
    if (-not $ManifestRoot) {
        $share = Connect-PawShare $log
        $ManifestRoot = Join-Path $share 'Apps'
        # Artifact Keeper stacks from before 2026-12-07 keep the recipes in Manifests\.
        if (-not (Test-Path -LiteralPath $ManifestRoot)) { $ManifestRoot = Join-Path $share 'Manifests' }
    }
    Write-PawLog $log "=== $env:USERNAME on $env:COMPUTERNAME, manifests $ManifestRoot"
    if (-not (Test-Path -LiteralPath $ManifestRoot)) { throw "no approved apps at $ManifestRoot yet - nothing to install" }
    $packages = Get-Packages $ManifestRoot
    if (-not $packages) { Write-PawLog $log 'No winget manifests on the share yet - nothing to install.' }
    $winget = Get-Winget
    $state = Read-State

    foreach ($p in $packages) {
        $label = "$($p.Id) $($p.Version)"
        if ($state[$p.Id] -and $state[$p.Id].version -eq $p.Version) {
            Write-PawLog $log "$label`: already installed"
            continue
        }
        if (Test-AlreadyOnPath $p) {
            Write-PawLog $log "$label`: already installed on this PC ($($p.Commands[0]) is this version or newer)"
            continue
        }
        Write-PawLog $log "$label`: installing from $($p.Folder)" 'Cyan'
        $common = @('--manifest', $p.Folder, '--silent', '--accept-package-agreements',
                    '--accept-source-agreements', '--disable-interactivity')
        & $winget install @common --scope user
        $code = $LASTEXITCODE
        if ($code -eq $NoUserInstaller) {
            Write-PawLog $log "$label`: no per-user installer in the manifest; trying its default (may need admin rights)"
            & $winget install @common
            $code = $LASTEXITCODE
        }
        if ($Done -contains $code) {
            $state[$p.Id] = [pscustomobject]@{ version = $p.Version; installed = (Get-Date -Format s) }
            Save-State $state
            Write-PawLog $log "$label`: OK" 'Green'
        }
        else {
            $failed++
            $reason = $Why[$code]; if (-not $reason) { $reason = 'see the winget logs (winget --logs)' }
            Write-PawLog $log ('{0}: FAILED, winget exit 0x{1:X8} - {2}' -f $label, $code, $reason) 'Red'
        }
    }
}
catch {
    $failed++
    Write-PawLog $log "FAILED - $($_.Exception.Message)" 'Red'
}
Write-PawLog $log "=== done ($failed failed)"
Write-Host ''
if ($failed -eq 0) { Write-Host 'Done. Open a NEW terminal to use new commands.' -ForegroundColor Green }
else { Write-Host "Something failed. Details: $env:LOCALAPPDATA\Zenblox\logs\paw-winget.log" -ForegroundColor Yellow }
if ($NoPause) { exit [int]($failed -gt 0) }
Wait-PawClose ([int]($failed -gt 0))
