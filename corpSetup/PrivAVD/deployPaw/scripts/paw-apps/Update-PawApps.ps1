# "PAW approved apps": installs and updates the approved winget apps on a PAW
# session host. Runs as SYSTEM, 5 minutes after start-up and every 4 hours
# (task \Zenblox\PAW approved apps, set up by ..\Install-PawAppsTask.ps1 when
# deployPaw PAW_WINGET_AUTO_INSTALL is true).
#
# What it installs (decided 2026-12-07):
#   - a Required app this PC does not have yet: its newest approved version
#   - an app this PC already has (installed for the whole machine) in an older
#     version: the newest approved version
# Nothing else: Available apps stay on the shelf until someone installs them.
# An app that is open is skipped and tried again at the next run, the PC is
# never restarted, and nothing is uninstalled.
#
# The app list is Apps/apps.json in the approved-files storage (blob container
# 'private'), written by Artifact Keeper's publish job (ZbArtifactKeeper
# docs/PAW-INTEGRATION.md, "What goes where"). SYSTEM cannot open the users'
# P: share, so the task reads the blob copy, signed in as the session hosts'
# managed identity. Artifact Keeper's deployment lets that identity read the
# container: TF_VAR_PAW_SESSION_HOST_PRINCIPAL_ID in its .env = deployPaw output
# paw_session_host_principal_id.
#
# Each install is: winget install --manifest <the app's recipe> --scope machine.
# The recipe's download link points at the same private storage, and winget
# checks the installer against the recipe's SHA256.
#
# "Already on this PC" = in Windows' list of programs installed for the whole
# machine, or a provisioned MSIX package, matched by (in this order) a
# ProductCode, UpgradeCode or PackageFamilyName from the app's recipes, the
# recipe's Apps and Features name, or the app's name and publisher together.
#
# Files in C:\Program Files\Zenblox\PawApps (users can read them; only SYSTEM
# and administrators can change them): this script, settings.json,
# last-run.json (the last result, per app), logs\paw-apps.log, and
# logs\winget\ (one winget log per install). Exit 0 = nothing failed.
param(
    [string] $Root = (Join-Path $env:ProgramFiles 'Zenblox\PawApps'),
    [switch] $DryRun,      # decide and log, install nothing
    [switch] $DefineOnly   # define the functions and stop (tests)
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$script:LogFile = $null

# winget exit codes as PowerShell sees them (signed 32-bit).
$script:WingetOk = @{
    0           = 'installed'
    -1978335189 = 'installed (winget: no newer version)'          # 0x8A15002B
    -1978335135 = 'installed (winget: already installed)'         # 0x8A150061
    -1978334967 = 'installed, finishes after the next restart'    # 0x8A150109 (this task never restarts the PC)
}
$script:WingetLater = @{
    -1978334975 = 'the app is open'                               # 0x8A150101
    -1978334974 = 'another installation is running'              # 0x8A150102
}
$script:WingetWhy = @{
    -1978335231 = 'winget stopped at its download security check: the PAW image needs App Installer 1.29.380 or newer'  # 0x8A150001
    -1978335230 = 'winget local manifests are not allowed on this PC (machine policy EnableLocalManifestFiles; deployPaw sets it)'  # 0x8A150002
    -1978335224 = 'download failed: the link in the recipe may have expired (the Artifact Keeper publish job renews the links and must run daily), or this PC cannot reach the private storage'  # 0x8A150008
    -1978335216 = 'no installer in the recipe can be installed for the whole machine'  # 0x8A150010
    -1978335215 = 'the downloaded installer does not match the checksum in the recipe'  # 0x8A150011
    -1978335187 = 'the installer failed the security check'                           # 0x8A15002D
    -2147023673 = 'the installer was stopped (it may have waited for a prompt)'       # 0x800704C7
}

function Write-AppsLog([string] $Message) {
    $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
    Write-Host $line
    if (-not $script:LogFile) { return }
    try {
        if ((Test-Path -LiteralPath $script:LogFile) -and (Get-Item -LiteralPath $script:LogFile).Length -gt 1MB) {
            Move-Item -LiteralPath $script:LogFile -Destination ($script:LogFile + '.1') -Force
        }
        Add-Content -LiteralPath $script:LogFile -Value $line -Encoding UTF8
    }
    catch { Write-Host "(could not write the log file: $($_.Exception.Message))" }
}

# --- versions -----------------------------------------------------------------

function Compare-Digits([string] $X, [string] $Y) {
    $X = $X.TrimStart('0'); $Y = $Y.TrimStart('0')
    if ($X.Length -ne $Y.Length) { return [Math]::Sign($X.Length - $Y.Length) }
    return [Math]::Sign([string]::CompareOrdinal($X, $Y))
}

function Compare-AppVersion([string] $A, [string] $B) {
    # -1, 0 or 1. Numbers compare as numbers (1.10 > 1.9), missing parts count
    # as 0 (8.9.9.0 = 8.9.9), and a word marks a pre-release (2.0-beta < 2.0 < 2.0.1).
    $ta = @([regex]::Matches([string]$A, '\d+|[A-Za-z]+') | ForEach-Object { $_.Value })
    $tb = @([regex]::Matches([string]$B, '\d+|[A-Za-z]+') | ForEach-Object { $_.Value })
    for ($i = 0; $i -lt [Math]::Max($ta.Count, $tb.Count); $i++) {
        $x = if ($i -lt $ta.Count) { $ta[$i] } else { $null }
        $y = if ($i -lt $tb.Count) { $tb[$i] } else { $null }
        $xn = ($null -ne $x) -and ($x -match '^\d+$')
        $yn = ($null -ne $y) -and ($y -match '^\d+$')
        if ($null -eq $x) { $c = if ($yn) { Compare-Digits '0' $y } else { 1 } }
        elseif ($null -eq $y) { $c = if ($xn) { Compare-Digits $x '0' } else { -1 } }
        elseif ($xn -and $yn) { $c = Compare-Digits $x $y }
        elseif ($xn) { $c = 1 }
        elseif ($yn) { $c = -1 }
        else { $c = [Math]::Sign([string]::Compare($x, $y, [StringComparison]::OrdinalIgnoreCase)) }
        if ($c -ne 0) { return $c }
    }
    return 0
}

# --- recipes (winget manifests) -----------------------------------------------

function Get-YamlScalar([string] $Text) {
    $t = $Text.Trim()
    if ($t -match "^'((?:[^']|'')*)'\s*(#.*)?$") { return ($Matches[1] -replace "''", "'") }
    if ($t -match '^"((?:[^"\\]|\\.)*)"\s*(#.*)?$') { return $Matches[1] }
    return (($t -replace '(^|\s)#.*$', '').Trim())
}

function Read-Recipe([string[]] $Paths) {
    # What this task needs from one app version's recipe (one or more winget
    # manifest files): its identity, name and publisher, and how Windows lists
    # it once it is installed.
    $r = @{ Id = ''; Version = ''; Name = ''; Publisher = ''; Codes = @(); UpgradeCodes = @(); DisplayNames = @() }
    foreach ($path in $Paths) {
        foreach ($raw in [IO.File]::ReadAllLines($path)) {
            if ($raw -notmatch '^(\s*)(-\s+)?([A-Za-z]+):(\s.*)?$') { continue }
            $top = ($Matches[1].Length -eq 0) -and (-not $Matches[2])
            $key = $Matches[3]
            $value = Get-YamlScalar ([string]$Matches[4])
            if (-not $value) { continue }
            if ($top) {
                switch ($key) {
                    'PackageIdentifier' { $r.Id = $value }
                    'PackageVersion' { $r.Version = $value }
                    'PackageName' { $r.Name = $value }
                    'Publisher' { $r.Publisher = $value }
                }
            }
            switch ($key) {
                'ProductCode' { $r.Codes += $value }
                'PackageFamilyName' { $r.Codes += $value }
                'UpgradeCode' { $r.UpgradeCodes += $value }
                'DisplayName' { if (-not $top) { $r.DisplayNames += $value } }
            }
        }
    }
    return [pscustomobject]$r
}

# --- what is installed --------------------------------------------------------

function Convert-PackedGuid([string] $Guid) {
    # MSI's packed GUID form (the Installer registry keys) <-> plain hex: the
    # same steps convert both ways. $null when it is not a GUID.
    $h = ([string]$Guid -replace '[{}-]', '').ToUpperInvariant()
    if ($h -notmatch '^[0-9A-F]{32}$') { return $null }
    $out = ''
    foreach ($part in @(@(0, 8), @(8, 4), @(12, 4))) {
        $chars = $h.Substring($part[0], $part[1]).ToCharArray()
        [array]::Reverse($chars)
        $out += -join $chars
    }
    for ($i = 16; $i -lt 32; $i += 2) { $out += [string]$h[$i + 1] + [string]$h[$i] }
    return $out
}

function Format-Guid([string] $Hex) {
    if ($Hex -notmatch '^[0-9A-F]{32}$') { return $null }
    return '{' + $Hex.Substring(0, 8) + '-' + $Hex.Substring(8, 4) + '-' + $Hex.Substring(12, 4) + '-' +
        $Hex.Substring(16, 4) + '-' + $Hex.Substring(20, 12) + '}'
}

function Get-InstalledApps {
    # Programs installed for the whole machine (64- and 32-bit lists) and
    # provisioned MSIX packages.
    $list = New-Object System.Collections.Generic.List[object]
    foreach ($view in @([Microsoft.Win32.RegistryView]::Registry64, [Microsoft.Win32.RegistryView]::Registry32)) {
        $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::LocalMachine, $view)
        $key = $base.OpenSubKey('SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall')
        if (-not $key) { continue }
        foreach ($name in $key.GetSubKeyNames()) {
            $k = $key.OpenSubKey($name)
            if (-not $k) { continue }
            $displayName = [string]$k.GetValue('DisplayName')
            if ($displayName) {
                $list.Add([pscustomobject]@{
                        KeyName = $name; DisplayName = $displayName
                        DisplayVersion = [string]$k.GetValue('DisplayVersion'); Publisher = [string]$k.GetValue('Publisher')
                        InstallLocation = [string]$k.GetValue('InstallLocation'); DisplayIcon = [string]$k.GetValue('DisplayIcon')
                        UninstallString = [string]$k.GetValue('UninstallString'); SystemComponent = ($k.GetValue('SystemComponent') -eq 1)
                    })
            }
            $k.Close()
        }
        $key.Close()
    }
    try {
        foreach ($p in @(Get-AppxProvisionedPackage -Online -ErrorAction Stop)) {
            $list.Add([pscustomobject]@{
                    KeyName = "$($p.DisplayName)_$($p.PublisherId)"; DisplayName = $p.DisplayName
                    DisplayVersion = [string]$p.Version; Publisher = ''; InstallLocation = ''; DisplayIcon = ''
                    UninstallString = ''; SystemComponent = $true
                })
        }
    }
    catch { Write-AppsLog "could not list the provisioned MSIX packages: $($_.Exception.Message)" }
    return $list.ToArray()
}

