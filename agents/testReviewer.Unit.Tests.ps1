$ErrorActionPreference = 'Stop'
$script = Join-Path $PSScriptRoot 'testReviewer.ps1'
$source = Get-Content -LiteralPath $script -Raw
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($script, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw ($parseErrors | Out-String) }
$activePtd = $ast.Find({
    param($node)
    ($node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Invoke-TestDeveloper') -or
    ($node -is [System.Management.Automation.Language.CommandAst] -and $node.GetCommandName() -eq 'Invoke-TestDeveloper') -or
    ($node -is [System.Management.Automation.Language.VariableExpressionAst] -and
        $node.VariablePath.UserPath -match '^(ptdGuide|developerResult|writePermissions|repairTask|attempt)$')
}, $true)
if ($activePtd) { throw 'PTD setup, calls, and repair retries must remain commented out.' }
$workflowStart = $source.IndexOf('# Verification workflow: run the selected spec once, without PTD repairs.')
if ($workflowStart -lt 0) { throw 'Could not locate the reviewer verification workflow.' }

$stub = @'
param([int]$TestExitCode, [string]$LogPath)
$ErrorActionPreference = 'Stop'
$repoRoot = $PSScriptRoot
$uiRoot = $PSScriptRoot
$utf8 = [System.Text.UTF8Encoding]::new($false)
$playwrightFilter = 'mock.spec.mts'
function copilot {
    throw 'Verification must not invoke PTD.'
}
function pnpm {
    Add-Content -LiteralPath $LogPath 'playwright'
    $global:LASTEXITCODE = $TestExitCode
    'Stub Playwright output'
}
'@

$tempDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "reviewer-tests-$([guid]::NewGuid().ToString('N'))"
$null = New-Item -ItemType Directory -Path $tempDirectory
$runnerPath = Join-Path $tempDirectory 'runner.ps1'
$logPath = Join-Path $tempDirectory 'calls.log'
try {
    [System.IO.File]::WriteAllText($runnerPath, "$stub`n$($source.Substring($workflowStart))")
    foreach ($expectedExitCode in @(0, 7)) {
        [System.IO.File]::WriteAllText($logPath, '')
        $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath -TestExitCode $expectedExitCode -LogPath $logPath 2>&1
        $exitCode = $LASTEXITCODE
        $calls = @(Get-Content -LiteralPath $logPath)
        if ($exitCode -ne $expectedExitCode -or $calls.Count -ne 1 -or $calls[0] -ne 'playwright') {
            throw "Expected one verification run and exit $expectedExitCode; got exit $exitCode and calls $($calls -join ', ').`n$($output | Out-String)"
        }
    }
    Write-Host '2 reviewer verification tests passed; PTD is disabled (no Copilot requests or Playwright runs).'
}
finally {
    foreach ($path in @($runnerPath, $logPath)) {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
    Remove-Item -LiteralPath $tempDirectory -Force
}
