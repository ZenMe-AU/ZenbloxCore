<#
.SYNOPSIS
Reviews Playwright specs for cards affected by changed UI source or one selected spec.

.PARAMETER TestFile
Selects one Playwright spec. Accepts an absolute path or a path relative to
the repository root. Its existing same-named mock or integration counterpart
is also reviewed.

.PARAMETER AllowIntegration
Retained for compatibility. Reviewing an integration spec does not run it.

.PARAMETER BaseRef
Compares the working tree against this Git revision in changed-card mode.
Defaults to HEAD. Non-ignored untracked files are also considered.
Changed-card mode uses PTR to discover consumers of changed UI source and
selects their mock specs. PTD editing and repair are disabled.
Specs are matched by card folder name first, then by UI component headers for
naming exceptions. Missing or ambiguous matches are reported as failures.

.NOTES
Requires jq to update agents/PTR/reviewManifest.jsonl. Findings and Git blob
hashes identify the reviewed file versions. This script does not edit specs.

.EXAMPLE
.\agents\PTR\testReviewer.ps1

.EXAMPLE
.\agents\PTR\testReviewer.ps1 -BaseRef HEAD~1

.EXAMPLE
pwsh -NoProfile -File .\agents\PTR\testReviewer.ps1 -BaseRef HEAD~1

.EXAMPLE
.\agents\PTR\testReviewer.ps1 -TestFile 'zeninstallerPvt/ui/pwtests/corp-src/mock-tests/GithubLoginV2.spec.mts'

.EXAMPLE
.\agents\PTR\testReviewer.ps1 -TestFile 'zeninstallerPvt/ui/pwtests/corp-src/integration-tests/GithubLoginV2.spec.mts'
#>

[CmdletBinding(DefaultParameterSetName = 'ChangedCards')]
param(
    [Parameter(Mandatory, Position = 0, ParameterSetName = 'SingleSpec')]
    [string]$TestFile,

    [Parameter(ParameterSetName = 'SingleSpec')]
    [switch]$AllowIntegration,

    [Parameter(ParameterSetName = 'SingleSpec')]
    [string]$ChangedUIFiles,

    [Parameter(ParameterSetName = 'ChangedCards')]
    [string]$BaseRef = 'HEAD'
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'cardSpecSelection.psm1')

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$uiRoot = Join-Path $repoRoot 'zeninstallerPvt\ui'
$integrationTestDir = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
$mockTestDir = Join-Path $uiRoot 'pwtests\corp-src\mock-tests'
$ptrGuide = Join-Path $PSScriptRoot '..\PTR.md'
# $ptdGuide = Join-Path $PSScriptRoot '..\PTD.md'
$manifestPath = Join-Path $PSScriptRoot 'reviewManifest.jsonl'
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

function Get-PTRFinalMessage([string[]]$ReviewOutput) {
    $finalMessage = $null
    $turnId = $null
    $turnComplete = $false
    $resultSeen = $false
    $sessionId = $null
    foreach ($line in $ReviewOutput) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        if ($resultSeen) { throw 'PTR returned events after its final result.' }
        try {
            $event = ConvertFrom-Json -InputObject $line -AsHashtable -ErrorAction Stop
        }
        catch {
            throw "PTR returned an invalid Copilot event. $($_.Exception.Message)"
        }
        if ($event -isnot [System.Collections.IDictionary] -or $event.type -isnot [string]) {
            throw 'PTR returned an invalid Copilot event.'
        }
        switch ($event.type) {
            'assistant.turn_start' {
                if ($null -ne $turnId -and -not $turnComplete) {
                    throw 'PTR started another turn before completing the previous turn.'
                }
                if ($event.data -isnot [System.Collections.IDictionary] -or $event.data.turnId -isnot [string]) {
                    throw 'PTR returned a turn without an identifier.'
                }
                $turnId = $event.data.turnId
                $turnComplete = $false
                $finalMessage = $null
            }
            'assistant.message' {
                if ($null -eq $turnId -or $turnComplete -or
                    $event.data -isnot [System.Collections.IDictionary] -or $event.data.turnId -cne $turnId) {
                    throw 'PTR returned an assistant message outside the active turn.'
                }
                $finalMessage = $event.data
            }
            'tool.execution_start' {
                $finalMessage = $null
            }
            'assistant.turn_end' {
                if ($null -eq $turnId -or $turnComplete -or
                    $event.data -isnot [System.Collections.IDictionary] -or $event.data.turnId -cne $turnId) {
                    throw 'PTR returned an unexpected turn completion.'
                }
                $turnComplete = $true
            }
            'result' {
                if (-not $event.Contains('exitCode') -or $event.exitCode -isnot [long] -or $event.exitCode -ne 0) {
                    throw 'PTR did not report a successful Copilot result.'
                }
                $sessionId = $event.sessionId
                $resultSeen = $true
            }
        }
    }
    if (-not $resultSeen -or -not $turnComplete -or
        $finalMessage -isnot [System.Collections.IDictionary] -or
        $finalMessage.content -isnot [string] -or
        $finalMessage.toolRequests -isnot [array] -or $finalMessage.toolRequests.Count -ne 0) {
        throw 'PTR did not return a completed final assistant message.'
    }
    return @{ content = $finalMessage.content; sessionId = $sessionId }
}

