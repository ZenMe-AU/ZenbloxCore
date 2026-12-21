$ErrorActionPreference = 'Stop'
$ptrRoot = Split-Path -Parent $PSScriptRoot
$script = Join-Path $ptrRoot 'testReviewer.ps1'
$playwrightScript = Join-Path $ptrRoot 'runPlaywright.ps1'
Import-Module (Join-Path $ptrRoot 'cardSpecSelection.psm1')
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
foreach ($name in @('Update-ReviewManifest', 'Get-PTRFinalMessage', 'ConvertFrom-PTRJson', 'Get-AffectedCards', 'ConvertFrom-PTRReview', 'Get-CardReviewInputs', 'Read-WorkerReview', 'Get-BlobHash')) {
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

$parseReview = {
    $response = Get-PTRFinalMessage $reviewOutput
    ConvertFrom-PTRReview $response.content
}
function New-Event($type, $data) {
    ConvertTo-Json -InputObject @{ type = $type; data = $data } -Depth 20 -Compress
}
$start0 = New-Event 'assistant.turn_start' @{ turnId = '0' }
$end0 = New-Event 'assistant.turn_end' @{ turnId = '0' }
$start1 = New-Event 'assistant.turn_start' @{ turnId = '1' }
$end1 = New-Event 'assistant.turn_end' @{ turnId = '1' }
$result = '{"type":"result","exitCode":0,"sessionId":"11111111-1111-4111-8111-111111111111"}'
$draft = New-Event 'assistant.message' @{
    turnId = '0'; content = '{"mockFindings":["Draft"],"integrationFindings":[],"generalFindings":[]}'; toolRequests = @()
}
$toolRequest = New-Event 'assistant.message' @{
    turnId = '0'; content = 'Reading files'; toolRequests = @(@{ name = 'view' })
}
$toolStart = New-Event 'tool.execution_start' @{ turnId = '0' }
$json = '{"mockFindings":["Final finding"],"integrationFindings":[],"generalFindings":[]}'
$fence = [string]::new([char]96, 3)
foreach ($content in @(
    $json,
    "${fence}json`n$json`n${fence}"
)) {
    $final = New-Event 'assistant.message' @{ turnId = '1'; content = $content; toolRequests = @() }
    $reviewOutput = @($start0, $draft, $toolRequest, $toolStart, $end0, $start1, $final, $end1, $result)
    $findings = & $parseReview
    if ($findings.mockFindings.Count -ne 1 -or $findings.mockFindings[0] -ne 'Final finding') {
        throw 'Review parsing must preserve the final message, not the draft.'
    }
}
$validFinal = New-Event 'assistant.message' @{ turnId = '1'; content = $json; toolRequests = @() }
foreach ($case in @(
    @{ name = 'missing final message'; events = @($start0, $draft, $end0, $start1, $end1, $result) }
    @{ name = 'unfinished final turn'; events = @($start0, $draft, $end0, $start1, $validFinal, $result) }
    @{ name = 'missing result'; events = @($start1, $validFinal, $end1) }
    @{ name = 'failed result'; events = @($start1, $validFinal, $end1, '{"type":"result","exitCode":1}') }
    @{ name = 'malformed event'; events = @($start1, '{invalid}', $validFinal, $end1, $result) }
    @{ name = 'tool after message'; events = @($start1, $validFinal, $toolStart, $end1, $result) }
    @{ name = 'tool request as final'; events = @($start0, $toolRequest, $end0, $result) }
    @{ name = 'empty final'; content = '' }
    @{ name = 'invalid final'; content = 'not JSON' }
    @{ name = 'invalid fenced final'; content = "${fence}json`n{invalid}`n${fence}" }
    @{ name = 'ambiguous final'; content = "${fence}json`n$json`n${fence}`n${fence}json`n$json`n${fence}" }
    @{ name = 'truncated second report'; content = "${fence}json`n$json`n${fence}`n${fence}json`n{`"mockFindings`":[`n${fence}" }
    @{ name = 'draft followed by truncated raw report'; content = "${fence}json`n$json`n${fence}`n{`"mockFindings`":[" }
    @{ name = 'invalid findings'; content = '{"mockFindings":"bad","integrationFindings":[],"generalFindings":[]}' }
    @{ name = 'array instead of object'; content = "[$json]" }
)) {
    $reviewOutput = if ($case.ContainsKey('events')) {
        $case.events
    } else {
        $final = New-Event 'assistant.message' @{ turnId = '1'; content = $case.content; toolRequests = @() }
        @($start0, $draft, $end0, $start1, $final, $end1, $result)
    }
    $rejected = $false
    try { $null = & $parseReview } catch { $rejected = $true }
    if (-not $rejected) { throw "The $($case.name) must be rejected instead of saving a draft." }
}

$tempDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "reviewer-tests-$([guid]::NewGuid().ToString('N'))"
$null = New-Item -ItemType Directory -Path $tempDirectory
$runnerPath = Join-Path $tempDirectory 'runner.ps1'
$logPath = Join-Path $tempDirectory 'calls.log'
$eventsPath = Join-Path $tempDirectory 'copilot-events.jsonl'
$correctionEventsPath = Join-Path $tempDirectory 'copilot-correction-events.jsonl'
$requestsPath = Join-Path $tempDirectory 'copilot-requests.log'
$mappingRoot = Join-Path $tempDirectory 'mapping'
try {
    $repoRoot = $mappingRoot
    $uiRoot = Join-Path $repoRoot 'zeninstallerPvt\ui'
    $mockDirectory = Join-Path $uiRoot 'pwtests\corp-src\mock-tests'
    $mockTestDir = $mockDirectory
    $integrationTestDir = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
    $accessDirectory = Join-Path $uiRoot 'corp-src\cards\AccessPassV2'
    $galleryDirectory = Join-Path $uiRoot 'corp-src\cards\AvdGalleryV2'
    $componentDirectory = Join-Path $uiRoot 'corp-src\components'
    foreach ($directory in @($mockDirectory, $accessDirectory, $galleryDirectory, $componentDirectory)) {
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
    [System.IO.File]::WriteAllText((Join-Path $componentDirectory 'BeforeRename.tsx'), 'shared component')
    [System.IO.File]::WriteAllText($accessSpec, '// No header required')
    [System.IO.File]::WriteAllText($legacySpec, $accessHeader)
    [System.IO.File]::WriteAllText($gallerySpec, $galleryHeader)
    $mockSpecs = @(Get-ChildItem -LiteralPath $mockDirectory -File)
    if ((Get-CardMockSpec $repoRoot $accessCard $mockSpecs).FullName -ne $accessSpec) {
        throw 'Filename matching must take precedence over header aliases.'
    }
    $specPath = $accessSpec
    . $resolveComponent
    if ($componentRelativePath -ne "$accessCard/AccessPassV2.tsx") {
        throw 'Headerless filename matching must resolve the component for the manifest.'
    }
    if ((Get-CardMockSpec $repoRoot $galleryCard $mockSpecs).FullName -ne $gallerySpec) {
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
            $null = Get-CardMockSpec $repoRoot $case.Card @(Get-ChildItem -LiteralPath $mockDirectory -File)
        }
        catch [System.InvalidOperationException] { $rejected = $true }
        if (-not $rejected) { throw "Missing or ambiguous mapping must fail for $($case.Card)." }
        if ($case.Extra) { Remove-Item -LiteralPath (Join-Path $mockDirectory $case.Extra) }
    }
    $utf8 = [System.Text.UTF8Encoding]::new($false)
    $fixtureAgents = Join-Path $mappingRoot 'agents'
    $fixturePtr = Join-Path $fixtureAgents 'PTR'
    $null = New-Item -ItemType Directory -Path $fixturePtr -Force
    [System.IO.File]::WriteAllText((Join-Path $fixtureAgents 'PTR.md'), 'Fixture guide')
    $fixtureScript = Join-Path $fixturePtr 'testReviewer.ps1'
    Copy-Item -LiteralPath $script -Destination $fixtureScript
    $fixturePlaywright = Join-Path $fixturePtr 'runPlaywright.ps1'
    Copy-Item -LiteralPath $playwrightScript -Destination $fixturePlaywright
    Copy-Item -LiteralPath (Join-Path $ptrRoot 'cardSpecSelection.psm1') -Destination $fixturePtr
    $manifestPath = Join-Path $fixturePtr 'reviewManifest.jsonl'
    $record = @{
        component = @{ path = "$accessCard/AccessPassV2.tsx"; gitHash = 'outdated' }
        mockTest = @{ path = 'zeninstallerPvt/ui/pwtests/corp-src/mock-tests/AccessPassV2.spec.mts'; gitHash = 'outdated'; findings = @('Keep until reviewed') }
        stale = $true
    }
    $deleted = @{ component = @{ path = "$accessCard/Deleted.tsx"; gitHash = 'old' } }
    $general = @{ component = @{ path = 'General'; gitHash = '' } }
    $lines = @($record, $deleted, $general) | ForEach-Object { ConvertTo-Json -InputObject $_ -Depth 20 -Compress }
    [System.IO.File]::WriteAllLines($manifestPath, [string[]]$lines, $utf8)
    [System.IO.File]::WriteAllText((Join-Path $mockDirectory 'AccessPassV2.spec.ts'), '')
    git init -q $mappingRoot
    if ($LASTEXITCODE -ne 0) { throw 'Could not create fixture Git repository.' }
    git -C $mappingRoot add .
    if ($LASTEXITCODE -ne 0) { throw 'Could not stage fixture files.' }
    git -C $mappingRoot -c user.name=ReviewerTest -c user.email=reviewer@example.invalid commit -q -m 'Create reviewer fixture' -m 'Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>'
    if ($LASTEXITCODE -ne 0) { throw 'Could not commit fixture files.' }

    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $fixtureScript -BaseRef HEAD 2>&1
    if ($LASTEXITCODE -ne 0 -or ($output | Out-String) -notmatch 'No changed installer card files found') {
        throw "Unchanged cards must not be reviewed, even if the manifest has stale hashes.`n$($output | Out-String)"
    }
    $saved = @(Get-Content -LiteralPath $manifestPath | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
    if ($saved.Count -ne 2 -or $saved[1].component.path -ne 'General' -or
        -not $saved[0].stale -or $saved[0].mockTest.findings[0] -ne 'Keep until reviewed') {
        throw 'Missing component cleanup must preserve stale and General records.'
    }

    $newCard = Join-Path $uiRoot 'corp-src\cards\NewCard'
    $null = New-Item -ItemType Directory -Path $newCard -Force
    [System.IO.File]::WriteAllText((Join-Path $newCard 'stateMachine.ts'), '')
    [System.IO.File]::WriteAllText((Join-Path $accessDirectory 'AccessPassV2.tsx'), 'changed')
    $changedFiles = @(Get-ChangedSourceFiles $mappingRoot 'HEAD' | Where-Object {
        $_ -cmatch '^zeninstallerPvt/ui/corp-src/.+\.(tsx?|mts)$'
    })
    $discovery = @{ examinedFiles = $changedFiles; sharedDirectories = @(); affectedCards = @(); uncertainties = @() } |
        ConvertTo-Json -Compress
    $discoveryFinal = New-Event 'assistant.message' @{ turnId = '1'; content = $discovery; toolRequests = @() }
    [System.IO.File]::WriteAllLines($eventsPath, [string[]]@($start1, $discoveryFinal, $end1, $result), $utf8)
    $batchRunner = @'
param($Reviewer, $Events)
function copilot {
    $null = @($input)
    Get-Content -LiteralPath $Events
    $global:LASTEXITCODE = 0
}
& $Reviewer -BaseRef HEAD
exit $LASTEXITCODE
'@
    [System.IO.File]::WriteAllText($runnerPath, $batchRunner, $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $eventsPath 2>&1
    if ($LASTEXITCODE -ne 1 -or ($output | Out-String) -notmatch 'No unique entry component identified for .*NewCard' -or
        ($output | Out-String) -notmatch 'Expected one mock spec for .*AccessPassV2') {
        throw "Ambiguous spec mappings and unidentified card sources must still fail.`n$($output | Out-String)"
    }
    [System.IO.File]::WriteAllText((Join-Path $newCard 'NewCard.tsx'), '')

    $sharedCard = 'zeninstallerPvt/ui/corp-src/cards/StepRow'
    $sharedFile = "$sharedCard/StepRow.tsx"
    $sharedComponent = 'zeninstallerPvt/ui/corp-src/components/Shared.tsx'
    $null = New-Item -ItemType Directory -Path (Join-Path $repoRoot $sharedCard) -Force
    $null = New-Item -ItemType Directory -Path (Join-Path $uiRoot 'corp-src\components') -Force
    [System.IO.File]::WriteAllText((Join-Path $repoRoot $sharedFile), '')
    [System.IO.File]::WriteAllText((Join-Path $repoRoot $sharedComponent), '')
    $changedFiles = @($sharedFile, $sharedComponent, "$accessCard/AccessPassV2.tsx")
    $changedCards = @($sharedCard, $accessCard)
    $mockSpecs = @(Get-ChildItem -LiteralPath $mockDirectory -File)
    $script:discoveryCalls = [System.Collections.Generic.List[string]]::new()
    function copilot {
        $promptText = @($input) -join "`n"
        if ('--resume' -in $args) {
            if ('11111111-1111-4111-8111-111111111111' -notin $args) {
                throw 'Discovery follow-ups must resume the original session.'
            }
            if ('--available-tools=' -in $args) {
                $script:discoveryCalls.Add('correction')
                if ($promptText -notmatch 'Preserve your discovered consumers and all uncertainty') {
                    throw 'Discovery correction must preserve uncertainty.'
                }
                $script:discoveryCorrectionEvents
            }
            else {
                $script:discoveryCalls.Add('investigation')
                if ('--available-tools=view,grep,glob' -notin $args -or '--allow-tool=read' -notin $args -or
                    $promptText -notmatch 'Unresolved points:' -or $promptText -notmatch [regex]::Escape($galleryCard)) {
                    throw 'Discovery investigation must use read-only tools and include unresolved points and directory candidates.'
                }
                $script:discoveryInvestigationEvents
            }
        }
        else {
            $script:discoveryCalls.Add('discovery')
            if ($promptText -notmatch 'Existing directory candidates:' -or
                $promptText -notmatch [regex]::Escape($galleryCard)) {
                throw 'Discovery must be given existing directories, including unchanged candidates.'
            }
            $script:discoveryEvents
        }
        $global:LASTEXITCODE = 0
    }
    function Set-DiscoveryResponse($value) {
        $content = if ($value -is [string]) { $value } else { ConvertTo-Json -InputObject $value -Depth 10 -Compress }
        $message = New-Event 'assistant.message' @{ turnId = '1'; content = $content; toolRequests = @() }
        $script:discoveryEvents = @($start1, $message, $end1, $result)
        $script:discoveryCorrectionEvents = $script:discoveryEvents
        $script:discoveryInvestigationEvents = $script:discoveryEvents
        $script:discoveryCalls.Clear()
    }
    $selection = @{
        examinedFiles = $changedFiles
        sharedDirectories = @($sharedCard)
        affectedCards = @($accessCard, $galleryCard)
        uncertainties = @()
    }
    Set-DiscoveryResponse $selection
    $affected = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    if ($affected.Count -ne 2 -or $accessCard -notin $affected -or $galleryCard -notin $affected) {
        throw "Discovery must deduplicate direct and indirect cards and exclude shared components: $($affected -join ', ')."
    }
    $goodSelection = ConvertTo-Json -InputObject $selection -Depth 10 -Compress
    $goodDiscoveryEvents = $script:discoveryEvents
    Set-DiscoveryResponse "${fence}json`n$goodSelection`n${fence}"
    $affected = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    if ($affected.Count -ne 2 -or ($script:discoveryCalls -join ',') -cne 'discovery') {
        throw 'A single wholly fenced discovery object must be accepted without correction.'
    }
    foreach ($invalidContent in @(
        'Based on my analysis, these cards are affected.'
        "Based on my analysis:`n$goodSelection"
        '{"affectedCards":[]}'
        "[$goodSelection]"
    )) {
        Set-DiscoveryResponse $invalidContent
        $script:discoveryCorrectionEvents = $goodDiscoveryEvents
        $affected = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
        if ($affected.Count -ne 2 -or ($script:discoveryCalls -join ',') -cne 'discovery,correction') {
            throw 'Invalid discovery text or schema must request one correction and use the validated selection.'
        }
    }
    foreach ($case in @('invalid correction', 'wrong session', 'no session', 'missing final', 'uncertain correction')) {
        Set-DiscoveryResponse 'Based on my analysis, these cards are affected.'
        switch ($case) {
            'wrong session' {
                $script:discoveryCorrectionEvents = @($goodDiscoveryEvents[0..2]) +
                    '{"type":"result","exitCode":0,"sessionId":"22222222-2222-4222-8222-222222222222"}'
            }
            'no session' {
                $script:discoveryEvents = @($script:discoveryEvents[0..2]) + '{"type":"result","exitCode":0}'
            }
            'missing final' { $script:discoveryEvents = @($start1, $end1, $result) }
            'uncertain correction' {
                $uncertain = ConvertFrom-Json -InputObject $goodSelection -AsHashtable
                $uncertain.uncertainties = @('Could not resolve every consumer')
                $message = New-Event 'assistant.message' @{
                    turnId = '1'; content = (ConvertTo-Json -InputObject $uncertain -Depth 10 -Compress); toolRequests = @()
                }
                $script:discoveryCorrectionEvents = @($start1, $message, $end1, $result)
                $script:discoveryInvestigationEvents = $script:discoveryCorrectionEvents
            }
        }
        $rejected = $false
        try { $null = Get-AffectedCards $changedFiles $changedCards $mockSpecs } catch { $rejected = $true }
        $expectedCalls = if ($case -in @('no session', 'missing final')) {
            'discovery'
        } elseif ($case -eq 'uncertain correction') {
            'discovery,correction,investigation'
        } else {
            'discovery,correction'
        }
        if (-not $rejected -or ($script:discoveryCalls -join ',') -cne $expectedCalls) {
            throw "Discovery must fail safely for $case with no additional retries."
        }
    }
    $uncertain = ConvertFrom-Json -InputObject $goodSelection -AsHashtable
    $uncertain.affectedCards += 'zeninstallerPvt/ui/corp-src/cards/CloudVariableDetailV2'
    $uncertain.uncertainties = @('Top-level CloudVariableDetailV2.tsx classification and nested card consumers were not fully examined')
    Set-DiscoveryResponse $uncertain
    $uncertainDiscoveryEvents = $script:discoveryEvents
    $script:discoveryInvestigationEvents = $goodDiscoveryEvents
    $affected = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    if ($affected.Count -ne 2 -or $accessCard -notin $affected -or $galleryCard -notin $affected -or
        ($script:discoveryCalls -join ',') -cne 'discovery,investigation') {
        throw 'Unfinished classification must trigger read-only investigation and use only validated real card directories.'
    }
    Set-DiscoveryResponse 'Prose followed by an invalid selection'
    $script:discoveryCorrectionEvents = $uncertainDiscoveryEvents
    $script:discoveryInvestigationEvents = $goodDiscoveryEvents
    $affected = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    if ($affected.Count -ne 2 -or ($script:discoveryCalls -join ',') -cne 'discovery,correction,investigation') {
        throw 'A formatting correction must not prevent a subsequent read-only investigation.'
    }
    Set-DiscoveryResponse $uncertain
    $message = New-Event 'assistant.message' @{ turnId = '1'; content = 'Investigation completed, but not JSON'; toolRequests = @() }
    $script:discoveryInvestigationEvents = @($start1, $message, $end1, $result)
    $script:discoveryCorrectionEvents = $goodDiscoveryEvents
    $affected = @(Get-AffectedCards $changedFiles $changedCards $mockSpecs)
    if ($affected.Count -ne 2 -or ($script:discoveryCalls -join ',') -cne 'discovery,investigation,correction') {
        throw 'A read-only investigation must retain the one formatting correction when it has not been used.'
    }
    Set-DiscoveryResponse $uncertain
    $script:discoveryInvestigationEvents = @($goodDiscoveryEvents[0..2]) +
        '{"type":"result","exitCode":0,"sessionId":"22222222-2222-4222-8222-222222222222"}'
    $rejected = $false
    try { $null = Get-AffectedCards $changedFiles $changedCards $mockSpecs } catch { $rejected = $true }
    if (-not $rejected -or ($script:discoveryCalls -join ',') -cne 'discovery,investigation') {
        throw 'Read-only investigation must fail if it returns another session.'
    }
    $selection.affectedCards = @()
    Set-DiscoveryResponse $selection
    $affected = @(Get-AffectedCards $changedFiles @($sharedCard) $mockSpecs)
    if ($affected.Count -ne 0) { throw 'A shared component without consumers must not select a card.' }
    $selection.affectedCards = @('zeninstallerPvt/ui/corp-src/cards/NewCard')
    Set-DiscoveryResponse $selection
    $affected = @(Get-AffectedCards $changedFiles @($sharedCard) $mockSpecs)
    if ($affected.Count -ne 1 -or $affected[0] -ne 'zeninstallerPvt/ui/corp-src/cards/NewCard') {
        throw 'A discovered card without a mock spec must remain selected for source review.'
    }
    foreach ($case in @('invalid JSON', 'uncertainty', 'unexamined', 'traversal', 'missing', 'card marked shared')) {
        $selection = @{
            examinedFiles = $changedFiles; sharedDirectories = @($sharedCard)
            affectedCards = @(); uncertainties = @()
        }
        switch ($case) {
            'invalid JSON' { Set-DiscoveryResponse '{invalid}' }
            'uncertainty' { $selection.uncertainties = @('Cannot resolve imports'); Set-DiscoveryResponse $selection }
            'unexamined' { $selection.examinedFiles = @($sharedFile); Set-DiscoveryResponse $selection }
            'traversal' { $selection.affectedCards = @("$accessCard/../Other"); Set-DiscoveryResponse $selection }
            'missing' { $selection.affectedCards = @('zeninstallerPvt/ui/corp-src/cards/Missing'); Set-DiscoveryResponse $selection }
            'card marked shared' { $selection.sharedDirectories = @($accessCard); Set-DiscoveryResponse $selection }
        }
        $rejected = $false
        try { $null = Get-AffectedCards $changedFiles $changedCards $mockSpecs } catch { $rejected = $true }
        if (-not $rejected) { throw "Discovery must reject $case." }
        $expectedCalls = switch ($case) {
            'invalid JSON' { 'discovery,correction' }
            'uncertainty' { 'discovery,investigation' }
            default { 'discovery' }
        }
        if (($script:discoveryCalls -join ',') -cne $expectedCalls) {
            throw 'Discovery must bound formatting corrections and investigations separately.'
        }
    }
    Remove-Item function:\copilot

    $runner = @'
param($Reviewer, $Spec, $Events, $CorrectionEvents, $Log, $Requests)
function copilot {
    $null = @($input)
    if ('--output-format' -notin $args -or 'json' -notin $args) {
        throw 'Expected Copilot JSON event output.'
    }
    if ('--resume' -in $args) {
        if ('11111111-1111-4111-8111-111111111111' -notin $args -or '--available-tools=' -notin $args) {
            throw 'The correction must resume the original session without tools.'
        }
        Add-Content -LiteralPath $Requests 'correction'
        Get-Content -LiteralPath $CorrectionEvents
    } else {
        Add-Content -LiteralPath $Requests 'review'
        Get-Content -LiteralPath $Events
    }
    $global:LASTEXITCODE = 0
}
function pnpm {
    Add-Content -LiteralPath $Log 'playwright'
    $global:LASTEXITCODE = 0
}
& $Reviewer -TestFile $Spec
'@
    [System.IO.File]::WriteAllText($runnerPath, $runner, $utf8)
    $manifestBefore = [System.IO.File]::ReadAllText($manifestPath)
    $invalidFinal = New-Event 'assistant.message' @{
        turnId = '1'; content = "${fence}json`n$json`n${fence}`n${fence}json`n{`"mockFindings`":[`n${fence}"; toolRequests = @()
    }
    [System.IO.File]::WriteAllLines($eventsPath, [string[]]@($start0, $draft, $end0, $start1, $invalidFinal, $end1, $result), $utf8)
    [System.IO.File]::WriteAllLines($correctionEventsPath, [string[]]@($start1, $invalidFinal, $end1, $result), $utf8)
    [System.IO.File]::WriteAllText($logPath, '', $utf8)
    [System.IO.File]::WriteAllText($requestsPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $accessSpec $eventsPath $correctionEventsPath $logPath $requestsPath 2>&1
    if ($LASTEXITCODE -eq 0 -or [System.IO.File]::ReadAllText($manifestPath) -cne $manifestBefore -or
        (Get-Item -LiteralPath $logPath).Length -ne 0 -or
        ((Get-Content -LiteralPath $requestsPath) -join ',') -cne 'review,correction') {
        throw "An invalid correction must not save a draft or run verification, and must not be retried again.`n$($output | Out-String)"
    }

    [System.IO.File]::WriteAllLines($eventsPath, [string[]]@($start1, $invalidFinal, $end1, '{"type":"result","exitCode":0}'), $utf8)
    [System.IO.File]::WriteAllText($requestsPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $accessSpec $eventsPath $correctionEventsPath $logPath $requestsPath 2>&1
    if ($LASTEXITCODE -eq 0 -or [System.IO.File]::ReadAllText($manifestPath) -cne $manifestBefore -or
        (Get-Item -LiteralPath $logPath).Length -ne 0 -or
        ((Get-Content -LiteralPath $requestsPath) -join ',') -cne 'review') {
        throw "An invalid report without a session ID must fail without retrying.`n$($output | Out-String)"
    }

    [System.IO.File]::WriteAllLines($eventsPath, [string[]]@($start0, $draft, $end0, $start1, $invalidFinal, $end1, $result), $utf8)
    $wrongSessionResult = '{"type":"result","exitCode":0,"sessionId":"22222222-2222-4222-8222-222222222222"}'
    [System.IO.File]::WriteAllLines($correctionEventsPath, [string[]]@($start1, $validFinal, $end1, $wrongSessionResult), $utf8)
    [System.IO.File]::WriteAllText($requestsPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $accessSpec $eventsPath $correctionEventsPath $logPath $requestsPath 2>&1
    if ($LASTEXITCODE -eq 0 -or [System.IO.File]::ReadAllText($manifestPath) -cne $manifestBefore -or
        (Get-Item -LiteralPath $logPath).Length -ne 0 -or
        ((Get-Content -LiteralPath $requestsPath) -join ',') -cne 'review,correction') {
        throw "A correction from another session must not be saved or verified.`n$($output | Out-String)"
    }

    [System.IO.File]::WriteAllLines($correctionEventsPath, [string[]]@($start1, $validFinal, $end1, $result), $utf8)
    [System.IO.File]::WriteAllText($requestsPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $accessSpec $eventsPath $correctionEventsPath $logPath $requestsPath 2>&1
    $saved = @(Get-Content -LiteralPath $manifestPath | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
    $savedReview = @($saved | Where-Object { $_.component.path -eq "$accessCard/AccessPassV2.tsx" })
    if ($LASTEXITCODE -ne 0 -or $savedReview.Count -ne 1 -or
        $savedReview[0].mockTest.findings[0] -cne 'Final finding' -or
        $savedReview[0].integrationTest.path -cne '' -or $savedReview[0].integrationTest.gitHash -cne '' -or
        $savedReview[0].integrationTest.findings[0] -notmatch 'Missing integration Playwright spec' -or
        (Get-Item -LiteralPath $logPath).Length -ne 0 -or
        ((Get-Content -LiteralPath $requestsPath) -join ',') -cne 'review,correction') {
        throw "The valid correction must be saved without running Playwright.`n$($output | Out-String)"
    }

    [System.IO.File]::WriteAllLines($eventsPath, [string[]]@($start0, $draft, $end0, $start1, $validFinal, $end1, $result), $utf8)
    [System.IO.File]::WriteAllText($logPath, '', $utf8)
    [System.IO.File]::WriteAllText($requestsPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $accessSpec $eventsPath $correctionEventsPath $logPath $requestsPath 2>&1
    if ($LASTEXITCODE -ne 0 -or ((Get-Content -LiteralPath $requestsPath) -join ',') -cne 'review' -or
        (Get-Item -LiteralPath $logPath).Length -ne 0) {
        throw "A valid first response must not trigger a correction or run Playwright.`n$($output | Out-String)"
    }

    $integrationDirectory = Join-Path $uiRoot 'pwtests\corp-src\integration-tests'
    $null = New-Item -ItemType Directory -Path $integrationDirectory -Force
    $integrationSpec = Join-Path $integrationDirectory 'AccessPassV2.spec.mts'
    [System.IO.File]::WriteAllText($integrationSpec, '// Integration fixture')
    [System.IO.File]::WriteAllText($requestsPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $integrationSpec $eventsPath $correctionEventsPath $logPath $requestsPath 2>&1
    if ($LASTEXITCODE -ne 0 -or (Get-Item -LiteralPath $logPath).Length -ne 0) {
        throw "Reviewing an integration spec must not require execution opt-in or run Playwright.`n$($output | Out-String)"
    }

    $playwrightRunner = @'
param($Runner, $Mode, $Spec, $Log, [int]$TestExitCode)
function copilot { throw 'Playwright execution must not invoke Copilot.' }
function pnpm {
    Add-Content -LiteralPath $Log ($args -join '|')
    if ($Mode -eq 'batch' -and $args[-1] -match 'AccessPassV2') {
        $global:LASTEXITCODE = 7
    } else {
        $global:LASTEXITCODE = $TestExitCode
    }
}
switch ($Mode) {
    'single' { & $Runner -TestFile $Spec }
    'integration-denied' { & $Runner -TestFile $Spec }
    'integration-allowed' { & $Runner -TestFile $Spec -AllowIntegration }
    'batch' { & $Runner -BaseRef HEAD }
}
exit $LASTEXITCODE
'@
    [System.IO.File]::WriteAllText($runnerPath, $playwrightRunner, $utf8)
    foreach ($expectedExitCode in @(0, 7)) {
        [System.IO.File]::WriteAllText($logPath, '', $utf8)
        $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixturePlaywright 'single' $accessSpec $logPath $expectedExitCode 2>&1
        $actualExitCode = $LASTEXITCODE
        $calls = @(Get-Content -LiteralPath $logPath)
        if ($actualExitCode -ne $expectedExitCode -or $calls.Count -ne 1 -or
            $calls[0] -notmatch 'exec\|playwright\|test\|--config\|' -or
            $calls[0] -notmatch 'AccessPassV2\\\.spec\\\.mts\$') {
            throw "Expected one exact mock spec run and exit $expectedExitCode; got exit $actualExitCode and calls $($calls -join ', ').`n$($output | Out-String)"
        }
    }
    [System.IO.File]::WriteAllText($logPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixturePlaywright 'integration-denied' $integrationSpec $logPath 0 2>&1
    if ($LASTEXITCODE -eq 0 -or (Get-Item -LiteralPath $logPath).Length -ne 0 -or
        ($output | Out-String) -notmatch 'Pass -AllowIntegration') {
        throw "Integration execution must require explicit opt-in.`n$($output | Out-String)"
    }
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixturePlaywright 'integration-allowed' $integrationSpec $logPath 0 2>&1
    if ($LASTEXITCODE -ne 0 -or @((Get-Content -LiteralPath $logPath)).Count -ne 1) {
        throw "Integration execution with opt-in must run once.`n$($output | Out-String)"
    }

    Remove-Item -LiteralPath (Join-Path $mockDirectory 'AccessPassV2.spec.ts')
    [System.IO.File]::WriteAllText((Join-Path $mockDirectory 'NewCard.spec.mts'), '// Mock fixture')
    [System.IO.File]::WriteAllText($logPath, '', $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixturePlaywright 'batch' $accessSpec $logPath 0 2>&1
    $calls = @(Get-Content -LiteralPath $logPath)
    if ($LASTEXITCODE -ne 1 -or $calls.Count -ne 2 -or
        $calls[0] -notmatch 'AccessPassV2' -or $calls[1] -notmatch 'NewCard') {
        throw "Changed-card execution must continue after a failing spec and report failure.`n$($output | Out-String)"
    }

    $workerLogs = Join-Path $fixturePtr 'worker-logs'
    $null = New-Item -ItemType Directory -Path $workerLogs
    [System.IO.File]::WriteAllLines((Join-Path $fixturePtr 'worker-events.jsonl'), [string[]]@($start1, $validFinal, $end1, $result), $utf8)
    $workerStub = @'
function copilot {
    $null = @($input)
    $name = (Split-Path -Leaf $CardDirectory) + '.spec'
    $logs = Join-Path $PSScriptRoot 'worker-logs'
    $control = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'worker-control.json') -Raw | ConvertFrom-Json
    [System.IO.File]::WriteAllText((Join-Path $logs "$name.started"), [DateTime]::UtcNow.Ticks.ToString())
    [System.IO.File]::WriteAllText((Join-Path $logs "$name.result-path"), $ResultPath)
    try {
        $deadline = [DateTime]::UtcNow.AddSeconds(15)
        while (@(Get-ChildItem -LiteralPath $logs -Filter '*.started').Count -lt 2) {
            if ([DateTime]::UtcNow -gt $deadline) { throw 'Workers did not run concurrently.' }
            Start-Sleep -Milliseconds 50
        }
        Start-Sleep -Milliseconds 300
        if ([System.IO.File]::ReadAllText($manifestPath) -cne
            [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot 'manifest-before.txt'))) {
            throw 'Manifest changed before all workers finished.'
        }
        if ($name -in $control.failCards) { $global:LASTEXITCODE = 7; return }
        Get-Content -LiteralPath (Join-Path $PSScriptRoot 'worker-events.jsonl')
        $global:LASTEXITCODE = 0
    }
    finally {
        [System.IO.File]::WriteAllText((Join-Path $logs "$name.finished"), [DateTime]::UtcNow.Ticks.ToString())
    }
}
'@
    $singleMarker = '# --------------------------- SINGLE SPEC WORKFLOW ------------------------------------------'
    [System.IO.File]::WriteAllText($fixtureScript, $source.Replace($singleMarker, "$singleMarker`n$workerStub"), $utf8)
    $changedFiles = @(Get-ChangedSourceFiles $repoRoot 'HEAD' -IncludeRenamedSources | Where-Object {
        $_ -cmatch '^zeninstallerPvt/ui/corp-src/.+\.(tsx?|mts)$'
    })
    $discovery = @{
        examinedFiles = $changedFiles; sharedDirectories = @($sharedCard)
        affectedCards = @($galleryCard); uncertainties = @()
    } | ConvertTo-Json -Compress
    $message = New-Event 'assistant.message' @{ turnId = '1'; content = $discovery; toolRequests = @() }
    [System.IO.File]::WriteAllLines($eventsPath, [string[]]@($start1, $message, $end1, $result), $utf8)
    [System.IO.File]::WriteAllText($runnerPath, $batchRunner.Replace('-BaseRef HEAD', '-BaseRef HEAD -MaxWorkers 2'), $utf8)
    foreach ($failCards in @(@(), @('NewCard.spec'))) {
        foreach ($file in @(Get-ChildItem -LiteralPath $workerLogs -File)) { Remove-Item -LiteralPath $file.FullName }
        [System.IO.File]::WriteAllText((Join-Path $fixturePtr 'worker-control.json'), (ConvertTo-Json -InputObject @{ failCards = $failCards }), $utf8)
        $before = [System.IO.File]::ReadAllText($manifestPath)
        [System.IO.File]::WriteAllText((Join-Path $fixturePtr 'manifest-before.txt'), $before, $utf8)
        $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $eventsPath 2>&1
        $expectedExit = if ($failCards.Count) { 1 } else { 0 }
        if ($LASTEXITCODE -ne $expectedExit) {
            throw "Parallel review expected exit $expectedExit.`n$($output | Out-String)"
        }
        $intervals = @(Get-ChildItem -LiteralPath $workerLogs -Filter '*.started' | ForEach-Object {
            @{
                Start = [long][System.IO.File]::ReadAllText($_.FullName)
                End = [long][System.IO.File]::ReadAllText($_.FullName.Replace('.started', '.finished'))
            }
        })
        $peak = ($intervals | ForEach-Object {
            $time = $_.Start
            @($intervals | Where-Object { $_.Start -le $time -and $_.End -gt $time }).Count
        } | Measure-Object -Maximum).Maximum
        if ($intervals.Count -ne 3 -or $peak -ne 2) {
            throw "Expected three card reviews with exactly two concurrent workers; got $($intervals.Count) reviews, peak $peak."
        }
        $resultPaths = @(Get-ChildItem -LiteralPath $workerLogs -Filter '*.result-path' | ForEach-Object {
            [System.IO.File]::ReadAllText($_.FullName)
        })
        if (@($resultPaths | Sort-Object -Unique).Count -ne 3 -or
            @($resultPaths | Where-Object { Test-Path -LiteralPath (Split-Path -Parent $_) }).Count) {
            throw 'Workers must use unique result files and clean up their temporary directory.'
        }
        $saved = @(Get-Content -LiteralPath $manifestPath | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
        if ($saved.Count -ne 4 -or @($saved | Where-Object { $_.component.path -eq 'General' }).Count -ne 1) {
            throw 'Parallel merge must preserve unrelated records and save one record per card.'
        }
        foreach ($card in @($accessCard, $galleryCard, 'zeninstallerPvt/ui/corp-src/cards/NewCard')) {
            $review = @($saved | Where-Object { $_.component.path.StartsWith("$card/") })
            if ($review.Count -ne 1 -or $review[0].mockTest.findings[0] -ne 'Final finding') {
                throw "Missing or duplicate parallel result for $card."
            }
        }
        if ($failCards.Count) {
            $oldNewCard = @(($before -split "`n" | Where-Object { $_.Trim() } | ForEach-Object {
                ConvertFrom-Json -InputObject $_ -AsHashtable
            }) | Where-Object { $_.component.path -like '*/NewCard/*' })[0] | ConvertTo-Json -Depth 20 -Compress
            $newNewCard = @($saved | Where-Object { $_.component.path -like '*/NewCard/*' })[0] | ConvertTo-Json -Depth 20 -Compress
            if ($oldNewCard -cne $newNewCard) { throw 'A failed worker must preserve its previous review.' }
        }
    }

    Remove-Item -LiteralPath (Join-Path $mockDirectory 'NewCard.spec.mts')
    Remove-Item -LiteralPath $gallerySpec
    $galleryIntegration = Join-Path $integrationDirectory 'RenamedGallery.spec.ts'
    [System.IO.File]::WriteAllText($galleryIntegration, $galleryHeader)
    foreach ($file in @(Get-ChildItem -LiteralPath $workerLogs -File)) { Remove-Item -LiteralPath $file.FullName }
    [System.IO.File]::WriteAllText((Join-Path $fixturePtr 'worker-control.json'), '{"failCards":[]}', $utf8)
    [System.IO.File]::WriteAllText((Join-Path $fixturePtr 'manifest-before.txt'), [System.IO.File]::ReadAllText($manifestPath), $utf8)
    $output = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $runnerPath $fixtureScript $eventsPath 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Missing specs must not fail the changed-card batch.`n$($output | Out-String)" }
    $saved = @(Get-Content -LiteralPath $manifestPath | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable })
    $sourceOnlyReview = @($saved | Where-Object { $_.component.path -like '*/NewCard/*' })[0]
    $integrationOnlyReview = @($saved | Where-Object { $_.component.path -like '*/AvdGalleryV2/*' })[0]
    if ($saved.Count -ne 4 -or -not $sourceOnlyReview.component.gitHash -or
        $sourceOnlyReview.mockTest.path -cne '' -or $sourceOnlyReview.mockTest.gitHash -cne '' -or
        $sourceOnlyReview.integrationTest.path -cne '' -or $sourceOnlyReview.integrationTest.gitHash -cne '' -or
        $sourceOnlyReview.mockTest.findings.Count -ne 1 -or $sourceOnlyReview.mockTest.findings[0] -notmatch 'Missing mock Playwright spec' -or
        $sourceOnlyReview.integrationTest.findings.Count -ne 1 -or $sourceOnlyReview.integrationTest.findings[0] -notmatch 'Missing integration Playwright spec') {
        throw 'Source-only reviews must replace old suite paths, hashes and claims with explicit missing-spec findings.'
    }
    if ($integrationOnlyReview.mockTest.path -cne '' -or $integrationOnlyReview.mockTest.gitHash -cne '' -or
        $integrationOnlyReview.mockTest.findings[0] -notmatch 'Missing mock Playwright spec' -or
        $integrationOnlyReview.integrationTest.path -cne [System.IO.Path]::GetRelativePath($repoRoot, $galleryIntegration).Replace('\', '/') -or
        -not $integrationOnlyReview.integrationTest.gitHash) {
        throw 'Integration-only reviews must resolve header aliases and report the absent mock spec.'
    }
    $missingResult = Join-Path $fixturePtr 'missing-result.json'
    $sourceOnlyReview.mockTest.findings = @()
    [System.IO.File]::WriteAllText($missingResult, (ConvertTo-Json -InputObject $sourceOnlyReview -Depth 20), $utf8)
    $rejected = $false
    try { $null = Read-WorkerReview ([pscustomobject]@{ CardDirectory = 'zeninstallerPvt/ui/corp-src/cards/NewCard'; ResultPath = $missingResult }) }
    catch { $rejected = $true }
    if (-not $rejected) { throw 'The parent must reject missing suites without missing-spec findings.' }

    $duplicateIntegration = Join-Path $integrationDirectory 'AccessPassV2.spec.ts'
    [System.IO.File]::WriteAllText($duplicateIntegration, '')
    $rejected = $false
    try { $null = Get-CardReviewInputs $accessCard } catch { $rejected = $true }
    Remove-Item -LiteralPath $duplicateIntegration
    if (-not $rejected) { throw 'Ambiguous integration specs must still fail rather than be treated as missing.' }
    $originalEntry = Join-Path $newCard 'NewCard.tsx'
    $renamedEntry = Join-Path $newCard 'DifferentEntry.tsx'
    Move-Item -LiteralPath $originalEntry -Destination $renamedEntry
    if ((Get-CardReviewInputs 'zeninstallerPvt/ui/corp-src/cards/NewCard').ComponentPath -cne $renamedEntry) {
        throw 'A source-only card with one top-level TSX entry must not require a matching filename.'
    }
    Move-Item -LiteralPath $renamedEntry -Destination $originalEntry

    $workerRecord = @($saved | Where-Object { $_.component.path -eq "$accessCard/AccessPassV2.tsx" })[0]
    $workerResultPath = Join-Path $fixturePtr 'validation-result.json'
    $worker = [pscustomobject]@{ CardDirectory = $accessCard; ResultPath = $workerResultPath }
    foreach ($case in @('malformed', 'wrong card', 'stale hash')) {
        $invalidRecord = ConvertFrom-Json -InputObject (ConvertTo-Json -InputObject $workerRecord -Depth 20) -AsHashtable
        switch ($case) {
            'wrong card' { $invalidRecord.component.path = "$galleryCard/AvdGalleryV2.tsx" }
            'stale hash' { $invalidRecord.mockTest.gitHash = 'outdated' }
        }
        $content = if ($case -eq 'malformed') { '{invalid}' } else { ConvertTo-Json -InputObject $invalidRecord -Depth 20 }
        [System.IO.File]::WriteAllText($workerResultPath, $content, $utf8)
        $rejected = $false
        try { $null = Read-WorkerReview $worker } catch { $rejected = $true }
        if (-not $rejected) { throw "Parent must reject $case worker results." }
    }

    Move-Item -LiteralPath (Join-Path $componentDirectory 'BeforeRename.tsx') -Destination (Join-Path $componentDirectory 'AfterRename.tsx')
    git -C $repoRoot add -- 'zeninstallerPvt/ui/corp-src/components/BeforeRename.tsx' 'zeninstallerPvt/ui/corp-src/components/AfterRename.tsx'
    if ($LASTEXITCODE -ne 0) { throw 'Could not stage renamed shared component.' }
    $renamedFiles = @(Get-ChangedSourceFiles $repoRoot 'HEAD' -IncludeRenamedSources)
    if ('zeninstallerPvt/ui/corp-src/components/BeforeRename.tsx' -cnotin $renamedFiles -or
        'zeninstallerPvt/ui/corp-src/components/AfterRename.tsx' -cnotin $renamedFiles) {
        throw 'Discovery must receive both the old and new names of a renamed component.'
    }

    $invalid = "{invalid}`n"
    [System.IO.File]::WriteAllText($manifestPath, $invalid, $utf8)
    $rejected = $false
    try { $null = Update-ReviewManifest } catch { $rejected = $true }
    if (-not $rejected -or [System.IO.File]::ReadAllText($manifestPath) -ne $invalid) {
        throw 'Invalid manifest must fail without modifying it.'
    }
    Write-Host 'Reviewer and Playwright runner tests passed (no Copilot requests or Playwright runs).'
}
finally {
    if (Test-Path -LiteralPath $mappingRoot) {
        Remove-Item -LiteralPath $mappingRoot -Recurse -Force
    }
    foreach ($path in @($runnerPath, $logPath, $eventsPath, $correctionEventsPath, $requestsPath)) {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
    Remove-Item -LiteralPath $tempDirectory -Force
}
