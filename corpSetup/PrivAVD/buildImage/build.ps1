# This script needs Packer to be installed.
# winget install -e --id Hashicorp.Packer

& (Join-Path $PSScriptRoot (Join-Path '..' 'Rename-EnvNames.ps1')) -Check   # stops on pre-2026-12 setting names
# Load KEY=VALUE pairs from the shared PrivAVD .env into script variables.
Get-Content (Join-Path $PSScriptRoot (Join-Path '..' '.env')) | ForEach-Object {
    if ($_ -match '^\s*([^#=][^=]*)=(.*)$') {
        Set-Variable -Name $Matches[1].Trim() -Value $Matches[2].Trim()
    }
}

$targetLocation = $TF_VAR_PAW_LOCATION
if ([string]::IsNullOrWhiteSpace($targetLocation)) {
    throw "TF_VAR_PAW_LOCATION is required in .env."
}
$packerTemplate = Join-Path $PSScriptRoot "paw-image.pkr.hcl"

# Gallery image versions must be unique, so the patch component is the current Unix time (fits Azure's uint32 version limit until year 2106).
$imageVersion = "$TF_VAR_IMAGE_VERSION.$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"

# Developer tools (VS Code, Git, Node.js, pnpm, Terraform) are ON by default:
# TF_VAR_INSTALL_DEV_TOOLS=false in .env leaves them out of the image.
$installDevTools = -not ("$TF_VAR_INSTALL_DEV_TOOLS".Trim().ToLowerInvariant() -eq 'false')
if ($installDevTools) {
    Write-Host 'Developer tools: included (VS Code, Git, Node.js, pnpm, Terraform - see img-install-devtools.ps1).'
}
else {
    Write-Host 'Developer tools: switched off (TF_VAR_INSTALL_DEV_TOOLS=false).'
}

# Pass the same values Terraform used to create the gallery/RG so Packer
# publishes into the infra that actually exists, instead of its own defaults.

$packerVars = @(
    "-var", "SUBSCRIPTION_ID=$TF_VAR_SUBSCRIPTION_ID",
    "-var", "PAW_LOCATION=$targetLocation",
    "-var", "BUILD_VM_SIZE=$TF_VAR_BUILD_VM_SIZE",
    "-var", "IMAGE_GALLERY_NAME=$TF_VAR_IMAGE_GALLERY_NAME",
    "-var", "IMAGE_NAME=$TF_VAR_IMAGE_NAME",
    "-var", "IMAGE_VERSION=$imageVersion",
    "-var", "INSTALL_DEV_TOOLS=$($installDevTools.ToString().ToLowerInvariant())"
)

Push-Location $PSScriptRoot
try {
    packer init $packerTemplate
    if ($LASTEXITCODE -ne 0) { throw "packer init failed with exit code $LASTEXITCODE." }

    packer validate @packerVars $packerTemplate
    if ($LASTEXITCODE -ne 0) { throw "packer validate failed with exit code $LASTEXITCODE. Check the .env values." }

    packer inspect $packerTemplate
    packer build @packerVars $packerTemplate
    if ($LASTEXITCODE -ne 0) { throw "packer build FAILED with exit code $LASTEXITCODE. The image was NOT published to the gallery. Check the Packer output above: if the error is a dial/connect timeout (connectex / connection attempt failed), it is a transient network blip between this PC and the Azure build VM - just rerun the build. If the errors are auth-related (token does not exist / claims challenge), run az login again first, then rerun." }
}
finally {
    Pop-Location
}