$ErrorActionPreference = 'Stop'
$script = Join-Path $PSScriptRoot 'testReviewer.Copilot.Smoke.ps1'

function global:Get-Command {
    param($Name, $CommandType)
    [pscustomobject]@{ Source = 'mockCopilot' }
    [pscustomobject]@{ Source = 'unexpectedCopilot' }
}

function global:mockCopilot {
    $global:prompt = $input | Out-String
    $global:arguments = $args
    $global:LASTEXITCODE = $global:copilotExitCode
    $marker = [regex]::Match($global:prompt, 'COPILOT_SMOKE_[a-f0-9]+').Value
    switch ($global:responseCase) {
        'valid' { $marker; 'The assertion is correct.' }
        'wrong-marker' { 'wrong'; 'The assertion is correct.' }
        'missing-review' { $marker }
    }
}

try {
    $global:copilotExitCode = 0
    $global:responseCase = 'valid'
    & $script
    if (-not $global:prompt.Contains('expect(1 + 2).toBe(3)') -or
        '--available-tools=' -notin $global:arguments) {
        throw 'Expected an arithmetic review prompt with tools disabled.'
    }

    foreach ($case in @('failed', 'empty', 'wrong-marker', 'missing-review')) {
        $global:copilotExitCode = if ($case -eq 'failed') { 1 } else { 0 }
        $global:responseCase = $case
        $threw = $false
        try { & $script } catch { $threw = $true }
        if (-not $threw) { throw "Expected the $case Copilot response to fail." }
    }
    Write-Host 'Reviewer smoke script tests passed.'
}
finally {
    Remove-Item Function:\global:Get-Command
    Remove-Item Function:\global:mockCopilot
}
