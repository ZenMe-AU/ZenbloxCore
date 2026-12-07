# Tests for Update-PawApps.ps1: no Azure, no installs (storage, installed
# programs and winget are replaced by fakes). Run either of:
#   pwsh -NoProfile -File Update-PawApps.Tests.ps1         (PowerShell 7, any OS)
#   powershell -NoProfile -File Update-PawApps.Tests.ps1   (Windows PowerShell 5.1)
# Exit 0 = all passed.
$ErrorActionPreference = 'Stop'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('paw-apps-tests-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $tmp | Out-Null
. (Join-Path $PSScriptRoot 'Update-PawApps.ps1') -DefineOnly -Root $tmp
# Same answers on every OS: folders Windows would call "too general".
if (-not $env:ProgramFiles) { $env:ProgramFiles = 'C:\Program Files' }
if (-not $env:SystemRoot) { $env:SystemRoot = 'C:\Windows' }

$script:Failures = 0
$script:Count = 0
function Check([string] $Name, [scriptblock] $Test) {
    $script:Count++
    $ok = $false
    try { $ok = (& $Test) -eq $true }
    catch { Write-Host "     error: $($_.Exception.Message)" }
    if ($ok) { Write-Host "ok   $Name" } else { $script:Failures++; Write-Host "FAIL $Name" }
}

# --- versions -----------------------------------------------------------------
Check 'version: numbers compare as numbers' { (Compare-AppVersion '1.10' '1.9') -eq 1 }
Check 'version: trailing zeros do not count' { (Compare-AppVersion '8.9.9.0' '8.9.9') -eq 0 }
Check 'version: pre-release is older' { (Compare-AppVersion '2.0-beta' '2.0') -eq -1 }
Check 'version: 2.0 < 2.0.1' { (Compare-AppVersion '2.0' '2.0.1') -eq -1 }
Check 'version: release beats pre-release' { (Compare-AppVersion '2.0.1' '2.0-beta') -eq 1 }
Check 'version: big numbers' { (Compare-AppVersion '20261207' '9') -eq 1 }
Check 'version: equal' { (Compare-AppVersion '1.2.3' '1.2.3') -eq 0 }
Check 'version: older' { (Compare-AppVersion '8.9.8' '8.9.9') -eq -1 }

# --- MSI packed GUIDs ---------------------------------------------------------
Check 'packed GUID: Microsoft example' { (Convert-PackedGuid '{12345678-ABCD-1234-ABCD-1234567890AB}') -eq '87654321DCBA4321BADC2143658709BA' }
Check 'packed GUID: back again' { (Format-Guid (Convert-PackedGuid '87654321DCBA4321BADC2143658709BA')) -eq '{12345678-ABCD-1234-ABCD-1234567890AB}' }
Check 'packed GUID: not a GUID' { $null -eq (Convert-PackedGuid 'Notepad++') }

# --- recipes ------------------------------------------------------------------
$nppRecipe = @'
# Created by the Artifact Keeper publish job from Microsoft's winget catalogue
PackageIdentifier: Notepad++.Notepad++
PackageVersion: 8.9.9
PackageLocale: en-US
Publisher: Notepad++ Team
PackageName: Notepad++
ShortDescription: 'Free source code editor # not a comment'
Installers:
- Architecture: x64
  InstallerType: nullsoft
  InstallerUrl: https://erv99akprivstor.blob.core.windows.net/private/Apps/Notepad%2B%2B.Notepad%2B%2B/8.9.9/npp.8.9.9.Installer.x64.exe
  InstallerSha256: A18CFB33D616C8EECDA0059604D40BDB9D607FBC4EDE857C8BE6E41986464367
  ProductCode: Notepad++
  Scope: machine
ManifestType: singleton
ManifestVersion: 1.6.0
'@
$nodeRecipe = @'
PackageIdentifier: OpenJS.NodeJS.LTS
PackageVersion: 24.12.0
Publisher: OpenJS Foundation
PackageName: Node.js
Installers:
- Architecture: x64
  InstallerType: wix
  InstallerUrl: https://erv99akprivstor.blob.core.windows.net/private/Apps/OpenJS.NodeJS.LTS/24.12.0/node-v24.12.0-x64.msi
  InstallerSha256: 1111111111111111111111111111111111111111111111111111111111111111
  ProductCode: "{11111111-2222-3333-4444-555555555555}" # this version
  AppsAndFeaturesEntries:
  - DisplayName: Node.js LTS runtime
    UpgradeCode: '{12345678-ABCD-1234-ABCD-1234567890AB}'
ManifestType: singleton
ManifestVersion: 1.6.0
'@
$nppFile = Join-Path $tmp 'npp.yaml'; [IO.File]::WriteAllText($nppFile, $nppRecipe.Replace("`n", "`r`n"))
$nodeFile = Join-Path $tmp 'node.yaml'; [IO.File]::WriteAllText($nodeFile, $nodeRecipe)
$npp = Read-Recipe @($nppFile)
$node = Read-Recipe @($nodeFile)
Check 'recipe: identity (CRLF file)' { $npp.Id -eq 'Notepad++.Notepad++' -and $npp.Version -eq '8.9.9' -and $npp.Name -eq 'Notepad++' -and $npp.Publisher -eq 'Notepad++ Team' }
Check 'recipe: ProductCode' { @($npp.Codes) -join ',' -eq 'Notepad++' }
Check 'recipe: quoted values, comments, nested entries' {
    (@($node.Codes) -join ',') -eq '{11111111-2222-3333-4444-555555555555}' -and
    (@($node.UpgradeCodes) -join ',') -eq '{12345678-ABCD-1234-ABCD-1234567890AB}' -and
    (@($node.DisplayNames) -join ',') -eq 'Node.js LTS runtime'
}

# --- finding the installed app ------------------------------------------------
function Arp([string] $Key, [string] $Name, [string] $Version, [string] $Publisher, [string] $Location = '', [string] $Icon = '', [switch] $System) {
    [pscustomobject]@{ KeyName = $Key; DisplayName = $Name; DisplayVersion = $Version; Publisher = $Publisher
        InstallLocation = $Location; DisplayIcon = $Icon; UninstallString = ''; SystemComponent = [bool]$System }
}
$nppApp = [pscustomobject]@{ id = 'Notepad++.Notepad++'; name = 'Notepad++'; publisher = 'Notepad++ Team' }
$nodeApp = [pscustomobject]@{ id = 'OpenJS.NodeJS.LTS'; name = 'Node.js'; publisher = 'OpenJS Foundation' }
$gitApp = [pscustomobject]@{ id = 'Git.Git'; name = 'Git'; publisher = 'The Git Development Community' }
$nppArp = Arp 'Notepad++' 'Notepad++ (64-bit x64)' '8.9.8' 'Notepad++ Team' '' '"C:\Program Files\Notepad++\notepad++.exe",0'
$nodeOld = Arp '{99999999-AAAA-BBBB-CCCC-DDDDDDDDDDDD}' 'Node.js (old)' '24.11.0' 'Node.js Foundation'
$upgradeMap = @{ (Convert-PackedGuid '{12345678-ABCD-1234-ABCD-1234567890AB}') = @(Convert-PackedGuid '{99999999-AAAA-BBBB-CCCC-DDDDDDDDDDDD}') }
$noCodes = [pscustomobject]@{ Codes = @(); UpgradeCodes = @(); DisplayNames = @() }
Check 'find: by ProductCode' { (Find-InstalledApp $nppApp @($npp) @((Arp 'X' 'Other' '1' 'Y'), $nppArp) @{}).KeyName -eq 'Notepad++' }
Check 'find: by MSI UpgradeCode (older version, other ProductCode)' { (Find-InstalledApp $nodeApp @($node) @($nodeOld) $upgradeMap).KeyName -eq '{99999999-AAAA-BBBB-CCCC-DDDDDDDDDDDD}' }
Check 'find: by Apps and Features name' { (Find-InstalledApp $nodeApp @($node) @((Arp 'K' 'Node.js LTS runtime' '24.1' 'x')) @{}).KeyName -eq 'K' }
Check 'find: by name and publisher' { (Find-InstalledApp $nppApp @($noCodes) @($nppArp) @{}).KeyName -eq 'Notepad++' }
Check 'find: name alone is not enough' { $null -eq (Find-InstalledApp $nppApp @($noCodes) @((Arp 'K' 'Notepad++' '8' 'Someone Else')) @{}) }
Check 'find: GitHub Desktop is not Git' { $null -eq (Find-InstalledApp $gitApp @($noCodes) @((Arp 'GitHubDesktop' 'GitHub Desktop' '3.4' 'GitHub, Inc.')) @{}) }
Check 'find: hidden components only by code' { $null -eq (Find-InstalledApp $nppApp @($noCodes) @((Arp 'K' 'Notepad++' '8' 'Notepad++ Team' -System)) @{}) }

# --- is it open? --------------------------------------------------------------
Check 'folder: from the icon path' { (Get-AppFolder $nppArp) -eq 'C:\Program Files\Notepad++\' }
Check 'folder: Program Files itself is too general' { $null -eq (Get-AppFolder (Arp 'K' 'N' '1' 'P' 'C:\Program Files\')) }
Check 'folder: msiexec uninstall string says nothing' { $null -eq (Get-AppFolder ([pscustomobject]@{ InstallLocation = ''; DisplayIcon = ''; UninstallString = 'MsiExec.exe /X{11111111-2222-3333-4444-555555555555}' })) }
Check 'open: a process runs from the folder' { Test-AppOpen 'C:\Program Files\Notepad++\' @('C:\Windows\explorer.exe', 'c:\program files\notepad++\notepad++.exe') }
Check 'open: not running' { -not (Test-AppOpen 'C:\Program Files\Notepad++\' @('C:\Program Files\Notepad++ Plugins\x.exe')) }

# --- whole runs (fake storage, installed programs and winget) -----------------
function Get-MiToken([string] $ClientId) { if ($script:TokenError) { throw $script:TokenError }; 'fake-token' }
function Get-Blob([string] $Account, [string] $Container, [string] $Path, [string] $Token, [string] $OutFile) {
    if ($script:BlobError) { throw $script:BlobError }
    if (-not $script:Store.ContainsKey($Path)) { return $false }
    [IO.File]::WriteAllText($OutFile, $script:Store[$Path])
    return $true
}
function Get-InstalledApps { return $script:Installed }
function Get-UpgradeCodeMap { return $script:UpgradeMap }
function Get-RunningPaths { return $script:Running }
function Get-Winget { 'C:\fake\winget.exe' }
function Invoke-Winget([string] $Winget, [string] $Folder, [string] $LogPath) {
    $script:WingetCalls += , $Folder
    $code = if ($script:WingetCodes.Count) { $script:WingetCodes[0] } else { 0 }
    if ($script:WingetCodes.Count) { $script:WingetCodes = @($script:WingetCodes | Select-Object -Skip 1) }
    [pscustomobject]@{ Code = [int]$code; Output = '' }
}

function New-AppList([object[]] $Apps, [int] $Format = 1) {
    $list = @()
    foreach ($a in $Apps) {
        $list += [ordered]@{ id = $a[0]; name = $a[1]; publisher = $a[2]; required = $a[3]; latest = $a[4]
            versions = @([ordered]@{ version = $a[4]; folder = "Apps/$($a[0])/$($a[4])/"; files = @("$($a[0]).yaml"); required = $a[3] }) }
    }
    return ([ordered]@{ format = $Format; apps = $list } | ConvertTo-Json -Depth 5)
}
$nppEntry = @('Notepad++.Notepad++', 'Notepad++', 'Notepad++ Team')
$nodeEntry = @('OpenJS.NodeJS.LTS', 'Node.js', 'OpenJS Foundation')
function Start-Run([object[]] $Apps, [object[]] $Installed = @(), [object[]] $Running = @(), [int[]] $Codes = @(), [switch] $DryRun, [switch] $NoList, [int] $Format = 1) {
    $script:Store = @{}
    if (-not $NoList) { $script:Store['Apps/apps.json'] = New-AppList $Apps $Format }
    $script:Store['Apps/Notepad++.Notepad++/8.9.9/Notepad++.Notepad++.yaml'] = $nppRecipe
    $script:Store['Apps/OpenJS.NodeJS.LTS/24.12.0/OpenJS.NodeJS.LTS.yaml'] = $nodeRecipe
    $script:Installed = $Installed
    $script:UpgradeMap = $upgradeMap
    $script:Running = $Running
    $script:WingetCalls = @()
    $script:WingetCodes = $Codes
    $root = Join-Path $tmp ('run-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path $root | Out-Null
    '{"storageAccount": "erv99akprivstor", "container": "private", "clientId": "00000000-0000-0000-0000-000000000009"}' |
        Set-Content -LiteralPath (Join-Path $root 'settings.json') -Encoding ASCII
    $failed = @(Invoke-PawApps -Root $root -DryRun:$DryRun 6>$null)[-1]
    $last = [IO.File]::ReadAllText((Join-Path $root 'last-run.json')) | ConvertFrom-Json
    $log = [IO.File]::ReadAllText((Join-Path (Join-Path $root 'logs') 'paw-apps.log'))
    return [pscustomobject]@{ Failed = $failed; Last = $last; Apps = @($last.apps); Winget = @($script:WingetCalls); Log = $log }
}
$script:TokenError = $null; $script:BlobError = $null

$r = Start-Run @() -NoList
Check 'run: no app list yet' { $r.Failed -eq 0 -and $r.Last.appList -eq $false -and $r.Winget.Count -eq 0 -and $r.Log -match 'no app list' }

$r = Start-Run @(, ($nppEntry + @($true, '8.9.9')))
Check 'run: Required app not on this PC is installed' {
    $r.Failed -eq 0 -and $r.Winget.Count -eq 1 -and $r.Winget[0] -match 'Notepad\+\+\.Notepad\+\+[\\/]8\.9\.9$' -and
    $r.Apps[0].action -eq 'install' -and $r.Apps[0].result -eq 'installed'
}
Check 'run: last-run.json summary' { $r.Last.summary -eq '1 app(s): 1 installed, 0 updated, 0 for later, 0 failed' }

$r = Start-Run @(, ($nppEntry + @($false, '8.9.9')))
Check 'run: Available app not on this PC stays on the shelf' { $r.Failed -eq 0 -and $r.Winget.Count -eq 0 -and $r.Apps[0].action -eq 'none' -and $r.Apps[0].result -match 'shelf' }

$r = Start-Run @(, ($nppEntry + @($false, '8.9.9'))) -Installed @($nppArp)
Check 'run: Available app on this PC in an older version is updated' { $r.Winget.Count -eq 1 -and $r.Apps[0].action -eq 'update' -and $r.Apps[0].installed -eq '8.9.8' }

$r = Start-Run @(, ($nodeEntry + @($false, '24.12.0'))) -Installed @($nodeOld)
Check 'run: MSI app found by UpgradeCode is updated' { $r.Winget.Count -eq 1 -and $r.Apps[0].action -eq 'update' -and $r.Apps[0].installed -eq '24.11.0' }

$r = Start-Run @(, ($nppEntry + @($true, '8.9.9'))) -Installed @((Arp 'Notepad++' 'Notepad++ (64-bit x64)' '8.9.9.0' 'Notepad++ Team'))
Check 'run: up to date: nothing to do' { $r.Winget.Count -eq 0 -and $r.Apps[0].result -eq 'up to date' }

$r = Start-Run @(, ($nppEntry + @($true, '8.9.9'))) -Installed @($nppArp) -Running @('C:\Program Files\Notepad++\notepad++.exe')
Check 'run: open app is left for a later run' { $r.Failed -eq 0 -and $r.Winget.Count -eq 0 -and $r.Apps[0].action -eq 'later' }

$r = Start-Run @(, ($nppEntry + @($true, '8.9.9'))) -Codes @(-1978334975)
Check 'run: winget says the app is open: later, not failed' { $r.Failed -eq 0 -and $r.Apps[0].action -eq 'later' }

$r = Start-Run @(($nppEntry + @($true, '8.9.9')), ($nodeEntry + @($true, '24.12.0'))) -Codes @(-1978335224, 0)
Check 'run: one failure does not stop the next app' {
    $r.Failed -eq 1 -and $r.Winget.Count -eq 2 -and $r.Apps[0].action -eq 'failed' -and
    $r.Apps[0].result -match '0x8A150008: download failed' -and $r.Apps[1].result -eq 'installed'
}

$r = Start-Run @(, ($nppEntry + @($true, '8.9.9'))) -DryRun
Check 'run: dry run installs nothing' { $r.Winget.Count -eq 0 -and $r.Apps[0].result -eq 'would install 8.9.9 (Required)' -and $r.Last.summary -match '1 to install' }

$r = Start-Run @((@('..\..\Windows', 'Evil', 'Evil', $true, '1.0')), ($nppEntry + @($true, '8.9.9')))
Check 'run: unsafe app id is refused, the rest continues' { $r.Failed -eq 1 -and $r.Apps[0].action -eq 'failed' -and $r.Winget.Count -eq 1 }

$r = Start-Run @(, ($nppEntry + @($true, '8.9.9'))) -Format 2
Check 'run: unknown app list format fails clearly' { $r.Failed -eq 1 -and $r.Log -match "format '2' is not supported" -and $r.Winget.Count -eq 0 }

$script:BlobError = 'no read access to private/Apps/apps.json (HTTP 403): the Artifact Keeper deployment grants it'
$r = Start-Run @(, ($nppEntry + @($true, '8.9.9')))
$script:BlobError = $null
Check 'run: no read access fails clearly' { $r.Failed -eq 1 -and $r.Log -match 'HTTP 403' -and $r.Winget.Count -eq 0 }

Remove-Item -LiteralPath $tmp -Recurse -Force
Write-Host ''
Write-Host ('{0} of {1} passed (PowerShell {2})' -f ($script:Count - $script:Failures), $script:Count, $PSVersionTable.PSVersion)
exit [int]($script:Failures -gt 0)
