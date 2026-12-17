<#
.SYNOPSIS
Reviews Playwright specs for changed installer cards or one selected spec, then verifies them.

.PARAMETER TestFile
Selects one Playwright spec. Accepts an absolute path or a path relative to
the repository root. Its existing same-named mock or integration counterpart
is also reviewed; only the selected spec is run.

.PARAMETER AllowIntegration
Allows a spec from the integration-tests directory to run. Use this
switch only after checking the spec and confirming that its configured
test environment can safely handle any external changes it makes.

.PARAMETER BaseRef
Compares the working tree against this Git revision in changed-card mode.
Defaults to HEAD. Non-ignored untracked files are also considered.
Changed-card mode runs mock specs only. Each selected spec runs once through
Playwright, using its configured retries. PTD editing and repair are disabled.
Specs are matched by card folder name first, then by UI component headers for
naming exceptions. Missing or ambiguous matches are reported as failures.

.NOTES
Requires jq to update agents/PTR/reviewManifest.jsonl. Findings and Git blob
hashes identify the reviewed file versions. This script does not edit specs.

.EXAMPLE
.\agents\testReviewer.ps1

.EXAMPLE
.\agents\testReviewer.ps1 -BaseRef HEAD~1

.EXAMPLE
pwsh -NoProfile -File .\agents\testReviewer.ps1 -BaseRef HEAD~1

.EXAMPLE
.\agents\testReviewer.ps1 -TestFile 'zeninstallerPvt/ui/pwtests/corp-src/mock-tests/GithubLoginV2.spec.mts'

.EXAMPLE
.\agents\testReviewer.ps1 -TestFile 'zeninstallerPvt/ui/pwtests/corp-src/integration-tests/GithubLoginV2.spec.mts' -AllowIntegration
#>

[CmdletBinding(DefaultParameterSetName = 'ChangedCards')]
param(
    [Parameter(Mandatory, Position = 0, ParameterSetName = 'SingleSpec')]
    [string]$TestFile,

    [Parameter(ParameterSetName = 'SingleSpec')]
    [switch]$AllowIntegration,

    [Parameter(ParameterSetName = 'ChangedCards')]
    [string]$BaseRef = 'HEAD'
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$uiRoot = Join-Path $repoRoot 'zeninstallerPvt\ui'
$integrationTestDir = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
$mockTestDir = Join-Path $uiRoot 'pwtests\corp-src\mock-tests'
$ptrGuide = Join-Path $PSScriptRoot 'PTR.md'
# $ptdGuide = Join-Path $PSScriptRoot 'PTD.md'
$manifestPath = Join-Path $PSScriptRoot 'PTR\reviewManifest.jsonl'
$utf8 = [System.Text.UTF8Encoding]::new($false)

# Manifest workflow: record the reviewed file versions and replace one
# component's findings under a lock, validating before replacing the manifest.
function Get-BlobHash([string]$Path) {
    $hash = git -C $repoRoot hash-object -- $Path
    if ($LASTEXITCODE -ne 0) {
        throw "Could not hash '$Path'."
    }
    return $hash
}

function Get-HeaderComponentPath([string]$SpecPath) {
    $header = Select-String -LiteralPath $SpecPath `
        -Pattern '^\s*//\s*UI component:\s*(.+?)\s*$' | Select-Object -First 1
    if ($header) {
        return [System.IO.Path]::GetFullPath(
            (Join-Path (Split-Path -Parent $SpecPath) $header.Matches[0].Groups[1].Value)
        )
    }
}

function Get-CardMockSpec([string]$CardDirectory, [System.IO.FileInfo[]]$MockSpecs) {
    $cardName = Split-Path -Leaf $CardDirectory
    $matchingSpecs = @($MockSpecs | Where-Object {
        $_.Name -match "^$([regex]::Escape($cardName))\.spec\.(ts|mts)$"
    })
    if ($matchingSpecs.Count -eq 0) {
        $matchingSpecs = @($MockSpecs | Where-Object {
            $componentPath = Get-HeaderComponentPath $_.FullName
            if ($componentPath) {
                $relativePath = [System.IO.Path]::GetRelativePath($repoRoot, $componentPath).Replace('\', '/')
                $relativePath.StartsWith("$CardDirectory/", [StringComparison]::Ordinal)
            }
        })
    }
    if ($matchingSpecs.Count -ne 1) {
        throw [System.InvalidOperationException]::new(
            "Expected one mock spec for $CardDirectory by filename or UI component header; found $($matchingSpecs.Count)."
        )
    }
    return $matchingSpecs[0]
}

function Save-Review([string]$Component, [string]$Record) {
    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Review manifest not found at '$manifestPath'."
    }

    $lockPath = "$manifestPath.lock"
    $tempPath = Join-Path (Split-Path -Parent $manifestPath) ".$([guid]::NewGuid().ToString('N')).tmp"
    try {
        $lock = [System.IO.File]::Open($lockPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
    }
    catch [System.IO.IOException] {
        throw "Cannot lock '$manifestPath'. Another review may be writing it, or '$lockPath' may be stale. $($_.Exception.Message)"
    }

    $previousOutputEncoding = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = $utf8
        [System.IO.File]::WriteAllText($tempPath, '', $utf8)
        & jq -c --arg p $Component 'select(.component.path != $p)' $manifestPath |
            Add-Content -LiteralPath $tempPath -Encoding utf8NoBOM
        if ($LASTEXITCODE -ne 0) {
            throw 'Could not filter the review manifest; the original was not changed.'
        }
        [System.IO.File]::AppendAllText($tempPath, "$Record`n", $utf8)
        & jq -c . $tempPath > $null
        if ($LASTEXITCODE -ne 0) {
            throw 'The updated review manifest is invalid; the original was not changed.'
        }
        [System.IO.File]::Move($tempPath, $manifestPath, $true)
    }
    finally {
        try {
            [Console]::OutputEncoding = $previousOutputEncoding
        }
        finally {
            try {
                if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath -Force }
            }
            finally {
                $lock.Dispose()
                Remove-Item -LiteralPath $lockPath -Force
            }
        }
    }
}

