<#
.SYNOPSIS
Reviews Playwright specs for cards affected by changed UI source or one selected spec.

.PARAMETER TestFile
Selects one Playwright spec. Accepts an absolute path or a path relative to
the repository root. Its existing same-named mock or integration counterpart
is also reviewed.

.PARAMETER CardDirectory
Reviews a card's source and whichever mock and integration specs exist.
Missing specs are recorded as findings, not execution failures.

.PARAMETER AllowIntegration
Retained for compatibility. Reviewing an integration spec does not run it.

.PARAMETER BaseRef
Compares the working tree against this Git revision in changed-card mode.
Defaults to HEAD. Non-ignored untracked files are also considered.
Changed-card mode uses PTR to discover consumers of changed UI source and
reviews their source and available specs. PTD editing and repair are disabled.
Specs are matched by card folder name first, then by UI component headers for
naming exceptions. Ambiguous matches are reported as failures.

.PARAMETER MaxWorkers
Maximum concurrent card reviews in changed-card mode. Defaults to 3.

.PARAMETER ResultPath
Writes a validated card or single-spec review to this worker result file instead of
updating the manifest. Used internally by changed-card mode.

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

    [Parameter(Mandatory, ParameterSetName = 'SingleCard')]
    [string]$CardDirectory,

    [Parameter(ParameterSetName = 'SingleSpec')]
    [switch]$AllowIntegration,

    [Parameter(ParameterSetName = 'SingleSpec')]
    [Parameter(ParameterSetName = 'SingleCard')]
    [string]$ChangedUIFiles,

    [Parameter(ParameterSetName = 'SingleSpec')]
    [Parameter(ParameterSetName = 'SingleCard')]
    [string]$ResultPath,

    [Parameter(ParameterSetName = 'ChangedCards')]
    [string]$BaseRef = 'HEAD',

    [Parameter(ParameterSetName = 'ChangedCards')]
    [ValidateRange(1, 32)]
    [int]$MaxWorkers = 3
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

function ConvertFrom-PTRJson([string]$Content) {
    $text = $Content.Trim()
    if ([string]::IsNullOrWhiteSpace($text)) {
        throw [System.FormatException]::new('PTR returned an empty final assistant message.')
    }
    Write-Host $text
    try {
        $value = ConvertFrom-Json -InputObject $text -AsHashtable -NoEnumerate -ErrorAction Stop
    }
    catch {
        $jsonFencePattern = '(?im)\A```json[ \t]*\r?\n(?<json>[\s\S]*?)^[ \t]*```[ \t]*\z'
        $jsonBlocks = [regex]::Matches($text, $jsonFencePattern)
        if ($jsonBlocks.Count -ne 1) {
            throw [System.FormatException]::new('PTR final message must contain only one JSON object or fenced JSON block.')
        }
        $jsonText = $jsonBlocks[0].Groups['json'].Value.Trim()
        if ([string]::IsNullOrWhiteSpace($jsonText)) {
            throw [System.FormatException]::new('PTR returned an empty fenced JSON block.')
        }
        try {
            $value = ConvertFrom-Json -InputObject $jsonText -AsHashtable -NoEnumerate -ErrorAction Stop
        }
        catch {
            throw [System.FormatException]::new("PTR returned invalid JSON inside its fenced block. $($_.Exception.Message)")
        }
    }
    if ($value -isnot [System.Collections.IDictionary]) {
        throw [System.FormatException]::new('PTR must return one JSON object.')
    }
    return $value
}

