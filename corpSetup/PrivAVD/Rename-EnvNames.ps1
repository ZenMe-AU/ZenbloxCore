<#
.SYNOPSIS
  Renames old setting names in the PrivAVD .env to the 2026-12 names.

.DESCRIPTION
  The names were made clearer: PAW_ = the PAW's own resources, APPROVED_ = the
  approved-files storage that Artifact Keeper writes and the PAW reads. The
  code knows only the new names, so an old .env must be converted once.

    pwsh ./Rename-EnvNames.ps1          # converts ./.env (backup: .env.before-rename)
    pwsh ./Rename-EnvNames.ps1 -Check   # only reports; deployPAW/build/init run this and stop on old names

  Two settings change shape, not just name:
    TF_VAR_ARTIFACT_KEEPER_BLOB_HOST=<account>.blob.core.windows.net -> TF_VAR_APPROVED_STORAGE_ACCOUNT=<account>
    TF_VAR_ARTIFACT_KEEPER_FILE_SHARE=true/false is gone: the share is on when
    TF_VAR_APPROVED_SHARE_NAME is set (false -> the share name is emptied).
#>
param(
    [string]$Path = (Join-Path $PSScriptRoot '.env'),
    [switch]$Check
)
$ErrorActionPreference = 'Stop'

$renames = [ordered]@{
    ARTIFACT_KEEPER_BLOB_HOST       = 'APPROVED_STORAGE_ACCOUNT'
    ARTIFACT_KEEPER_FILE_SHARE_NAME = 'APPROVED_SHARE_NAME'
    ARTIFACT_KEEPER_FILE_SHARE      = '(removed)'
    ARTIFACT_KEEPER_DRIVE_LETTER    = 'APPROVED_SHARE_DRIVE_LETTER'
    BLOB_PRIVATE_DNS_ZONE_ID        = 'PAW_BLOB_DNS_ZONE_ID'
    FILE_PRIVATE_DNS_ZONE_ID        = 'PAW_FILE_DNS_ZONE_ID'
    PAW_USER_TOOLS                  = 'PAW_DEV_TOOLS_SHORTCUT'
    PAW_WINGET_APPS                 = 'PAW_WINGET_SHORTCUT'
    GALLERY_RG                      = 'IMAGE_GALLERY_NAME'
    PACKAGE_URL                     = 'WINGET_REPO_PACKAGE_URL'
}

if (-not (Test-Path -LiteralPath $Path)) { throw "$Path not found." }
$lines = [IO.File]::ReadAllLines($Path)
$active = @($lines | Where-Object { $_ -match '^\s*TF_VAR_([A-Z0-9_]+)\s*=' -and $renames.Contains($Matches[1]) } |
    ForEach-Object { ($_ -split '=', 2)[0].Trim() -replace '^TF_VAR_', '' })

if ($Check) {
    if ($active) {
        $list = ($active | ForEach-Object { "  TF_VAR_$_ -> $(if ($renames[$_] -eq '(removed)') { 'removed (set TF_VAR_APPROVED_SHARE_NAME instead)' } else { 'TF_VAR_' + $renames[$_] })" }) -join "`n"
        throw ".env uses old setting names:`n$list`nRun: pwsh ./Rename-EnvNames.ps1   (it backs up .env first)"
    }
    return
}
if (-not $active) { Write-Host "Nothing to rename in $Path."; return }

$shareOn = $true
foreach ($line in $lines) { if ($line -match '^\s*TF_VAR_ARTIFACT_KEEPER_FILE_SHARE\s*=\s*(\S*)') { $shareOn = $Matches[1] -eq 'true' } }
$out = foreach ($line in $lines) {
    if ($line -notmatch '^(\s*)TF_VAR_([A-Z0-9_]+)\s*=(.*)$' -or -not $renames.Contains($Matches[2])) { $line; continue }
    $indent, $name, $value = $Matches[1], $Matches[2], $Matches[3].Trim()
    switch ($name) {
        'ARTIFACT_KEEPER_FILE_SHARE' { }  # dropped
        'ARTIFACT_KEEPER_BLOB_HOST' { "${indent}TF_VAR_APPROVED_STORAGE_ACCOUNT=$($value -replace '\.blob\.core\.windows\.net$', '')" }
        'ARTIFACT_KEEPER_FILE_SHARE_NAME' { "${indent}TF_VAR_APPROVED_SHARE_NAME=$(if ($shareOn) { $value } else { '' })" }
        default { "${indent}TF_VAR_$($renames[$name])=$value" }
    }
}
# The old default share name was paw-approved: keep it when the share was on and no name was set.
if ($shareOn -and -not ($lines -match '^\s*TF_VAR_ARTIFACT_KEEPER_FILE_SHARE_NAME\s*=')) { $out += 'TF_VAR_APPROVED_SHARE_NAME=paw-approved' }
Copy-Item -LiteralPath $Path -Destination "$Path.before-rename" -Force
[IO.File]::WriteAllLines($Path, [string[]]$out)
Write-Host "Renamed in $Path (backup: $Path.before-rename):"
$active | ForEach-Object { Write-Host "  TF_VAR_$_ -> $($renames[$_])" }