function Update-ReviewManifest {
    $lockPath = "$manifestPath.lock"
    $tempPath = Join-Path (Split-Path -Parent $manifestPath) ".$([guid]::NewGuid().ToString('N')).tmp"
    try {
        $lock = [System.IO.File]::Open($lockPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
    }
    catch [System.IO.IOException] {
        throw "Cannot lock '$manifestPath'. Another review may be writing it, or '$lockPath' may be stale. $($_.Exception.Message)"
    }
    try {
        $records = [System.Collections.Generic.List[string]]::new()
        $staleDirectories = [System.Collections.Generic.List[string]]::new()
        $changed = $false
        foreach ($line in [System.IO.File]::ReadAllLines($manifestPath)) {
            if ([string]::IsNullOrWhiteSpace($line)) { continue }
            $record = ConvertFrom-Json -InputObject $line -AsHashtable -ErrorAction Stop
            if ($record -isnot [System.Collections.IDictionary] -or
                $record.component -isnot [System.Collections.IDictionary] -or
                $record.component.path -isnot [string] -or -not $record.component.path) {
                throw 'Invalid review manifest record; the original was not changed.'
            }
            $path = $record.component.path
            if ($path -cmatch '^zeninstallerPvt/ui/corp-src/cards/([^/]+)/[^/]+(?:/[^/]+)*\.(tsx?|mts)$' -and
                -not $path.Contains('/../') -and -not $path.Contains('/./')) {
                $cardDirectory = "zeninstallerPvt/ui/corp-src/cards/$($Matches[1])"
                $component = Join-Path $repoRoot $path
                if (-not (Test-Path -LiteralPath $component -PathType Leaf -ErrorAction Stop)) {
                    Write-Host "Removing review for missing component: $path"
                    $changed = $true
                    continue
                }
                $stale = (Get-BlobHash $component) -ne $record.component.gitHash
                foreach ($suiteName in @('mockTest', 'integrationTest')) {
                    $suite = $record[$suiteName]
                    if ($suite -and $suite.path) {
                        $suitePath = [System.IO.Path]::GetFullPath($suite.path, $repoRoot)
                        $relativeSuite = [System.IO.Path]::GetRelativePath($repoRoot, $suitePath)
                        if ([System.IO.Path]::IsPathRooted($relativeSuite) -or $relativeSuite -match '^(\.\.[\\/]|$)') {
                            throw "Invalid test path in review manifest: $($suite.path)"
                        }
                        if (-not (Test-Path -LiteralPath $suitePath -PathType Leaf -ErrorAction Stop)) {
                            $stale = $true
                        }
                        elseif ((Get-BlobHash $suitePath) -ne $suite.gitHash) {
                            $stale = $true
                        }
                    }
                    foreach ($pair in @(
                        @{ Source = 'mockTest'; Other = 'integrationTest'; Directory = $integrationTestDir }
                        @{ Source = 'integrationTest'; Other = 'mockTest'; Directory = $mockTestDir }
                    )) {
                        if ($record[$pair.Source].path -and -not $record[$pair.Other].path) {
                            $counterpart = Join-Path $pair.Directory (Split-Path -Leaf $record[$pair.Source].path)
                            if (Test-Path -LiteralPath $counterpart -PathType Leaf -ErrorAction Stop) { $stale = $true }
                        }
                    }
                }
                if ($stale) {
                    $staleDirectories.Add($cardDirectory)
                    if ($record.stale -ne $true) {
                        $record.stale = $true
                        $line = ConvertTo-Json -InputObject $record -Depth 100 -Compress
                        $changed = $true
                    }
                }
                elseif ($record.Contains('stale')) {
                    $record.Remove('stale')
                    $line = ConvertTo-Json -InputObject $record -Depth 100 -Compress
                    $changed = $true
                }
            }
            $records.Add($line)
        }
        if ($changed) {
            [System.IO.File]::WriteAllLines($tempPath, $records, $utf8)
            [System.IO.File]::Move($tempPath, $manifestPath, $true)
        }
        return $staleDirectories
    }
    finally {
        if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath -Force }
        $lock.Dispose()
        Remove-Item -LiteralPath $lockPath -Force
    }
}