function Get-UpgradeCodeMap {
    # MSI upgrade code (packed) -> packed product codes of the installed products.
    $map = @{}
    $key = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey('SOFTWARE\Classes\Installer\UpgradeCodes')
    if (-not $key) { return $map }
    try {
        foreach ($u in $key.GetSubKeyNames()) {
            $k = $key.OpenSubKey($u)
            if (-not $k) { continue }
            $map[$u.ToUpperInvariant()] = @($k.GetValueNames() | Where-Object { $_ } | ForEach-Object { $_.ToUpperInvariant() })
            $k.Close()
        }
    }
    finally { $key.Close() }
    return $map
}

function Get-NormalName([string] $Text) {
    $t = ([string]$Text).ToLowerInvariant()
    $t = $t -replace '\([^)]*\)', ' '                                               # (64-bit x64)
    $t = $t -replace '(?<![a-z0-9])v?\d+(\.\d+)+(?![a-z0-9])', ' '                  # version numbers
    $t = $t -replace '(?<![a-z0-9])(x64|x86|arm64|amd64|64-bit|32-bit)(?![a-z0-9])', ' '
    $t = $t -replace '[^a-z0-9+#]+', ' '
    return (@($t -split ' ' | Where-Object { $_ }) -join ' ')
}

function Get-NormalPublisher([string] $Text) {
    $skip = '^(inc|llc|ltd|limited|corp|corporation|co|gmbh|ag|bv|sa|team|foundation|project|community|contributors|developers)$'
    return (@((Get-NormalName $Text) -split ' ' | Where-Object { $_ -and $_ -notmatch $skip }) -join ' ')
}

