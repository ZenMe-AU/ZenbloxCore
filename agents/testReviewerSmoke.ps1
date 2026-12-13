$ErrorActionPreference = 'Stop'

$response = 'Review this test: expect(1 + 1).toBe(2). Reply briefly.' |
    & copilot --no-ask-user --silent '--available-tools='
if ($LASTEXITCODE -ne 0) {
    throw "Copilot smoke test failed with exit code $LASTEXITCODE."
}
if ([string]::IsNullOrWhiteSpace(($response | Out-String))) {
    throw 'Copilot smoke test returned no response.'
}

$response | ForEach-Object { Write-Host $_ }
Write-Host 'Copilot smoke test passed.'
