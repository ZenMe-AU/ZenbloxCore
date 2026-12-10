<#
.SYNOPSIS
Runs one installer Playwright spec before requesting a PTR review.

.PARAMETER TestFile
Path to the Playwright spec to run and review. You can specify the path
as the first argument or pass it by name with -TestFile.

.PARAMETER AllowIntegration
Allows a spec from the integration-tests directory to run. Use this
switch only after checking the spec and confirming that its configured
test environment can safely handle any external changes it makes.

.EXAMPLE
.\agents\testReviewer.ps1 -TestFile 'zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts'

.EXAMPLE
.\agents\testReviewer.ps1 -AllowIntegration 'zeninstallerPvt\ui\pwtests\corp-src\integration-tests\GithubLoginV2.spec.mts'
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)]
    [string]$TestFile,

    [switch]$AllowIntegration
)

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$uiRoot = Join-Path $repoRoot 'zeninstallerPvt\ui'
$integrationTestDir = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
$mockTestDir = Join-Path $uiRoot 'pwtests\corp-src\mock-tests'
$ptrGuide = Join-Path $PSScriptRoot 'PTR.md'

if ([System.IO.Path]::IsPathRooted($TestFile)) {
    $specPath = [System.IO.Path]::GetFullPath($TestFile)
}
else {
    $specPath = [System.IO.Path]::GetFullPath((Join-Path $repoRoot $TestFile))
}

$specDirectory = Split-Path -Parent $specPath
if ($specDirectory -notin @($integrationTestDir, $mockTestDir) -or $specPath -notmatch '\.spec\.(ts|mts)$') {
    throw "Provide one .spec.ts or .spec.mts file from the corp-src integration-tests or mock-tests folder."
}

if (-not (Test-Path -LiteralPath $specPath -PathType Leaf)) {
    throw "Playwright spec not found: $specPath"
}

if ($specDirectory -eq $integrationTestDir -and -not $AllowIntegration) {
    throw "Integration tests may cause external side effects. Rerun with -AllowIntegration only when safe."
}

$specRelativePath = [System.IO.Path]::GetRelativePath($uiRoot, $specPath)
Push-Location $uiRoot
try {
    & pnpm run test:pw -- $specRelativePath --reporter=line
    $playwrightExitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}

if ($playwrightExitCode -ne 0) {
    exit $playwrightExitCode
}

$reviewPrompt = @"
Run the "$ptrGuide" against the "$specPath".
Do not review the paired integration or mock spec in this run.
Keep this review local: do not push, create or update pull requests or issues, post comments or make any remote repository changes.
Save the review findings locally according to PTR manifest instructions.
"@

& copilot -C $repoRoot -p $reviewPrompt
exit $LASTEXITCODE
