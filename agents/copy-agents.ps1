<#
.SYNOPSIS
Copies agent definitions into GitHub agent files.
.DESCRIPTION
Each root-level Markdown definition must have non-empty "- Name:" and
"- Description:" fields. They become the generated YAML front matter.
.PARAMETER DestinationDirectory
Directory for generated files. Defaults to .github/agents in the repository.
#>
param(
    [string]$DestinationDirectory = (Join-Path (Split-Path -Parent $PSScriptRoot) '.github/agents')
)

$ErrorActionPreference = 'Stop'

[System.IO.Directory]::CreateDirectory($DestinationDirectory) | Out-Null

Get-ChildItem -LiteralPath $PSScriptRoot -File -Filter '*.md' | ForEach-Object {
    $source = $_
    $content = [System.IO.File]::ReadAllText($source.FullName)
    $nameMatch = [regex]::Match($content, '(?m)^-[ \t]*Name:[ \t]*(\S[^\r\n]*?)[ \t]*\r?$')
    $descriptionMatch = [regex]::Match($content, '(?m)^-[ \t]*Description:[ \t]*(\S[^\r\n]*?)[ \t]*\r?$')
    if (-not $nameMatch.Success -or -not $descriptionMatch.Success) {
        throw "Agent definition '$($source.FullName)' must have non-empty Name and Description fields."
    }
    $name = $nameMatch.Groups[1].Value.Trim()
    $description = $descriptionMatch.Groups[1].Value.Trim()

    $frontMatter = @(
        '---'
        "name: $($name | ConvertTo-Json -Compress)"
        "description: $($description | ConvertTo-Json -Compress)"
        '---'
    ) -join "`n"
    $destination = Join-Path $DestinationDirectory "$($source.BaseName).agent.md"
    [System.IO.File]::WriteAllText(
        $destination,
        "$frontMatter`n$content",
        [System.Text.UTF8Encoding]::new($false)
    )
}