function Find-InstalledApp($App, $Recipes, $Installed, $UpgradeMap) {
    # The installed program (or provisioned MSIX package) that is this app, or $null.
    $codes = @($Recipes | ForEach-Object { $_.Codes } | Where-Object { $_ })
    if ($codes.Count) { foreach ($e in $Installed) { if ($codes -contains $e.KeyName) { return $e } } }
    foreach ($u in @($Recipes | ForEach-Object { $_.UpgradeCodes } | Where-Object { $_ })) {
        $packed = Convert-PackedGuid $u
        if (-not $packed -or -not $UpgradeMap.ContainsKey($packed)) { continue }
        foreach ($p in @($UpgradeMap[$packed])) {
            $guid = Format-Guid (Convert-PackedGuid $p)
            foreach ($e in $Installed) { if ($guid -and $e.KeyName -eq $guid) { return $e } }
        }
    }
    $names = @($Recipes | ForEach-Object { $_.DisplayNames } | Where-Object { $_ })
    if ($names.Count) { foreach ($e in $Installed) { if ($names -contains $e.DisplayName) { return $e } } }
    $name = Get-NormalName $App.name
    $publisher = Get-NormalPublisher $App.publisher
    if ($name -and $publisher) {
        foreach ($e in $Installed) {
            if ($e.SystemComponent) { continue }
            if ((Get-NormalName $e.DisplayName) -eq $name -and (Get-NormalPublisher $e.Publisher) -eq $publisher) { return $e }
        }
    }
    return $null
}

