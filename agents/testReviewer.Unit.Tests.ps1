$ErrorActionPreference = 'Stop'
$script = Join-Path $PSScriptRoot 'testReviewer.ps1'
$source = Get-Content -LiteralPath $script -Raw
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($script, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw ($parseErrors | Out-String) }
$developerFunction = $ast.Find({
    param($node)
    $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Invoke-TestDeveloper'
}, $true).Extent.Text
$workflowStart = $source.IndexOf('$developerResult = Invoke-TestDeveloper ''Apply justified test changes from the review.''')
if ($workflowStart -lt 0) { throw 'Could not locate the reviewer verification workflow.' }

$stub = @'
param([string]$Case, [string]$LogPath)
$ErrorActionPreference = 'Stop'
$repoRoot = $PSScriptRoot
$uiRoot = $PSScriptRoot
$utf8 = [System.Text.UTF8Encoding]::new($false)
$editableSpecList = '- mock.spec.mts'
$writePermissions = 'write(mock.spec.mts)'
$reviewOutput = '{}'
$specRelativePath = 'mock.spec.mts'
$playwrightFilter = 'mock.spec.mts'
$global:developerCalls = 0
$global:testCalls = 0
function copilot {
    $null = $input | Out-String
    $global:developerCalls++
    Add-Content -LiteralPath $LogPath 'copilot'
    $global:LASTEXITCODE = 0
    if ($Case -eq 'cli-failure' -and $global:developerCalls -eq 2) {
        $global:LASTEXITCODE = 9
        return
    }
    if ($Case -eq 'invalid-json' -and $global:developerCalls -eq 2) {
        return 'Not JSON'
    }
    if ($Case -eq 'invalid-status' -and $global:developerCalls -eq 2) {
        return '{"status":"unknown","summary":"Invalid result"}'
    }
    if ($Case -eq 'empty-summary' -and $global:developerCalls -eq 2) {
        return '{"status":"blocked","summary":""}'
    }
    $status = if ($Case -like 'initial-blocked*' -or
        ($Case -eq 'repair-blocked' -and $global:developerCalls -eq 2)) { 'blocked' } else { 'updated' }
    @{ status = $status; summary = 'Stub developer result' } | ConvertTo-Json -Compress
}
function pnpm {
    $global:testCalls++
    Add-Content -LiteralPath $LogPath 'playwright'
    $global:LASTEXITCODE = if ($Case -eq 'initial-blocked-pass' -or
        ($Case -eq 'repaired' -and $global:testCalls -eq 2)) { 0 } else { 7 }
    'Stub Playwright output'
}
'@

$tempDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "reviewer-tests-$([guid]::NewGuid().ToString('N'))"
$null = New-Item -ItemType Directory -Path $tempDirectory
$runnerPath = Join-Path $tempDirectory 'runner.ps1'
$logPath = Join-Path $tempDirectory 'calls.log'
try {
    [System.IO.File]::WriteAllText($runnerPath, "$stub`n$developerFunction`n$($source.Substring($workflowStart))")
    $cases = @(
        @{ Name = 'initial-blocked'; Exit = 7; Developers = 1; Tests = 1 }
        @{ Name = 'initial-blocked-pass'; Exit = 0; Developers = 1; Tests = 1 }
        @{ Name = 'repair-blocked'; Exit = 7; Developers = 2; Tests = 1 }
        @{ Name = 'repaired'; Exit = 0; Developers = 2; Tests = 2 }
        @{ Name = 'exhausted'; Exit = 7; Developers = 3; Tests = 3 }
        @{ Name = 'cli-failure'; Exit = 9; Developers = 2; Tests = 1 }
        @{ Name = 'invalid-json'; Exit = 1; Developers = 2; Tests = 1 }
        @{ Name = 'invalid-status'; Exit = 1; Developers = 2; Tests = 1 }
        @{ Name = 'empty-summary'; Exit = 1; Developers = 2; Tests = 1 }
    )
    foreach ($case in $cases) {
        [System.IO.File]::WriteAllText($logPath, '')
        $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath -Case $case.Name -LogPath $logPath 2>&1
        $exitCode = $LASTEXITCODE
        $calls = @(Get-Content -LiteralPath $logPath)
        if ($exitCode -ne $case.Exit -or
            @($calls | Where-Object { $_ -eq 'copilot' }).Count -ne $case.Developers -or
            @($calls | Where-Object { $_ -eq 'playwright' }).Count -ne $case.Tests) {
            throw "Failed $($case.Name): exit $exitCode; calls $($calls -join ', ').`n$($output | Out-String)"
        }
    }
    Write-Host "$($cases.Count) reviewer workflow tests passed (no Copilot requests or Playwright runs)."
}
finally {
    foreach ($path in @($runnerPath, $logPath)) {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
    Remove-Item -LiteralPath $tempDirectory -Force
}