# --------------------------- CHANGED CARD WORKFLOW ------------------------------------------

# Find changed card directories, match their mock specs
# by filename or UI component header and review each spec in an isolated process.
if ($PSCmdlet.ParameterSetName -eq 'ChangedCards') {
    # Resolve the revision to a commit before passing it to git diff.
    $baseCommit = git -C $repoRoot rev-parse --verify --end-of-options "$BaseRef^{commit}"
    if ($LASTEXITCODE -ne 0) {
        throw "Could not resolve Git revision '$BaseRef'."
    }

    # Compare tracked files in the working tree with the base commit.
    $trackedChanges = @(git -C $repoRoot -c core.quotepath=false diff --name-only $baseCommit --)
    if ($LASTEXITCODE -ne 0) {
        throw "Could not list changes against '$BaseRef'."
    }

    # Git diff omits untracked files, so collect those separately.
    $untrackedFiles = @(git -C $repoRoot -c core.quotepath=false ls-files --others --exclude-standard)
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not list untracked files.'
    }

    # A change anywhere inside a card's folder selects that card once.
    $staleDirectories = @(Update-ReviewManifest)
    $cardDirectories = @(
        ($trackedChanges + $untrackedFiles) |
            ForEach-Object {
                if ($_ -match '^(zeninstallerPvt/ui/corp-src/cards/[^/]+)/.+\.(tsx?|mts)$') {
                    $Matches[1]
                }
            } |
            Where-Object { Test-Path -LiteralPath (Join-Path $repoRoot $_) -PathType Container }
    )
    $cardDirectories = @(($cardDirectories + $staleDirectories) | Sort-Object -Unique)

    if ($cardDirectories.Count -eq 0) {
        Write-Host 'No changed installer card files found.'
        exit 0
    }

    $mockSpecs = Get-ChildItem -LiteralPath $mockTestDir -File |
        Where-Object { $_.Name -match '\.spec\.(ts|mts)$' }

    $itemsNeedingAttention = [System.Collections.Generic.List[string]]::new()

    foreach ($cardDirectory in $cardDirectories) {
        try {
            $spec = Get-CardMockSpec $cardDirectory $mockSpecs
        }
        catch [System.InvalidOperationException] {
            Write-Warning $_.Exception.Message
            $itemsNeedingAttention.Add($cardDirectory)
            continue
        }

        # Use a separate PowerShell process so one failed spec cannot exit the batch.
        Write-Host "Reviewing $($spec.Name) for $cardDirectory"
        & (Join-Path $PSHOME 'pwsh') -NoProfile -File $PSCommandPath -TestFile $spec.FullName

        if ($LASTEXITCODE -ne 0) {
            $itemsNeedingAttention.Add($spec.Name)
        }
    }

    $remainingStale = @(Update-ReviewManifest)
    if ($remainingStale.Count -gt 0) {
        $itemsNeedingAttention.AddRange([string[]]$remainingStale)
    }

    if ($itemsNeedingAttention.Count -gt 0) {
        Write-Warning "Review or verification needed for $($itemsNeedingAttention -join ', ')."
        exit 1
    }

    exit 0
}

