<#
.SYNOPSIS
Runs Playwright mock specs for changed installer cards or one selected spec.

.PARAMETER TestFile
Selects one spec by absolute path or repository-relative path.

.PARAMETER AllowIntegration
Allows a selected integration spec to run. Check its environment and external
effects before passing this switch.

.PARAMETER BaseRef
Compares the working tree against this revision in changed-card mode.
Defaults to HEAD; non-ignored untracked card files are also considered.
Changed-card mode runs mock specs only, using Playwright's configured retries.

.EXAMPLE
.\agents\PTR\runPlaywright.ps1 -BaseRef HEAD~1

.EXAMPLE
.\agents\PTR\runPlaywright.ps1 -TestFile 'zeninstallerPvt/ui/pwtests/corp-src/integration-tests/GithubLoginV2.spec.mts' -AllowIntegration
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
Import-Module (Join-Path $PSScriptRoot 'cardSpecSelection.psm1')
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$uiRoot = Join-Path $repoRoot 'zeninstallerPvt\ui'
$mockTestDir = Join-Path $uiRoot 'pwtests\corp-src\mock-tests'
$integrationTestDir = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
$utf8 = [System.Text.UTF8Encoding]::new($false)

function Invoke-PlaywrightSpec([string]$SpecPath) {
    $relativePath = [System.IO.Path]::GetRelativePath($repoRoot, $SpecPath).Replace('\', '/')
    $escapedPathParts = $relativePath.Split('/') | ForEach-Object { [regex]::Escape($_) }
    $playwrightFilter = '[\\/]' + ($escapedPathParts -join '[\\/]') + '$'
    $previousDebug = $env:DEBUG
    $previousOutputEncoding = [Console]::OutputEncoding
    Push-Location -LiteralPath $uiRoot
    try {
        [Console]::OutputEncoding = $utf8
        $env:DEBUG = (@($previousDebug, '-pw:api') | Where-Object { $_ }) -join ','
        & pnpm exec playwright test --config (Join-Path $repoRoot 'playwright.config.ts') $playwrightFilter 2>&1 | Out-Host
        $playwrightExitCode = $LASTEXITCODE
    }
    finally {
        $env:DEBUG = $previousDebug
        try { [Console]::OutputEncoding = $previousOutputEncoding }
        finally { Pop-Location }
    }
    return $playwrightExitCode
}

if ($PSCmdlet.ParameterSetName -eq 'SingleSpec') {
    $specPath = [System.IO.Path]::GetFullPath($TestFile, $repoRoot)
    $specDirectory = Split-Path -Parent $specPath
    if ($specDirectory -notin @($mockTestDir, $integrationTestDir) -or $specPath -notmatch '\.spec\.(ts|mts)$') {
        throw 'Provide one .spec.ts or .spec.mts file directly inside the corp-src mock-tests or integration-tests folder.'
    }
    if (-not (Test-Path -LiteralPath $specPath -PathType Leaf)) {
        throw "Playwright spec not found at '$specPath'."
    }
    if ($specDirectory -eq $integrationTestDir -and -not $AllowIntegration) {
        throw 'Pass -AllowIntegration to run the selected integration spec.'
    }
    exit (Invoke-PlaywrightSpec $specPath)
}

$cardDirectories = @(Get-ChangedCardDirectories $repoRoot $BaseRef)
if ($cardDirectories.Count -eq 0) {
    Write-Host 'No changed installer card files found.'
    exit 0
}
$mockSpecs = @(Get-ChildItem -LiteralPath $mockTestDir -File | Where-Object { $_.Name -match '\.spec\.(ts|mts)$' })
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
    Write-Host "Running $($spec.Name) for $cardDirectory"
    if ((Invoke-PlaywrightSpec $spec.FullName) -ne 0) {
        $itemsNeedingAttention.Add($spec.Name)
    }
}
if ($itemsNeedingAttention.Count -gt 0) {
    Write-Warning "Playwright verification needed for $($itemsNeedingAttention -join ', ')."
    exit 1
}
exit 0