function Get-AffectedCards([string[]]$ChangedFiles, [string[]]$ChangedCards, [System.IO.FileInfo[]]$MockSpecs) {
    $filesJson = ConvertTo-Json -InputObject $ChangedFiles -Compress
    $cardsJson = ConvertTo-Json -InputObject $ChangedCards -Compress
    $candidateDirectories = @(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'zeninstallerPvt\ui\corp-src\cards') -Directory |
        ForEach-Object { [System.IO.Path]::GetRelativePath($repoRoot, $_.FullName).Replace('\', '/') } |
        Sort-Object)
    $candidatesJson = ConvertTo-Json -InputObject $candidateDirectories -Compress
    $prompt = @"
Act as PTR, the Playwright test reviewer. Inspect the repository with read-only
tools to find every installer card directly or indirectly using the changed
UI source files below. Follow imports, re-exports and other relevant references,
including shared components inside the cards directory. Deleted files may no
longer exist; investigate their remaining references and report uncertainty
if you cannot determine their consumers.

Changed files: $filesJson
Changed card directories: $cardsJson
Existing directory candidates: $candidatesJson

Only return affectedCards from these existing directories after verifying they
are installer cards. Top-level files directly in cards/ are modules, not
directory review targets: follow their consumers into existing card directories.
Do not invent a directory from a module filename. Inspect the complete consumer
chain, including nested files within each card. App.tsx is a composition root;
its imports alone do not make sibling cards consumers of each other.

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
Return the object itself, without Markdown, commentary, or draft selections.
Do not edit files or run commands.
"@
    $correctionPrompt = @"
Your preceding final discovery response did not match the required JSON format.
Return only one JSON object, without Markdown, commentary, or draft selections.
Required properties: examinedFiles, sharedDirectories, affectedCards,
uncertainties. Each must be an array of strings, empty when appropriate.
Preserve your discovered consumers and all uncertainty; do not invent results
or claim to have examined files you did not examine. If discovery was incomplete,
explain that in uncertainties. Do not return review findings.
Original changed files: $filesJson
Original changed card directories: $cardsJson
"@
    $formatCorrectionUsed = $false
    $investigationUsed = $false
    $readTools = $true
    for ($discoveryAttempt = 0; $discoveryAttempt -lt 3; $discoveryAttempt++) {
        $previousOutputEncoding = [Console]::OutputEncoding
        Push-Location -LiteralPath $repoRoot
        try {
            [Console]::OutputEncoding = $utf8
            if ($discoveryAttempt -eq 0) {
                $output = @($prompt | & copilot --no-ask-user --silent --output-format json `
                    '--available-tools=view,grep,glob' '--allow-tool=read')
            }
            elseif ($readTools) {
                $output = @($prompt | & copilot --resume $sessionId --no-ask-user --silent --output-format json `
                    '--available-tools=view,grep,glob' '--allow-tool=read')
            }
            else {
                $output = @($prompt | & copilot --resume $sessionId --no-ask-user --silent `
                    --output-format json '--available-tools=')
            }
            $exitCode = $LASTEXITCODE
        }
        finally {
            try { [Console]::OutputEncoding = $previousOutputEncoding }
            finally { Pop-Location }
        }
        if ($exitCode -ne 0) { throw "PTR affected-card discovery failed with exit code $exitCode." }
        $response = Get-PTRFinalMessage $output
        if ($discoveryAttempt -gt 0) {
            $returnedSessionId = [guid]::Empty
            if ($response.sessionId -isnot [string] -or
                -not [guid]::TryParse($response.sessionId, [ref]$returnedSessionId) -or
                $returnedSessionId -ne $parsedSessionId) {
                throw 'PTR discovery follow-up did not return the original discovery session.'
            }
        }
        $formatValid = $false
        try {
            $selection = ConvertFrom-PTRJson $response.content
            foreach ($key in @('examinedFiles', 'sharedDirectories', 'affectedCards', 'uncertainties')) {
                if ($selection[$key] -isnot [array] -or @($selection[$key] | Where-Object { $_ -isnot [string] -or [string]::IsNullOrWhiteSpace($_) }).Count) {
                    throw [System.FormatException]::new("PTR affected-card discovery must return '$key' as an array of non-empty strings.")
                }
            }
            $formatValid = $true
        }
        catch [System.FormatException] {
            if ($formatCorrectionUsed) { throw }
            $formatCorrectionUsed = $true
            $prompt = $correctionPrompt
            $readTools = $false
            Write-Warning "PTR returned invalid discovery JSON; requesting one correction. $($_.Exception.Message)"
        }
        if ($formatValid) {
            if ($selection.uncertainties.Count -eq 0) { break }
            if ($investigationUsed) {
                throw "PTR could not determine all affected cards after follow-up: $($selection.uncertainties -join '; ')"
            }
            $investigationUsed = $true
            $uncertaintiesJson = ConvertTo-Json -InputObject $selection.uncertainties -Compress
            $prompt = @"
Continue the same read-only discovery. Use view, grep and glob to investigate
each unresolved point before returning a final selection. Do not merely remove
uncertainty statements or guess; keep anything you cannot resolve.
Unresolved points: $uncertaintiesJson
Original changed files: $filesJson
Original changed card directories: $cardsJson
Existing directory candidates: $candidatesJson
Top-level files in cards/ are modules, not directory review targets. Trace them
through shared and nested modules to their actual installer card consumers.
Verify nested imports and re-exports; do not infer consumers from App.tsx alone.
Return the complete selection, preserving all previously verified affected cards.
Return only one JSON object with examinedFiles, sharedDirectories, affectedCards,
and uncertainties arrays of strings. affectedCards must use existing directory
candidates, never paths invented from module filenames. Do not edit files or run commands.
"@
            $readTools = $true
            Write-Warning "PTR discovery is incomplete; requesting one read-only investigation: $($selection.uncertainties -join '; ')"
        }
        if ($discoveryAttempt -eq 0) {
            $sessionId = $response.sessionId
            $parsedSessionId = [guid]::Empty
            if ($sessionId -isnot [string] -or -not [guid]::TryParse($sessionId, [ref]$parsedSessionId)) {
                throw 'PTR discovery needs a follow-up but returned no usable session ID.'
            }
        }
    }
    if (@(Compare-Object -ReferenceObject $ChangedFiles -DifferenceObject $selection.examinedFiles -CaseSensitive).Count -or
        @($selection.examinedFiles | Sort-Object -Unique).Count -ne $ChangedFiles.Count) {
        throw 'PTR did not examine exactly the changed UI files.'
    }
    foreach ($directory in $selection.sharedDirectories) {
        if ($directory -cnotin $ChangedCards -or
            @(Get-CardSpecMatches $repoRoot $directory $MockSpecs).Count -gt 0 -or
            (Test-Path -LiteralPath (Join-Path $repoRoot "$directory/stateMachine.ts") -PathType Leaf)) {
            throw "PTR returned an invalid shared directory: $directory"
        }
    }
    foreach ($directory in $selection.affectedCards) {
        if ($directory -cnotmatch '^zeninstallerPvt/ui/corp-src/cards/[A-Za-z0-9_-]+$' -or
            $directory -cnotin $candidateDirectories -or
            $directory -cin $selection.sharedDirectories) {
            throw "PTR returned an invalid affected card: $directory"
        }
    }
    return @(@($ChangedCards | Where-Object { $_ -cnotin $selection.sharedDirectories }) + $selection.affectedCards |
        Sort-Object -Unique)
}

function Get-CardReviewInputs([string]$Directory) {
    $cardPath = [System.IO.Path]::GetFullPath($Directory, $repoRoot)
    $relative = [System.IO.Path]::GetRelativePath($repoRoot, $cardPath).Replace('\', '/')
    if ($relative -cnotmatch '^zeninstallerPvt/ui/corp-src/cards/[A-Za-z0-9_-]+$' -or
        -not (Test-Path -LiteralPath $cardPath -PathType Container)) {
        throw "Invalid installer card directory: $Directory"
    }
    $inputs = @{ ComponentPath = ''; MockPath = ''; IntegrationPath = '' }
    foreach ($suite in @(
        @{ Kind = 'mock'; Directory = $mockTestDir; Key = 'MockPath' }
        @{ Kind = 'integration'; Directory = $integrationTestDir; Key = 'IntegrationPath' }
    )) {
        $specs = @(if (Test-Path -LiteralPath $suite.Directory -PathType Container) {
            Get-ChildItem -LiteralPath $suite.Directory -File | Where-Object { $_.Name -match '\.spec\.(ts|mts)$' }
        })
        $matches = @(Get-CardSpecMatches $repoRoot $relative $specs)
        if ($matches.Count -gt 1) {
            throw "Expected one $($suite.Kind) spec for $relative by filename or UI component header; found $($matches.Count)."
        }
        if ($matches.Count) { $inputs[$suite.Key] = $matches[0].FullName }
    }
    $name = Split-Path -Leaf $cardPath
    $candidates = @(foreach ($extension in @('tsx', 'ts', 'mts')) {
        $path = Join-Path $cardPath "$name.$extension"
        if (Test-Path -LiteralPath $path -PathType Leaf) { $path }
    })
    if ($candidates.Count -eq 0) {
        $candidates = @(@($inputs.MockPath, $inputs.IntegrationPath) | Where-Object { $_ } |
            ForEach-Object { Get-HeaderComponentPath $_ } | Sort-Object -Unique)
    }
    if ($candidates.Count -eq 0) {
        $candidates = @(Get-ChildItem -LiteralPath $cardPath -File -Filter '*.tsx' | Select-Object -ExpandProperty FullName)
    }
    if ($candidates.Count -ne 1) {
        throw "No unique entry component identified for $relative; found $($candidates.Count) candidates."
    }
    $component = [System.IO.Path]::GetRelativePath($repoRoot, $candidates[0]).Replace('\', '/')
    if (-not $component.StartsWith("$relative/", [StringComparison]::Ordinal) -or
        $component -cnotmatch '\.(tsx?|mts)$' -or -not (Test-Path -LiteralPath $candidates[0] -PathType Leaf)) {
        throw "Invalid entry component for $relative."
    }
    $inputs.ComponentPath = $candidates[0]
    return $inputs
}

function Read-WorkerReview($Worker) {
    $record = ConvertFrom-Json -InputObject ([System.IO.File]::ReadAllText($Worker.ResultPath)) -AsHashtable -ErrorAction Stop
    if ($record -isnot [System.Collections.IDictionary]) { throw 'Expected one review object.' }
    foreach ($key in @('component', 'mockTest', 'integrationTest')) {
        if ($record[$key] -isnot [System.Collections.IDictionary] -or
            $record[$key].path -isnot [string] -or $record[$key].gitHash -isnot [string]) {
            throw "Invalid '$key' file record."
        }
    }
    $component = $record.component.path
    if (-not $component.StartsWith("$($Worker.CardDirectory)/", [StringComparison]::Ordinal) -or
        $component -cnotmatch '\.(tsx?|mts)$' -or
        [System.IO.Path]::GetRelativePath($repoRoot, (Join-Path $repoRoot $component)).Replace('\', '/') -cne $component) {
        throw 'Review component does not belong to the selected card.'
    }
    $inputs = Get-CardReviewInputs $Worker.CardDirectory
    foreach ($entry in @(
        @{ Record = $record.component; Path = $inputs.ComponentPath }
        @{ Record = $record.mockTest; Path = $inputs.MockPath }
        @{ Record = $record.integrationTest; Path = $inputs.IntegrationPath }
    )) {
        $expected = if ($entry.Path) { [System.IO.Path]::GetRelativePath($repoRoot, $entry.Path).Replace('\', '/') } else { '' }
        if ($entry.Record.path -cne $expected) { throw 'Review files do not match the selected card.' }
    }
    foreach ($findings in @(
        @{ Value = $record.mockTest.findings }
        @{ Value = $record.integrationTest.findings }
        @{ Value = $record.generalfindings }
    )) {
        if ($findings.Value -isnot [array] -or @($findings.Value | Where-Object { $_ -isnot [string] }).Count) {
            throw 'Review findings must be arrays of strings.'
        }
    }
    foreach ($suite in @($record.mockTest, $record.integrationTest)) {
        if (-not $suite.path -and $suite.findings.Count -eq 0) {
            throw 'Absent specs must have an explicit missing-spec finding.'
        }
    }
    foreach ($file in @($record.component, $record.mockTest, $record.integrationTest)) {
        if ($file.path) {
            $path = Join-Path $repoRoot $file.path
            if (-not (Test-Path -LiteralPath $path -PathType Leaf) -or (Get-BlobHash $path) -cne $file.gitHash) {
                throw "Reviewed file changed or is missing: $($file.path)"
            }
        }
        elseif ($file.gitHash) { throw 'Absent specs must have empty hashes.' }
    }
    return ConvertTo-Json -InputObject $record -Depth 20 -Compress
}

function Save-Reviews([string[]]$Records) {
    $components = @($Records | ForEach-Object {
        (ConvertFrom-Json -InputObject $_ -AsHashtable -ErrorAction Stop).component.path
    })
    if ($components.Count -eq 0 -or
        @($components | Where-Object { $_ -isnot [string] -or [string]::IsNullOrWhiteSpace($_) }).Count -or
        @($components | Sort-Object -Unique).Count -ne $components.Count) {
        throw 'Reviews must have distinct, non-empty component paths.'
    }
    $pathsJson = ConvertTo-Json -InputObject $components -Compress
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
        & jq -c --argjson paths $pathsJson 'select(.component.path as $p | $paths | index($p) | not)' $manifestPath |
            Add-Content -LiteralPath $tempPath -Encoding utf8NoBOM
        if ($LASTEXITCODE -ne 0) {
            throw 'Could not filter the review manifest; the original was not changed.'
        }
        [System.IO.File]::AppendAllText($tempPath, ($Records -join "`n") + "`n", $utf8)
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
    $mockSpecs = @(if (Test-Path -LiteralPath $mockTestDir -PathType Container) {
        Get-ChildItem -LiteralPath $mockTestDir -File | Where-Object { $_.Name -match '\.spec\.(ts|mts)$' }
    })
    Write-Host 'Discovering cards affected by changed UI files.'
    $cardDirectories = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    Update-ReviewManifest
    if ($cardDirectories.Count -eq 0) {
        Write-Host 'No affected installer cards found.'
        exit 0
    }

    $itemsNeedingAttention = [System.Collections.Generic.List[string]]::new()
    $resultDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "ptr-workers-$([guid]::NewGuid().ToString('N'))"
    $null = New-Item -ItemType Directory -Path $resultDirectory
    try {
        $reviewerPath = $PSCommandPath
        $changedUIFileList = $changedFiles -join "`n"
        $workerResults = @($cardDirectories | ForEach-Object -Parallel {
            $ErrorActionPreference = 'Stop'
            $directory = $_
            $resultPath = Join-Path $using:resultDirectory "$([guid]::NewGuid().ToString('N')).json"
            try {
                $output = @(& (Join-Path $PSHOME 'pwsh') -NoProfile -File $using:reviewerPath `
                    -CardDirectory $directory -ChangedUIFiles $using:changedUIFileList -ResultPath $resultPath 2>&1)
                $exitCode = $LASTEXITCODE
            }
            catch {
                $output = @($_.Exception.Message)
                $exitCode = 1
            }
            [pscustomobject]@{
                CardDirectory = $directory
                ResultPath = $resultPath; ExitCode = $exitCode; Output = $output
            }
        } -ThrottleLimit $MaxWorkers)

        $records = [System.Collections.Generic.List[string]]::new()
        foreach ($worker in ($workerResults | Sort-Object CardDirectory)) {
            Write-Host "PTR worker for $($worker.CardDirectory):"
            foreach ($line in $worker.Output) { Write-Host "$line" }
            if ($worker.ExitCode -ne 0) {
                Write-Warning "PTR worker exited with code $($worker.ExitCode)."
                $itemsNeedingAttention.Add($worker.CardDirectory)
                continue
            }
            try {
                $records.Add((Read-WorkerReview $worker))
            }
            catch {
                Write-Warning "Invalid PTR result for $($worker.CardDirectory): $($_.Exception.Message)"
                $itemsNeedingAttention.Add($worker.CardDirectory)
            }
        }
        if ($records.Count) { Save-Reviews $records.ToArray() }
    }
    finally {
        Remove-Item -LiteralPath $resultDirectory -Recurse -Force
    }

    if ($itemsNeedingAttention.Count -gt 0) {
        Write-Warning "Review needed for $($itemsNeedingAttention -join ', ')."
        exit 1
    }

    exit 0
}

# --------------------------- SINGLE SPEC WORKFLOW ------------------------------------------

if (-not (Test-Path -LiteralPath $ptrGuide -PathType Leaf)) {
    throw "PTR guide not found at '$ptrGuide'."
}

if ($PSCmdlet.ParameterSetName -eq 'SingleCard') {
    $inputs = Get-CardReviewInputs $CardDirectory
    $componentPath = $inputs.ComponentPath
    $componentRelativePath = [System.IO.Path]::GetRelativePath($repoRoot, $componentPath).Replace('\', '/')
    $mockPath = $inputs.MockPath
    $integrationPath = $inputs.IntegrationPath
}
else {
    $specPath = [System.IO.Path]::GetFullPath($TestFile, $repoRoot)
    $specDirectory = Split-Path -Parent $specPath
    if ($specDirectory -notin @($mockTestDir, $integrationTestDir) -or $specPath -notmatch '\.spec\.(ts|mts)$') {
        throw 'Provide one .spec.ts or .spec.mts file directly inside the corp-src mock-tests or integration-tests folder.'
    }
    if (-not (Test-Path -LiteralPath $specPath -PathType Leaf)) {
        throw "Playwright spec not found at '$specPath'."
    }
    $specRelativePath = [System.IO.Path]::GetRelativePath($repoRoot, $specPath).Replace('\', '/')
    $counterpartDir = if ($specDirectory -eq $mockTestDir) { $integrationTestDir } else { $mockTestDir }
    $counterpartPath = Join-Path $counterpartDir (Split-Path -Leaf $specPath)
    $counterpartExists = Test-Path -LiteralPath $counterpartPath -PathType Leaf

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
    $mockPath = if ($specDirectory -eq $mockTestDir) { $specPath } elseif ($counterpartExists) { $counterpartPath } else { '' }
    $integrationPath = if ($specDirectory -eq $integrationTestDir) { $specPath } elseif ($counterpartExists) { $counterpartPath } else { '' }
}
$cardRelativePath = ($componentRelativePath -split '/')[0..4] -join '/'
$mockExists = -not [string]::IsNullOrEmpty($mockPath)
$integrationExists = -not [string]::IsNullOrEmpty($integrationPath)
$editableSpecs = @(@($mockPath, $integrationPath) | Where-Object { $_ } |
    ForEach-Object { [System.IO.Path]::GetRelativePath($repoRoot, $_).Replace('\', '/') })
$editableSpecList = if ($editableSpecs.Count) { ($editableSpecs | ForEach-Object { "- $_" }) -join "`n" } else { '(none)' }
$missingSpecList = @(
    if (-not $mockExists) { 'Mock spec is missing.' }
    if (-not $integrationExists) { 'Integration spec is missing.' }
) -join "`n"
if ($missingSpecList) { Write-Warning $missingSpecList }
if (-not $ResultPath -and -not (Get-Command jq -ErrorAction SilentlyContinue)) {
    throw 'jq is required to save PTR findings in the review manifest.'
}
if (-not $ResultPath -and -not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw "Review manifest not found at '$manifestPath'."
}
$reviewedFiles = @(@($componentPath, $mockPath, $integrationPath) | Where-Object { $_ })
$reviewedHashes = @{}
foreach ($path in $reviewedFiles) { $reviewedHashes[$path] = Get-BlobHash $path }

# --------------------------- PTR WORKFLOW ------------------------------------------

# PTR workflow: request a read-only review, validate its structured findings,
# and save them only if the reviewed files have not changed.
$reviewPrompt = @"
Read agents/PTR.md and use its Playwright review criteria for this task.

Review the card "$cardRelativePath" and its existing specs:
$editableSpecList
Missing specs:
$missingSpecList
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
or claim that a missing spec was reviewed. When a suite is missing, leave its
findings array empty; the script will record the missing-spec finding itself.
"@

function ConvertFrom-PTRReview([string]$Content) {
    $findings = ConvertFrom-PTRJson $Content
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
    if ($PSCmdlet.ParameterSetName -eq 'SingleCard') {
        $currentInputs = Get-CardReviewInputs $CardDirectory
        foreach ($key in @('ComponentPath', 'MockPath', 'IntegrationPath')) {
            if ($currentInputs[$key] -cne $inputs[$key]) {
                throw "Card review inputs changed during PTR review; the manifest was not updated."
            }
        }
    }
    elseif ((Test-Path -LiteralPath $counterpartPath -PathType Leaf) -ne $counterpartExists) {
        throw "'$counterpartPath' changed during PTR review; the manifest was not updated."
    }
    foreach ($path in $reviewedFiles) {
        if ((Get-BlobHash $path) -ne $reviewedHashes[$path]) {
            throw "'$path' changed during PTR review; the manifest was not updated."
        }
    }
    if (-not $mockExists) {
        $findings.mockFindings = @("Missing mock Playwright spec for $cardRelativePath; no mock spec was reviewed.")
    }
    if (-not $integrationExists) {
        $findings.integrationFindings = @("Missing integration Playwright spec for $cardRelativePath; no integration spec was reviewed.")
    }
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
    if ($ResultPath) {
        $stream = [System.IO.File]::Open($ResultPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
        try {
            $bytes = $utf8.GetBytes("$record`n")
            $stream.Write($bytes, 0, $bytes.Length)
        }
        finally { $stream.Dispose() }
        Write-Host "Prepared PTR findings for $componentRelativePath."
    }
    else {
        Save-Reviews @($record)
        Write-Host "Saved PTR findings for $componentRelativePath."
    }
}

exit 0
