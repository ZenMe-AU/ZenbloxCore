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
foreach ($name in @('Get-BlobHash', 'Get-HeaderComponentPath', 'Get-CardMockSpec', 'Save-Review', 'Update-ReviewManifest')) {
    $definition = $ast.Find({
        param($node)
        $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name
    }, $true)
    if (-not $definition) { throw "Missing mapping function '$name'." }
    . ([scriptblock]::Create($definition.Extent.Text))
}
$resolverStart = $source.IndexOf('$specName = ')
$resolverEnd = $source.IndexOf('if (-not $componentRelativePath)', $resolverStart)
if ($resolverStart -lt 0 -or $resolverEnd -lt 0) { throw 'Could not locate component discovery.' }
$resolveComponent = [scriptblock]::Create($source.Substring($resolverStart, $resolverEnd - $resolverStart))

$parserStart = $source.IndexOf('$reviewText = ($reviewOutput | Out-String).Trim()')
$parserEnd = $source.IndexOf('if ($componentRelativePath) {', $parserStart)
if ($parserStart -lt 0 -or $parserEnd -lt 0) { throw 'Could not locate review output parsing.' }
$parseReview = [scriptblock]::Create($source.Substring($parserStart, $parserEnd - $parserStart) + "`n" + '$findings')
$json = '{"mockFindings":["Example finding"],"integrationFindings":[],"generalFindings":[]}'
$fence = [string]::new([char]96, 3)
foreach ($reviewOutput in @(
    $json
    "Review commentary`n${fence}json`n$json`n${fence}"
)) {
    $findings = & $parseReview
    if ($findings.mockFindings.Count -ne 1 -or $findings.mockFindings[0] -ne 'Example finding') {
        throw 'Review parsing must preserve findings.'
    }
}
foreach ($reviewOutput in @(
    ''
    "Review commentary`n$json"
    "${fence}json`n{invalid}`n${fence}"
    "${fence}json`n$json`n${fence}`n${fence}json`n$json`n${fence}"
    '{"mockFindings":"bad","integrationFindings":[],"generalFindings":[]}'
)) {
    $rejected = $false
    try { $null = & $parseReview } catch { $rejected = $true }
    if (-not $rejected) { throw 'Invalid or ambiguous review output must be rejected.' }
}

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
$mappingRoot = Join-Path $tempDirectory 'mapping'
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
    $repoRoot = $mappingRoot
    $uiRoot = Join-Path $repoRoot 'zeninstallerPvt\ui'
    $mockDirectory = Join-Path $uiRoot 'pwtests\corp-src\mock-tests'
    $accessDirectory = Join-Path $uiRoot 'corp-src\cards\AccessPassV2'
    $galleryDirectory = Join-Path $uiRoot 'corp-src\cards\AvdGalleryV2'
    foreach ($directory in @($mockDirectory, $accessDirectory, $galleryDirectory)) {
        $null = New-Item -ItemType Directory -Path $directory -Force
    }
    $accessCard = 'zeninstallerPvt/ui/corp-src/cards/AccessPassV2'
    $galleryCard = 'zeninstallerPvt/ui/corp-src/cards/AvdGalleryV2'
    $accessSpec = Join-Path $mockDirectory 'AccessPassV2.spec.mts'
    $legacySpec = Join-Path $mockDirectory 'LegacyAccess.spec.mts'
    $gallerySpec = Join-Path $mockDirectory 'Gallery.spec.mts'
    $accessHeader = '// UI component: ../../../corp-src/cards/AccessPassV2/AccessPassV2.tsx'
    $galleryHeader = '// UI component: ../../../corp-src/cards/AvdGalleryV2/AvdGalleryV2.tsx'
    [System.IO.File]::WriteAllText((Join-Path $accessDirectory 'AccessPassV2.tsx'), '')
    [System.IO.File]::WriteAllText((Join-Path $galleryDirectory 'AvdGalleryV2.tsx'), '')
    [System.IO.File]::WriteAllText($accessSpec, '// No header required')
    [System.IO.File]::WriteAllText($legacySpec, $accessHeader)
    [System.IO.File]::WriteAllText($gallerySpec, $galleryHeader)
    $mockSpecs = @(Get-ChildItem -LiteralPath $mockDirectory -File)
    if ((Get-CardMockSpec $accessCard $mockSpecs).FullName -ne $accessSpec) {
        throw 'Filename matching must take precedence over header aliases.'
    }
    $specPath = $accessSpec
    . $resolveComponent
    if ($componentRelativePath -ne "$accessCard/AccessPassV2.tsx") {
        throw 'Headerless filename matching must resolve the component for the manifest.'
    }
    if ((Get-CardMockSpec $galleryCard $mockSpecs).FullName -ne $gallerySpec) {
        throw 'Header matching must support naming exceptions.'
    }
    $specPath = $gallerySpec
    . $resolveComponent
    if ($componentRelativePath -ne "$galleryCard/AvdGalleryV2.tsx") {
        throw 'Header aliases must resolve the component for the manifest.'
    }
    foreach ($case in @(
        @{ Card = $accessCard; Extra = 'AccessPassV2.spec.ts'; Content = '' }
        @{ Card = $galleryCard; Extra = 'AnotherGallery.spec.mts'; Content = $galleryHeader }
        @{ Card = 'zeninstallerPvt/ui/corp-src/cards/Missing'; Extra = ''; Content = '' }
    )) {
        if ($case.Extra) {
            [System.IO.File]::WriteAllText((Join-Path $mockDirectory $case.Extra), $case.Content)
        }
        $rejected = $false
        try {
            $null = Get-CardMockSpec $case.Card @(Get-ChildItem -LiteralPath $mockDirectory -File)
        }
        catch [System.InvalidOperationException] { $rejected = $true }
        if (-not $rejected) { throw "Missing or ambiguous mapping must fail for $($case.Card)." }
        if ($case.Extra) { Remove-Item -LiteralPath (Join-Path $mockDirectory $case.Extra) }
    }
    git init -q $mappingRoot
    if ($LASTEXITCODE -ne 0) { throw 'Could not create fixture Git repository.' }
    $utf8 = [System.Text.UTF8Encoding]::new($false)
    $mockTestDir = $mockDirectory
    $integrationTestDir = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
    $null = New-Item -ItemType Directory -Path $integrationTestDir -Force
    $manifestPath = Join-Path $mappingRoot 'manifest.jsonl'
    $component = Join-Path $accessDirectory 'AccessPassV2.tsx'
    $record = @{
        component = @{ path = "$accessCard/AccessPassV2.tsx"; gitHash = (Get-BlobHash $component) }
        mockTest = @{ path = 'zeninstallerPvt/ui/pwtests/corp-src/mock-tests/AccessPassV2.spec.mts'; gitHash = (Get-BlobHash $accessSpec); findings = @('Keep until reviewed') }
        integrationTest = @{ path = ''; gitHash = ''; findings = @() }
    }
    $deleted = @{ component = @{ path = "$accessCard/Deleted.tsx"; gitHash = 'old' } }
    $general = @{ component = @{ path = 'General'; gitHash = '' } }
    $lines = @($record, $deleted, $general) | ForEach-Object { ConvertTo-Json -InputObject $_ -Depth 20 -Compress }
    [System.IO.File]::WriteAllLines($manifestPath, [string[]]$lines, $utf8)
    $null = Update-ReviewManifest
    $saved = @(Get-Content -LiteralPath $manifestPath | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
    if ($saved.Count -ne 2 -or $saved[1].component.path -ne 'General' -or $saved[0].stale) {
        throw 'Missing component cleanup must preserve current and General records.'
    }
    [System.IO.File]::WriteAllText($accessSpec, 'changed test')
    $stale = @(Update-ReviewManifest)
    $saved = Get-Content -LiteralPath $manifestPath | Select-Object -First 1 | ConvertFrom-Json -AsHashtable
    if ($stale.Count -ne 1 -or $stale[0] -ne $accessCard -or -not $saved.stale -or $saved.mockTest.findings[0] -ne 'Keep until reviewed') {
        throw 'A changed test must queue a stale review without losing findings.'
    }
    [System.IO.File]::WriteAllText($accessSpec, '// No header required')
    $null = Update-ReviewManifest
    $saved = Get-Content -LiteralPath $manifestPath | Select-Object -First 1 | ConvertFrom-Json -AsHashtable
    if ($saved.Contains('stale')) { throw 'Restoring the reviewed files must clear staleness.' }
    [System.IO.File]::WriteAllText((Join-Path $integrationTestDir 'AccessPassV2.spec.mts'), 'new counterpart')
    $stale = @(Update-ReviewManifest)
    if ($stale.Count -ne 1) { throw 'A new counterpart must make the review stale.' }
    $record.integrationTest.path = 'zeninstallerPvt/ui/pwtests/corp-src/integration-tests/AccessPassV2.spec.mts'
    $record.integrationTest.gitHash = Get-BlobHash (Join-Path $integrationTestDir 'AccessPassV2.spec.mts')
    $record.mockTest.findings = @('New finding')
    Save-Review $record.component.path (ConvertTo-Json -InputObject $record -Depth 20 -Compress)
    $stale = @(Update-ReviewManifest)
    $saved = @(Get-Content -LiteralPath $manifestPath | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
    $updated = $saved | Where-Object { $_.component.path -eq $record.component.path }
    if ($stale.Count -ne 0 -or $updated.Contains('stale') -or $updated.mockTest.findings[0] -ne 'New finding') {
        throw 'A successful review must replace stale findings and clear staleness.'
    }
    $invalid = "{invalid}`n"
    [System.IO.File]::WriteAllText($manifestPath, $invalid, $utf8)
    $rejected = $false
    try { $null = Update-ReviewManifest } catch { $rejected = $true }
    if (-not $rejected -or [System.IO.File]::ReadAllText($manifestPath) -ne $invalid) {
        throw 'Invalid manifest must fail without modifying it.'
    }
    Write-Host 'Reviewer parser, verification, mapping, and manifest maintenance tests passed (no Copilot requests or Playwright runs).'
}
finally {
    if (Test-Path -LiteralPath $mappingRoot) {
        Remove-Item -LiteralPath $mappingRoot -Recurse -Force
    }
    foreach ($path in @($runnerPath, $logPath)) {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
    Remove-Item -LiteralPath $tempDirectory -Force
}