function Get-AffectedCards([string[]]$ChangedFiles, [string[]]$ChangedCards, [System.IO.FileInfo[]]$MockSpecs) {
    $filesJson = ConvertTo-Json -InputObject $ChangedFiles -Compress
    $cardsJson = ConvertTo-Json -InputObject $ChangedCards -Compress
    $prompt = @"
Act as PTR, the Playwright test reviewer. Inspect the repository with read-only
tools to find every installer card directly or indirectly using the changed
UI source files below. Follow imports, re-exports and other relevant references,
including shared components inside the cards directory. Deleted files may no
longer exist; investigate their remaining references and report uncertainty
if you cannot determine their consumers.

Changed files: $filesJson
Changed card directories: $cardsJson

The script will review every changed card directory itself. Identify a changed
directory as shared only when it is a shared component, not an installer card;
an installer card without tests is still a card. List all affected installer
card directories, even if they have no tests. If any dependency or
classification cannot be determined, explain it in uncertainties rather than
guessing. An empty affectedCards array is valid when there are no consumers.

Return only one JSON object with these arrays of strings:
examinedFiles (every changed file above), sharedDirectories (changed card
directories that are shared components, not cards), affectedCards (repository-
relative zeninstallerPvt/ui/corp-src/cards/<card> directories), uncertainties.
Do not edit files or run commands.
"@
    $previousOutputEncoding = [Console]::OutputEncoding
    Push-Location -LiteralPath $repoRoot
    try {
        [Console]::OutputEncoding = $utf8
        $output = @($prompt | & copilot --no-ask-user --silent --output-format json `
            '--available-tools=view,grep,glob' '--allow-tool=read')
        $exitCode = $LASTEXITCODE
    }
    finally {
        [Console]::OutputEncoding = $previousOutputEncoding
        Pop-Location
    }
    if ($exitCode -ne 0) { throw "PTR affected-card discovery failed with exit code $exitCode." }
    $response = Get-PTRFinalMessage $output
    try {
        $selection = ConvertFrom-Json -InputObject $response.content -AsHashtable -ErrorAction Stop
    }
    catch {
        throw "PTR affected-card discovery returned invalid JSON: $($_.Exception.Message)"
    }
    if ($selection -isnot [System.Collections.IDictionary]) {
        throw 'PTR affected-card discovery must return a JSON object.'
    }
    foreach ($key in @('examinedFiles', 'sharedDirectories', 'affectedCards', 'uncertainties')) {
        if ($selection[$key] -isnot [array] -or @($selection[$key] | Where-Object { $_ -isnot [string] -or [string]::IsNullOrWhiteSpace($_) }).Count) {
            throw "PTR affected-card discovery must return '$key' as an array of non-empty strings."
        }
    }
    if ($selection.uncertainties.Count) {
        throw "PTR could not determine all affected cards: $($selection.uncertainties -join '; ')"
    }
    if (@(Compare-Object -ReferenceObject $ChangedFiles -DifferenceObject $selection.examinedFiles -CaseSensitive).Count -or
        @($selection.examinedFiles | Sort-Object -Unique).Count -ne $ChangedFiles.Count) {
        throw 'PTR did not examine exactly the changed UI files.'
    }
    foreach ($directory in $selection.sharedDirectories) {
        if ($directory -cnotin $ChangedCards -or
            @(Get-CardMockMatches $repoRoot $directory $MockSpecs).Count -gt 0 -or
            (Test-Path -LiteralPath (Join-Path $repoRoot "$directory/stateMachine.ts") -PathType Leaf)) {
            throw "PTR returned an invalid shared directory: $directory"
        }
    }
    foreach ($directory in $selection.affectedCards) {
        if ($directory -cnotmatch '^zeninstallerPvt/ui/corp-src/cards/[A-Za-z0-9_-]+$' -or
            -not (Test-Path -LiteralPath (Join-Path $repoRoot $directory) -PathType Container) -or
            $directory -cin $selection.sharedDirectories) {
            throw "PTR returned an invalid affected card: $directory"
        }
    }
    return @(@($ChangedCards | Where-Object { $_ -cnotin $selection.sharedDirectories }) + $selection.affectedCards |
        Sort-Object -Unique)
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
                $component = Join-Path $repoRoot $path
                if (-not (Test-Path -LiteralPath $component -PathType Leaf -ErrorAction Stop)) {
                    Write-Host "Removing review for missing component: $path"
                    $changed = $true
                    continue
                }
            }
            $records.Add($line)
        }
        if ($changed) {
            [System.IO.File]::WriteAllLines($tempPath, $records, $utf8)
            [System.IO.File]::Move($tempPath, $manifestPath, $true)
        }
    }
    finally {
        if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath -Force }
        $lock.Dispose()
        Remove-Item -LiteralPath $lockPath -Force
    }
}

# --------------------------- CHANGED CARD WORKFLOW ------------------------------------------

# Discover affected cards and review their mock specs in isolated processes.
if ($PSCmdlet.ParameterSetName -eq 'ChangedCards') {
    $changedFiles = @(Get-ChangedSourceFiles $repoRoot $BaseRef -IncludeRenamedSources | Where-Object {
        $_ -cmatch '^zeninstallerPvt/ui/corp-src/.+\.(tsx?|mts)$'
    })
    if ($changedFiles.Count -eq 0) {
        Update-ReviewManifest
        Write-Host 'No changed installer card files found.'
        exit 0
    }

    $changedCards = @($changedFiles | ForEach-Object {
        if ($_ -cmatch '^(zeninstallerPvt/ui/corp-src/cards/[^/]+)/') { $Matches[1] }
    } | Where-Object { Test-Path -LiteralPath (Join-Path $repoRoot $_) -PathType Container } | Sort-Object -Unique)
    $mockSpecs = @(Get-ChildItem -LiteralPath $mockTestDir -File |
        Where-Object { $_.Name -match '\.spec\.(ts|mts)$' })
    Write-Host 'Discovering cards affected by changed UI files.'
    $cardDirectories = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    Update-ReviewManifest
    if ($cardDirectories.Count -eq 0) {
        Write-Host 'No affected installer cards found.'
        exit 0
    }

    $itemsNeedingAttention = [System.Collections.Generic.List[string]]::new()

    foreach ($cardDirectory in $cardDirectories) {
        try {
            $spec = Get-CardMockSpec $repoRoot $cardDirectory $mockSpecs
        }
        catch [System.InvalidOperationException] {
            Write-Warning $_.Exception.Message
            $itemsNeedingAttention.Add($cardDirectory)
            continue
        }

        # Use a separate PowerShell process so one failed spec cannot exit the batch.
        Write-Host "Reviewing $($spec.Name) for $cardDirectory"
        & (Join-Path $PSHOME 'pwsh') -NoProfile -File $PSCommandPath -TestFile $spec.FullName `
            -ChangedUIFiles ($changedFiles -join "`n")

        if ($LASTEXITCODE -ne 0) {
            $itemsNeedingAttention.Add($spec.Name)
        }
    }

    if ($itemsNeedingAttention.Count -gt 0) {
        Write-Warning "Review needed for $($itemsNeedingAttention -join ', ')."
        exit 1
    }

    exit 0
}

# --------------------------- SINGLE SPEC WORKFLOW ------------------------------------------

# Validate the selected spec, then locate its counterpart and card.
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

Changed UI files (when running a changed-file review):
$ChangedUIFiles
Consider their effect on this card and its tests.

For this scripted run, skip PTR's manifest access, hash and staleness
checks, and shell-based diagnostics. Do not run jq, git, or Playwright.

Use the PTR checks that can be performed by reading source and available
reports. Do not edit files. Report application regressions, missing evidence,
and snapshot mismatches rather than guessing. Playwright is not run by this
review; test editing and automated repairs are disabled.

Do not output progress reports or draft findings. In your final message,
return only one JSON object, without Markdown or other text. Its required
properties are mockFindings, integrationFindings, and generalFindings; each
must be an array of strings, including an empty array when there are none.
Put component and shared findings in generalFindings. Do not invent findings
or claim that a missing spec was reviewed.
"@

function ConvertFrom-PTRReview([string]$Content) {
    $reviewText = $Content.Trim()
    if ([string]::IsNullOrWhiteSpace($reviewText)) {
        throw [System.FormatException]::new('PTR returned an empty final assistant message.')
    }
    Write-Host $reviewText

    # Parse the full response when PTR returns raw JSON.
    try {
        $findings = ConvertFrom-Json -InputObject $reviewText -AsHashtable -ErrorAction Stop
    }
    catch {
        $jsonFencePattern = '(?im)\A```json[ \t]*\r?\n(?<json>[\s\S]*?)^[ \t]*```[ \t]*\z'
        $jsonBlocks = [regex]::Matches($reviewText, $jsonFencePattern)
        if ($jsonBlocks.Count -ne 1) {
            throw [System.FormatException]::new('PTR final message must contain only one JSON object or fenced JSON block.')
        }
        $jsonText = $jsonBlocks[0].Groups['json'].Value.Trim()
        if ([string]::IsNullOrWhiteSpace($jsonText)) {
            throw [System.FormatException]::new('PTR returned an empty fenced JSON block.')
        }
        try {
            $findings = ConvertFrom-Json -InputObject $jsonText -AsHashtable -ErrorAction Stop
        }
        catch {
            throw [System.FormatException]::new("PTR returned invalid JSON inside its fenced block. $($_.Exception.Message)")
        }
    }

    if ($findings -isnot [System.Collections.IDictionary]) {
        throw [System.FormatException]::new('PTR must return a JSON object containing the findings arrays.')
    }
    foreach ($key in @('mockFindings', 'integrationFindings', 'generalFindings')) {
        if (-not $findings.Contains($key) -or $findings[$key] -isnot [array]) {
            throw [System.FormatException]::new("PTR must return '$key' as an array of strings.")
        }
        foreach ($finding in $findings[$key]) {
            if ($finding -isnot [string]) { throw [System.FormatException]::new("PTR must return '$key' as an array of strings.") }
        }
    }
    return $findings
}

$correctionPrompt = @"
Your preceding final response was invalid because it did not contain exactly
one valid JSON report. Consolidate your review into one final JSON object.
Return only that object, with no draft, Markdown, commentary, or other text.
Use mockFindings, integrationFindings, and generalFindings arrays of strings.
Preserve the review's actionable findings and do not invent new findings.
"@

for ($reviewAttempt = 0; $reviewAttempt -lt 2; $reviewAttempt++) {
    $previousOutputEncoding = [Console]::OutputEncoding
    Push-Location -LiteralPath $repoRoot
    try {
        [Console]::OutputEncoding = $utf8
        if ($reviewAttempt -eq 0) {
            $reviewOutput = @($reviewPrompt | & copilot --no-ask-user --silent --output-format json `
                '--available-tools=view,grep,glob' '--allow-tool=read')
        } else {
            $reviewOutput = @($correctionPrompt | & copilot --resume $sessionId --no-ask-user --silent `
                --output-format json '--available-tools=')
        }
        $reviewExitCode = $LASTEXITCODE
    }
    finally {
        try { [Console]::OutputEncoding = $previousOutputEncoding }
        finally { Pop-Location }
    }
    if ($reviewExitCode -ne 0) { exit $reviewExitCode }

    $response = Get-PTRFinalMessage $reviewOutput
    if ($reviewAttempt -eq 1) {
        $returnedSessionId = [guid]::Empty
        if ($response.sessionId -isnot [string] -or
            -not [guid]::TryParse($response.sessionId, [ref]$returnedSessionId) -or
            $returnedSessionId -ne $parsedSessionId) {
            throw 'PTR correction did not return the original review session.'
        }
    }
    try {
        $findings = ConvertFrom-PTRReview $response.content
        break
    }
    catch [System.FormatException] {
        if ($reviewAttempt -eq 1) { throw }
        $sessionId = $response.sessionId
        $parsedSessionId = [guid]::Empty
        if ($sessionId -isnot [string] -or -not [guid]::TryParse($sessionId, [ref]$parsedSessionId)) {
            throw 'PTR returned an invalid final report and no usable session ID for correction.'
        }
        Write-Warning "PTR returned an invalid final report; requesting one correction. $($_.Exception.Message)"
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

exit 0
