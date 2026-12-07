$ErrorActionPreference = 'Stop'

$destinationDirectory = Join-Path (Split-Path -Parent $PSScriptRoot) '.github/agents'
[System.IO.Directory]::CreateDirectory($destinationDirectory) | Out-Null

Get-ChildItem -LiteralPath $PSScriptRoot -File -Filter '*.md' | ForEach-Object {
    $source = $_
    $content = [System.IO.File]::ReadAllText($source.FullName)
    $nameMatch = [regex]::Match($content, '(?m)^-\s*Name:\s*(.+?)\s*$')
    $name = if ($nameMatch.Success) {
        $nameMatch.Groups[1].Value.Trim()
    } else {
        $source.BaseName
    }

    $overviewMatch = [regex]::Match($content, '(?ms)^## Overview\s*\r?\n(.*?)(?=^\s*##\s|\z)')
    $description = $name
    if ($overviewMatch.Success) {
        $paragraphMatch = [regex]::Match($overviewMatch.Groups[1].Value.Trim(), '(?s)^(.*?)(?:\r?\n\s*\r?\n|\z)')
        if ($paragraphMatch.Success -and $paragraphMatch.Groups[1].Value.Trim()) {
            $description = ($paragraphMatch.Groups[1].Value -replace '\s+', ' ').Trim()
        }
    }

    $frontMatter = @(
        '---'
        "name: $($name | ConvertTo-Json -Compress)"
        "description: $($description | ConvertTo-Json -Compress)"
        '---'
    ) -join "`n"
    $destination = Join-Path $destinationDirectory "$($source.BaseName).agent.md"
    [System.IO.File]::WriteAllText(
        $destination,
        "$frontMatter`n$content",
        [System.Text.UTF8Encoding]::new($false)
    )
}
