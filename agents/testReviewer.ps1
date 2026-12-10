<#
.SYNOPSIS
Reviews Playwright specs for changed installer cards or for one explicitly selected spec.

.PARAMETER TestFile
Selects one Playwright spec. Accepts an absolute path or a path relative to
the repository root.

.PARAMETER AllowIntegration
Allows a spec from the integration-tests directory to run. Use this
switch only after checking the spec and confirming that its configured
test environment can safely handle any external changes it makes.

.PARAMETER BaseRef
Compares the working tree against this Git revision in changed-card mode.
Defaults to HEAD. Non-ignored untracked files are also considered.

.EXAMPLE
.\agents\testReviewer.ps1

.EXAMPLE
.\agents\testReviewer.ps1 -BaseRef HEAD~1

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
    $cardDirectories = @(
        ($trackedChanges + $untrackedFiles) |
            ForEach-Object {
                if ($_ -match '^(zeninstallerPvt/ui/corp-src/cards/[^/]+)/.+\.(tsx?|mts)$') {
                    $Matches[1]
                }
            } |
            Sort-Object -Unique
    )

    if ($cardDirectories.Count -eq 0) {
        Write-Host 'No changed installer card files found.'
        exit 0
    }

    $mockSpecs = Get-ChildItem -LiteralPath $mockTestDir -File |
        Where-Object { $_.Name -match '\.spec\.(ts|mts)$' }

    $matchedCards = @{}
    $itemsNeedingAttention = [System.Collections.Generic.List[string]]::new()

    foreach ($spec in $mockSpecs) {
        # The header path is relative to the spec's own directory.
        $header = Select-String -LiteralPath $spec.FullName `
            -Pattern '^\s*//\s*UI component:\s*(.+?)\s*$' |
            Select-Object -First 1

        if (-not $header) {
            continue
        }

        $componentReference = $header.Matches[0].Groups[1].Value
        $componentPath = [System.IO.Path]::GetFullPath(
            (Join-Path $spec.DirectoryName $componentReference)
        )
        $componentRelativePath = [System.IO.Path]::GetRelativePath(
            $repoRoot, $componentPath
        ).Replace('\', '/')

        $cardDirectory = $cardDirectories |
            Where-Object {
                $componentRelativePath.StartsWith("$_/", [StringComparison]::Ordinal)
            } |
            Select-Object -First 1

        if (-not $cardDirectory) {
            continue
        }

        $matchedCards[$cardDirectory] = $true

        if (-not (Test-Path -LiteralPath $componentPath -PathType Leaf)) {
            Write-Warning "$($spec.Name) points to a component that was removed or moved."
            $itemsNeedingAttention.Add($spec.Name)
            continue
        }

        # Use a separate PowerShell process so one failed spec cannot exit the batch.
        Write-Host "Reviewing $($spec.Name) for $cardDirectory"
        & (Join-Path $PSHOME 'pwsh') -NoProfile -File $PSCommandPath -TestFile $spec.FullName

        if ($LASTEXITCODE -ne 0) {
            $itemsNeedingAttention.Add($spec.Name)
        }
    }

    foreach ($cardDirectory in $cardDirectories) {
        if (-not $matchedCards.ContainsKey($cardDirectory)) {
            Write-Warning "No mock spec has a matching UI component header for $cardDirectory."
            $itemsNeedingAttention.Add($cardDirectory)
        }
    }

    if ($itemsNeedingAttention.Count -gt 0) {
        Write-Warning "Review or verification needed for $($itemsNeedingAttention -join ', ')."
        exit 1
    }

    exit 0
}

# Resolve the explicit spec relative to the repo, even when invoked elsewhere.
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

# Playwright matches positional filters as regexes against full test paths.
$escapedPathParts = $specRelativePath.Split('/') |
    ForEach-Object { [regex]::Escape($_) }
$playwrightFilter = '[\\/]' + ($escapedPathParts -join '[\\/]') + '$'

$reviewPrompt = @"
Read agents/PTR.md and use its Playwright review criteria for this task.

Review "$specRelativePath" and its associated card. Use the UI component
header to find the card when available. Inspect the card's implementation
and determine whether the selected spec still tests its intended behavior.

For this scripted run, skip PTR's manifest access, hash and staleness
checks, and shell-based diagnostics. Do not run jq, git, or Playwright.
PowerShell will run the selected spec after you finish.

If the card's intended behavior changed, edit only "$specRelativePath" when a test change is justified. Preserve
meaningful assertions and mock prerequisite setup. Report apparent application
regressions, missing evidence, and snapshot mismatches for manual review.
Do not skip tests, weaken assertions, or claim coverage that you cannot verify.

This is a single-spec review. Use the PTR checks that can be performed by
reading the source and available reports. Print your findings and edits to
the terminal. Leave the paired spec and PTR manifest untouched.
The calling script will run Playwright after the review.

"@

Push-Location -LiteralPath $repoRoot
try {
    & copilot -p $reviewPrompt --no-ask-user `
        '--available-tools=view,grep,glob,edit' `
        "--allow-tool=read,write($specRelativePath)"
    $reviewExitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}

if ($reviewExitCode -ne 0) {
    exit $reviewExitCode
}

Push-Location -LiteralPath $uiRoot
try {
    & pnpm run test:pw $playwrightFilter
    $playwrightExitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}
if ($playwrightExitCode -ne 0) {
    exit $playwrightExitCode
}