# --------------------------- SINGLE SPEC WORKFLOW ------------------------------------------

# Validate the selected spec and integration opt-in,
# then locate its counterpart and the card identified by filename or header.
$specPath = [System.IO.Path]::GetFullPath($TestFile, $repoRoot)
$specDirectory = Split-Path -Parent $specPath

if (
    $specDirectory -notin @($mockTestDir, $integrationTestDir) -or
    $specPath -notmatch '\.spec\.(ts|mts)$'
) {
    throw 'Provide one .spec.ts or .spec.mts file directly inside the corp-src mock-tests or integration-tests folder.'
}

if (-not (Test-Path -LiteralPath $specPath -PathType Leaf)) {
    throw "Playwright spec not found at '$specPath'."
}

if ($specDirectory -eq $integrationTestDir -and -not $AllowIntegration) {
    throw 'Pass -AllowIntegration to run the selected integration spec.'
}

if (-not (Test-Path -LiteralPath $ptrGuide -PathType Leaf)) {
    throw "PTR guide not found at '$ptrGuide'."
}

$specRelativePath = [System.IO.Path]::GetRelativePath($repoRoot, $specPath).Replace('\', '/')
$counterpartDir = if ($specDirectory -eq $mockTestDir) { $integrationTestDir } else { $mockTestDir }
$counterpartPath = Join-Path $counterpartDir (Split-Path -Leaf $specPath)
$counterpartExists = Test-Path -LiteralPath $counterpartPath -PathType Leaf
$editableSpecs = @($specRelativePath)
if ($counterpartExists) {
    $editableSpecs += [System.IO.Path]::GetRelativePath($repoRoot, $counterpartPath).Replace('\', '/')
} else {
    Write-Warning "No matching counterpart spec found at '$counterpartPath'."
}
$editableSpecList = ($editableSpecs | ForEach-Object { "- $_" }) -join "`n"
# $writePermissions = ($editableSpecs | ForEach-Object { "write($_)" }) -join ','

# Capture input hashes before PTR runs so the manifest records the files
# actually reviewed, rather than any later PTD edits.
$specName = (Split-Path -Leaf $specPath) -replace '\.spec\.(ts|mts)$', ''
$cardPath = Join-Path $uiRoot "corp-src\cards\$specName"
$componentCandidates = @(
    foreach ($extension in @('tsx', 'ts', 'mts')) {
        $candidate = Join-Path $cardPath "$specName.$extension"
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { $candidate }
    }
)
if ($componentCandidates.Count -gt 1) {
    throw "Multiple entry components match '$specName'; cannot identify the card unambiguously."
}
$componentPath = if ($componentCandidates.Count -eq 1) {
    $componentCandidates[0]
} else {
    Get-HeaderComponentPath $specPath
}
$componentRelativePath = $null
if ($componentPath) {
    $candidatePath = [System.IO.Path]::GetRelativePath($repoRoot, $componentPath).Replace('\', '/')
    if ($candidatePath -match '^zeninstallerPvt/ui/corp-src/cards/[^/]+/.+\.(tsx?|mts)$') {
        if (-not (Test-Path -LiteralPath $componentPath -PathType Leaf)) {
            throw "UI component not found at '$componentPath'."
        }
        $componentRelativePath = $candidatePath
    }
}
if (-not $componentRelativePath) {
    throw "No installer card identified by filename or UI component header in '$specRelativePath'."
}
else {
    if (-not (Get-Command jq -ErrorAction SilentlyContinue)) {
        throw 'jq is required to save PTR findings in the review manifest.'
    }
    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Review manifest not found at '$manifestPath'."
    }
    $reviewedFiles = @($componentPath, $specPath)
    if ($counterpartExists) { $reviewedFiles += $counterpartPath }
    $reviewedHashes = @{}
    foreach ($path in $reviewedFiles) { $reviewedHashes[$path] = Get-BlobHash $path }
}

# Playwright matches positional filters as regexes against full test paths.
$escapedPathParts = $specRelativePath.Split('/') |
    ForEach-Object { [regex]::Escape($_) }
$playwrightFilter = '[\\/]' + ($escapedPathParts -join '[\\/]') + '$'

# --------------------------- PTR WORKFLOW ------------------------------------------

# PTR workflow: request a read-only review, validate its structured findings,
# and save them only if the reviewed files have not changed.
$reviewPrompt = @"
Read agents/PTR.md and use its Playwright review criteria for this task.

Review the card associated with "$specRelativePath" and its existing specs:
$editableSpecList
Resolved card implementation: $componentRelativePath
Use this path, or the UI component header when available. Inspect the
card's implementation and report actionable findings for the user.

For this scripted run, skip PTR's manifest access, hash and staleness
checks, and shell-based diagnostics. Do not run jq, git, or Playwright.
PowerShell will run the selected spec after you finish.

Use the PTR checks that can be performed by reading source and available
reports. Do not edit files. Report application regressions, missing evidence,
and snapshot mismatches rather than guessing. The calling script will run
Playwright afterward; test editing and automated repairs are disabled.

Return only one JSON object, without Markdown or other text. Its required
properties are mockFindings, integrationFindings, and generalFindings; each
must be an array of strings, including an empty array when there are none.
Put component and shared findings in generalFindings. Do not invent findings
or claim that a missing spec was reviewed.
"@

$previousOutputEncoding = [Console]::OutputEncoding
Push-Location -LiteralPath $repoRoot
try {
    [Console]::OutputEncoding = $utf8
    $reviewPrompt | & copilot --no-ask-user --silent `
        '--available-tools=view,grep,glob' `
        '--allow-tool=read' | Tee-Object -Variable reviewOutput
    $reviewExitCode = $LASTEXITCODE
}
finally {
    try { [Console]::OutputEncoding = $previousOutputEncoding }
    finally { Pop-Location }
}

if ($reviewExitCode -ne 0) {
    exit $reviewExitCode
}

$reviewText = ($reviewOutput | Out-String).Trim()
if ([string]::IsNullOrWhiteSpace($reviewText)) {
    throw 'PTR returned no review output.'
}

try {
    # Parse the full response when PTR returns raw JSON.
    $findings = ConvertFrom-Json -InputObject $reviewText -AsHashtable -ErrorAction Stop
}
catch {
    # Copilot can include commentary around a fenced JSON response.
    $jsonFencePattern = '(?im)^[ \t]*```json[ \t]*\r?\n(?<json>[\s\S]*?)^[ \t]*```[ \t]*\r?$'
    $jsonBlocks = [regex]::Matches($reviewText, $jsonFencePattern)

    if ($jsonBlocks.Count -ne 1) {
        throw "PTR output was not raw JSON. Expected exactly one fenced JSON block and found $($jsonBlocks.Count)."
    }

    $jsonText = $jsonBlocks[0].Groups['json'].Value.Trim()
    if ([string]::IsNullOrWhiteSpace($jsonText)) {
        throw 'PTR returned an empty fenced JSON block.'
    }

    try {
        $findings = ConvertFrom-Json -InputObject $jsonText -AsHashtable -ErrorAction Stop
    }
    catch {
        throw "PTR returned invalid JSON inside its fenced block. $($_.Exception.Message)"
    }
}

if ($findings -isnot [System.Collections.IDictionary]) {
    throw 'PTR must return a JSON object containing the findings arrays.'
}
foreach ($key in @('mockFindings', 'integrationFindings', 'generalFindings')) {
    if (-not $findings.Contains($key) -or $findings[$key] -isnot [array]) {
        throw "PTR must return '$key' as an array of strings."
    }
    foreach ($finding in $findings[$key]) {
        if ($finding -isnot [string]) { throw "PTR must return '$key' as an array of strings." }
    }
}

if ($componentRelativePath) {
    if ((Test-Path -LiteralPath $counterpartPath -PathType Leaf) -ne $counterpartExists) {
        throw "'$counterpartPath' changed during PTR review; the manifest was not updated."
    }
    foreach ($path in $reviewedFiles) {
        if ((Get-BlobHash $path) -ne $reviewedHashes[$path]) {
            throw "'$path' changed during PTR review; the manifest was not updated."
        }
    }
    $mockPath = if ($specDirectory -eq $mockTestDir) { $specPath } else { $counterpartPath }
    $integrationPath = if ($specDirectory -eq $integrationTestDir) { $specPath } else { $counterpartPath }
    $mockExists = $specDirectory -eq $mockTestDir -or $counterpartExists
    $integrationExists = $specDirectory -eq $integrationTestDir -or $counterpartExists
    $record = [ordered]@{
        component = @{
            path = $componentRelativePath
            gitHash = $reviewedHashes[$componentPath]
            reviewTimestamp = [DateTime]::UtcNow.ToString('o')
        }
        integrationTest = @{
            path = if ($integrationExists) { [System.IO.Path]::GetRelativePath($repoRoot, $integrationPath).Replace('\', '/') } else { '' }
            gitHash = if ($integrationExists) { $reviewedHashes[$integrationPath] } else { '' }
            findings = $findings.integrationFindings
        }
        mockTest = @{
            path = if ($mockExists) { [System.IO.Path]::GetRelativePath($repoRoot, $mockPath).Replace('\', '/') } else { '' }
            gitHash = if ($mockExists) { $reviewedHashes[$mockPath] } else { '' }
            findings = $findings.mockFindings
        }
        generalfindings = $findings.generalFindings
        reviewMethod = 'Scripted source review; manifest staleness checks and shell diagnostics were skipped.'
    } | ConvertTo-Json -Depth 20 -Compress
    Save-Review $componentRelativePath $record
    Write-Host "Saved PTR findings for $componentRelativePath."
}

# Verification workflow: run the selected spec once, without PTD repairs.
# for ($attempt = 0; $attempt -le 2; $attempt++) {
    $previousDebug = $env:DEBUG
    $previousOutputEncoding = [Console]::OutputEncoding
    Push-Location -LiteralPath $uiRoot
    try {
        [Console]::OutputEncoding = $utf8
        $env:DEBUG = (@($previousDebug, '-pw:api') | Where-Object { $_ }) -join ','
        & pnpm exec playwright test --config (Join-Path $repoRoot 'playwright.config.ts') $playwrightFilter 2>&1 | Tee-Object -Variable testOutput
        $playwrightExitCode = $LASTEXITCODE
    }
    finally {
        $env:DEBUG = $previousDebug
        try { [Console]::OutputEncoding = $previousOutputEncoding }
        finally { Pop-Location }
    }

    if ($playwrightExitCode -eq 0) {
        exit 0
    }
    exit $playwrightExitCode