# --- is it open? --------------------------------------------------------------

function Get-AppFolder($Entry) {
    # The installed app's own folder, or $null when Windows does not say or the
    # folder is too general to tell (a drive, Program Files, Windows).
    $candidates = @()
    if ($Entry.InstallLocation) { $candidates += $Entry.InstallLocation }
    foreach ($v in @($Entry.DisplayIcon, $Entry.UninstallString)) {
        if (-not $v) { continue }
        $m = [regex]::Match($v, '^\s*"?([A-Za-z]:\\[^",]+?\.exe)', 'IgnoreCase')
        if ($m.Success) { $exe = $m.Groups[1].Value; $candidates += $exe.Substring(0, $exe.LastIndexOf('\')) }
    }
    $general = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $env:SystemRoot, $env:ProgramW6432) |
        Where-Object { $_ } | ForEach-Object { $_.TrimEnd('\') }
    foreach ($c in $candidates) {
        $folder = $c.Trim().Trim('"').TrimEnd('\')
        if ($folder -notmatch '^[A-Za-z]:\\.+') { continue }
        if ($general -contains $folder) { continue }
        if ($env:SystemRoot -and $folder.StartsWith($env:SystemRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { continue }
        return $folder + '\'
    }
    return $null
}

function Test-AppOpen([string] $Folder, $RunningPaths) {
    if (-not $Folder) { return $false }
    foreach ($p in $RunningPaths) {
        if ($p -and ([string]$p).StartsWith($Folder, [StringComparison]::OrdinalIgnoreCase)) { return $true }
    }
    return $false
}

function Get-RunningPaths {
    return @(Get-CimInstance -ClassName Win32_Process -ErrorAction SilentlyContinue |
            ForEach-Object { $_.ExecutablePath } | Where-Object { $_ })
}

# --- Azure and winget ---------------------------------------------------------

function Get-MiToken([string] $ClientId) {
    # Token for Azure Storage from the session host's managed identity (IMDS).
    $uri = 'http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&resource=' +
        [uri]::EscapeDataString('https://storage.azure.com/') + '&client_id=' + [uri]::EscapeDataString($ClientId)
    for ($i = 1; ; $i++) {
        try { return (Invoke-RestMethod -Uri $uri -Headers @{ Metadata = 'true' } -TimeoutSec 30).access_token }
        catch {
            if ($i -ge 5) { throw "no token from the session hosts' identity (client ID $ClientId): $($_.Exception.Message)" }
            Start-Sleep -Seconds (15 * $i)
        }
    }
}

function Get-Blob([string] $Account, [string] $Container, [string] $Path, [string] $Token, [string] $OutFile) {
    # Downloads one blob. $false when it does not exist; other problems throw.
    $segments = @($Path.Split('/') | ForEach-Object { [uri]::EscapeDataString($_) })
    $uri = "https://$Account.blob.core.windows.net/$Container/$($segments -join '/')"
    try {
        Invoke-WebRequest -Uri $uri -OutFile $OutFile -UseBasicParsing -TimeoutSec 120 `
            -Headers @{ Authorization = "Bearer $Token"; 'x-ms-version' = '2021-08-06' }
        return $true
    }
    catch {
        $status = 0
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        if ($status -eq 404) { return $false }
        if ($status -eq 403) {
            throw "no read access to $Container/$Path (HTTP 403): the Artifact Keeper deployment grants it when its .env has TF_VAR_PAW_SESSION_HOST_PRINCIPAL_ID = deployPaw output paw_session_host_principal_id"
        }
        throw "could not read $Container/$Path from $Account`: $($_.Exception.Message)"
    }
}

function Get-Winget {
    # winget.exe of the newest App Installer (SYSTEM has no winget command of its own).
    $found = @(Get-AppxPackage -AllUsers -Name 'Microsoft.DesktopAppInstaller' -ErrorAction SilentlyContinue |
            Where-Object { $_.InstallLocation -and (Test-Path -LiteralPath (Join-Path $_.InstallLocation 'winget.exe')) } |
            Sort-Object { [version]$_.Version } -Descending)
    if ($found.Count) { return (Join-Path $found[0].InstallLocation 'winget.exe') }
    $paths = @(Resolve-Path -Path (Join-Path $env:ProgramFiles 'WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe\winget.exe') -ErrorAction SilentlyContinue |
            ForEach-Object { $_.Path } | Sort-Object { [version](($_ -split '_')[1]) } -Descending)
    if ($paths.Count) { return $paths[0] }
    throw 'winget is missing on this PC (App Installer; the start-up task "PAW App Installer repair" restores it)'
}

function Invoke-Winget([string] $Winget, [string] $Folder, [string] $LogPath) {
    $wingetArgs = @('install', '--manifest', $Folder, '--scope', 'machine', '--silent',
        '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity', '--log', $LogPath)
    $eap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $out = @(& $Winget @wingetArgs 2>&1 | ForEach-Object { "$_" }) }
    finally { $ErrorActionPreference = $eap }
    $code = $LASTEXITCODE
    $tail = @($out | ForEach-Object { ($_ -replace '[^\x20-\x7E]', ' ').Trim() } |
            Where-Object { $_ -and $_ -notmatch '^[-\\|/ ]+$' } | Select-Object -Last 3)
    return [pscustomobject]@{ Code = [int]$code; Output = ($tail -join ' | ') }
}

# --- one run ------------------------------------------------------------------

function Test-SafeName([string] $Text) {
    return ($Text -match '^[A-Za-z0-9][A-Za-z0-9.+_-]*$') -and ($Text -notmatch '\.\.')
}

function Invoke-PawApps([string] $Root, [switch] $DryRun) {
    $logs = Join-Path $Root 'logs'
    New-Item -ItemType Directory -Force -Path (Join-Path $logs 'winget') | Out-Null
    $script:LogFile = Join-Path $logs 'paw-apps.log'
    $results = New-Object System.Collections.Generic.List[object]
    $failed = 0
    $listFound = $false
    $mode = if ($DryRun) { ' (dry run: nothing is installed)' } else { '' }
    Write-AppsLog "=== $env:COMPUTERNAME$mode"
    try {
        $settings = [IO.File]::ReadAllText((Join-Path $Root 'settings.json')) | ConvertFrom-Json
        foreach ($k in 'storageAccount', 'container', 'clientId') { if (-not $settings.$k) { throw "settings.json has no $k" } }
        $token = Get-MiToken $settings.clientId
        $work = Join-Path $Root 'work'
        if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
        New-Item -ItemType Directory -Path $work | Out-Null
        $listFile = Join-Path $work 'apps.json'
        if (-not (Get-Blob $settings.storageAccount $settings.container 'Apps/apps.json' $token $listFile)) {
            Write-AppsLog 'no app list in the approved files yet (Apps/apps.json): nothing to do'
        }
        else {
            $listFound = $true
            $doc = [IO.File]::ReadAllText($listFile) | ConvertFrom-Json
            if ($doc.format -ne 1) { throw "app list format '$($doc.format)' is not supported (this task reads format 1)" }
            $installed = @(Get-InstalledApps)
            $upgradeMap = Get-UpgradeCodeMap
            $running = @(Get-RunningPaths)
            $winget = $null
            foreach ($app in @($doc.apps | Where-Object { $_ })) {
                $r = [ordered]@{ id = [string]$app.id; latest = [string]$app.latest; required = [bool]$app.required
                    installed = ''; action = ''; result = '' }
                try {
                    if (-not (Test-SafeName $r.id) -or -not (Test-SafeName $r.latest)) { throw 'unexpected app id or version in the app list' }
                    $recipes = @()
                    $latestDir = $null
                    foreach ($v in @($app.versions | Where-Object { $_ })) {
                        $ver = [string]$v.version
                        if (-not (Test-SafeName $ver)) { throw "unexpected version '$ver' in the app list" }
                        if ([string]$v.folder -cne "Apps/$($r.id)/$ver/") { throw "unexpected folder '$($v.folder)' in the app list" }
                        $dir = Join-Path (Join-Path $work $r.id) $ver
                        New-Item -ItemType Directory -Force -Path $dir | Out-Null
                        $paths = @()
                        foreach ($f in @($v.files | Where-Object { $_ })) {
                            if ([string]$f -notmatch '^[A-Za-z0-9][A-Za-z0-9.+_ -]*\.ya?ml$') { throw "unexpected recipe file name '$f'" }
                            $local = Join-Path $dir $f
                            if (-not (Get-Blob $settings.storageAccount $settings.container ($v.folder + $f) $token $local)) {
                                throw "recipe $($v.folder)$f is in the app list but not in the storage"
                            }
                            $paths += $local
                        }
                        if ($paths.Count) { $recipes += Read-Recipe $paths }
                        if ($ver -eq $r.latest -and $paths.Count) { $latestDir = $dir }
                    }

                    $entry = Find-InstalledApp $app $recipes $installed $upgradeMap
                    if ($entry) {
                        $r.installed = [string]$entry.DisplayVersion
                        if (-not $r.installed) { $r.action = 'none'; $r.result = "on this PC ($($entry.DisplayName)), version unknown: left alone" }
                        elseif ((Compare-AppVersion $r.installed $r.latest) -ge 0) { $r.action = 'none'; $r.result = 'up to date' }
                        elseif (Test-AppOpen (Get-AppFolder $entry) $running) { $r.action = 'later'; $r.result = "open: updated to $($r.latest) at a later run" }
                        else { $r.action = 'update' }
                    }
                    elseif ($r.required) { $r.action = 'install' }
                    else { $r.action = 'none'; $r.result = 'Available, not on this PC: stays on the shelf' }

                    if (($r.action -eq 'install' -or $r.action -eq 'update') -and -not $latestDir) {
                        $r.action = 'none'; $r.result = "no recipe for $($r.latest) in the app list (see the Artifact Keeper publish report)"
                    }
                    if ($r.action -eq 'install' -or $r.action -eq 'update') {
                        $verb = if ($r.action -eq 'install') { "install $($r.latest) (Required)" } else { "update $($r.installed) -> $($r.latest)" }
                        if ($DryRun) { $r.result = "would $verb" }
                        else {
                            if (-not $winget) { $winget = Get-Winget }
                            Write-AppsLog "$($r.id): $verb"
                            $wingetLog = Join-Path (Join-Path $logs 'winget') ('{0}-{1}.log' -f $r.id, $r.latest)
                            $w = Invoke-Winget $winget $latestDir $wingetLog
                            if ($script:WingetOk.ContainsKey($w.Code)) { $r.result = $script:WingetOk[$w.Code] }
                            elseif ($script:WingetLater.ContainsKey($w.Code)) { $r.action = 'later'; $r.result = "$($script:WingetLater[$w.Code]): tried again at the next run" }
                            else {
                                $failed++
                                $r.action = 'failed'
                                $why = $script:WingetWhy[$w.Code]
                                if (-not $why) { $why = "winget log: $wingetLog" }
                                $r.result = ('FAILED, winget exit 0x{0:X8}: {1}' -f $w.Code, $why)
                                if ($w.Output) { Write-AppsLog "$($r.id): winget said: $($w.Output)" }
                            }
                        }
                    }
                }
                catch { $failed++; $r.action = 'failed'; $r.result = "FAILED: $($_.Exception.Message)" }
                Write-AppsLog ('{0} {1}{2}: {3}' -f $r.id, $r.latest, $(if ($r.required) { ' (Required)' } else { '' }), $r.result)
                $results.Add([pscustomobject]$r)
            }
        }
    }
    catch { $failed++; Write-AppsLog "FAILED: $($_.Exception.Message)" }

    $done = @{}
    foreach ($x in $results) { if ($x.action) { $done[$x.action] = 1 + [int]$done[$x.action] } }
    $words = if ($DryRun) { 'to install', 'to update' } else { 'installed', 'updated' }
    $summary = ('{0} app(s): {1} {2}, {3} {4}, {5} for later, {6} failed' -f $results.Count,
        [int]$done['install'], $words[0], [int]$done['update'], $words[1], [int]$done['later'], $failed)
    $last = [ordered]@{ time = (Get-Date).ToString('s'); computer = $env:COMPUTERNAME; dryRun = [bool]$DryRun
        appList = $listFound; failed = $failed; summary = $summary; apps = $results.ToArray() }
    try { ($last | ConvertTo-Json -Depth 4) | Set-Content -LiteralPath (Join-Path $Root 'last-run.json') -Encoding UTF8 }
    catch { Write-AppsLog "could not write last-run.json: $($_.Exception.Message)" }
    Write-AppsLog "=== done: $summary"
    return $failed
}

if ($DefineOnly) { return }
$failedCount = @(Invoke-PawApps -Root $Root -DryRun:$DryRun)[-1]
exit [int]($failedCount -gt 0)
