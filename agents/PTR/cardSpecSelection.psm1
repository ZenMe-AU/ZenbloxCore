function Get-HeaderComponentPath([string]$SpecPath) {
    $header = Select-String -LiteralPath $SpecPath `
        -Pattern '^\s*//\s*UI component:\s*(.+?)\s*$' | Select-Object -First 1
    if ($header) {
        return [System.IO.Path]::GetFullPath(
            (Join-Path (Split-Path -Parent $SpecPath) $header.Matches[0].Groups[1].Value)
        )
    }
}

function Get-CardMockMatches([string]$RepoRoot, [string]$CardDirectory, [System.IO.FileInfo[]]$MockSpecs) {
    $cardName = Split-Path -Leaf $CardDirectory
    $matchingSpecs = @($MockSpecs | Where-Object {
        $_.Name -match "^$([regex]::Escape($cardName))\.spec\.(ts|mts)$"
    })
    if ($matchingSpecs.Count -eq 0) {
        $matchingSpecs = @($MockSpecs | Where-Object {
            $componentPath = Get-HeaderComponentPath $_.FullName
            if ($componentPath) {
                $relativePath = [System.IO.Path]::GetRelativePath($RepoRoot, $componentPath).Replace('\', '/')
                $relativePath.StartsWith("$CardDirectory/", [StringComparison]::Ordinal)
            }
        })
    }
    return $matchingSpecs
}

function Get-CardMockSpec([string]$RepoRoot, [string]$CardDirectory, [System.IO.FileInfo[]]$MockSpecs) {
    $matchingSpecs = @(Get-CardMockMatches $RepoRoot $CardDirectory $MockSpecs)
    if ($matchingSpecs.Count -ne 1) {
        throw [System.InvalidOperationException]::new(
            "Expected one mock spec for $CardDirectory by filename or UI component header; found $($matchingSpecs.Count)."
        )
    }
    return $matchingSpecs[0]
}

function Get-ChangedSourceFiles([string]$RepoRoot, [string]$BaseRef, [switch]$IncludeRenamedSources) {
    $baseCommit = git -C $RepoRoot rev-parse --verify --end-of-options "$BaseRef^{commit}"
    if ($LASTEXITCODE -ne 0) {
        throw "Could not resolve Git revision '$BaseRef'."
    }
    $renameOptions = @(if ($IncludeRenamedSources) { '--no-renames' })
    $trackedChanges = @(git -C $RepoRoot -c core.quotepath=false diff --name-only @renameOptions $baseCommit --)
    if ($LASTEXITCODE -ne 0) {
        throw "Could not list changes against '$BaseRef'."
    }
    $untrackedFiles = @(git -C $RepoRoot -c core.quotepath=false ls-files --others --exclude-standard)
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not list untracked files.'
    }
    ($trackedChanges + $untrackedFiles) | Sort-Object -Unique
}

function Get-ChangedCardDirectories([string]$RepoRoot, [string]$BaseRef) {
    @(Get-ChangedSourceFiles $RepoRoot $BaseRef) |
        ForEach-Object {
            if ($_ -match '^(zeninstallerPvt/ui/corp-src/cards/[^/]+)/.+\.(tsx?|mts)$') {
                $Matches[1]
            }
        } |
        Where-Object { Test-Path -LiteralPath (Join-Path $RepoRoot $_) -PathType Container } |
        Sort-Object -Unique
}

Export-ModuleMember -Function Get-HeaderComponentPath, Get-CardMockMatches, Get-CardMockSpec, Get-ChangedSourceFiles, Get-ChangedCardDirectories
