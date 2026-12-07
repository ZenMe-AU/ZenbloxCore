# Copies every local Terraform state file under this folder (gallery and every
# PAW workspace) to a dated folder OUTSIDE the repository, keeping the folder
# layout, and checks each copy by SHA256. Changes nothing here.
#
#   .\backupLocalTfState.ps1                  -> <your profile>\ZenbloxTfStateBackups\PrivAVD-<date-time>\
#   .\backupLocalTfState.ps1 -Destination D:\x -> D:\x\PrivAVD-<date-time>\
#
# Restore one stack: copy its folder back to the same place under PrivAVD.
# State files hold secrets (registration tokens, keys): keep the backups private,
# never inside the repository.
[CmdletBinding()]
param(
    [string]$Destination = (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'ZenbloxTfStateBackups')
)

$ErrorActionPreference = "Stop"

$stateFiles = @(
    Get-ChildItem -LiteralPath $PSScriptRoot -Recurse -Force -File |
    Where-Object { $_.Name -in @("terraform.tfstate", "terraform.tfstate.backup") }
)

if ($stateFiles.Count -eq 0) {
    Write-Host "No Terraform state files were found under $PSScriptRoot - nothing to back up."
    return
}

$root = (Resolve-Path -LiteralPath $PSScriptRoot).Path.TrimEnd('\', '/')
$destFull = [System.IO.Path]::GetFullPath($Destination)
if ($destFull.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "The backup folder must be outside $root (state files must never end up in the repository)."
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$target = Join-Path $destFull "PrivAVD-$stamp"
$n = 2
while (Test-Path -LiteralPath $target) { $target = Join-Path $destFull "PrivAVD-$stamp-$n"; $n++ }
New-Item -ItemType Directory -Force -Path $target | Out-Null

$manifest = New-Object System.Collections.Generic.List[string]
$manifest.Add("source: $root")
$manifest.Add("time:   $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')")
foreach ($file in $stateFiles) {
    $relative = $file.FullName.Substring($root.Length).TrimStart('\', '/')
    $copy = Join-Path $target $relative
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $copy) | Out-Null
    Copy-Item -LiteralPath $file.FullName -Destination $copy -Force
    $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
    if ((Get-FileHash -LiteralPath $copy -Algorithm SHA256).Hash -ne $hash) {
        throw "Copy of $relative does not match the original - backup incomplete in $target"
    }
    $line = '{0}  {1,9} bytes  {2}  {3}' -f $file.LastWriteTime.ToString('yyyy-MM-dd HH:mm'), $file.Length, $hash.Substring(0, 12), $relative
    $manifest.Add($line)
    Write-Host "  $line"
}
$manifest | Set-Content -LiteralPath (Join-Path $target 'manifest.txt') -Encoding ASCII
Write-Host "Backed up $($stateFiles.Count) Terraform state file(s) to $target (checked by SHA256)."
# The folder, for scripts that call this one.
$target
