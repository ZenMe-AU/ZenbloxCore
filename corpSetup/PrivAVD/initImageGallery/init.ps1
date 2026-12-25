& (Join-Path $PSScriptRoot (Join-Path '..' 'Rename-EnvNames.ps1')) -Check   # stops on pre-2026-12 setting names
# Load KEY=VALUE pairs from the shared parent .env as process environment variables.
Get-Content (Join-Path $PSScriptRoot (Join-Path '..' '.env')) | ForEach-Object {
    if ($_ -match '^\s*([^#=][^=]*)=(.*)$') {
        Set-Item -Path "Env:$($Matches[1].Trim())" -Value $Matches[2].Trim()
    }
}

if ([string]::IsNullOrWhiteSpace($env:TF_VAR_PAW_LOCATION)) {
    throw "TF_VAR_PAW_LOCATION is required in .env."
}

$terraformDirectory = $PSScriptRoot
Push-Location $terraformDirectory
try {
    terraform init @(& (Join-Path $PSScriptRoot "..\tfBackend.ps1") -Key "privavd-gallery-${env:TF_VAR_IMAGE_GALLERY_NAME}.tfstate")
    if ($LASTEXITCODE -ne 0) { throw "terraform init failed with exit code $LASTEXITCODE." }

    # Resources can already exist from a previous manual/ps1 run - import any that aren't tracked in state yet instead of letting `apply` fail with "already exists". Safe to re-run.
    # Winget-Repo was removed; nothing uses this account.
    # $packageHashBytes = [System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes("$env:TF_VAR_SUBSCRIPTION_ID/$env:TF_VAR_IMAGE_GALLERY_NAME"))
    # $packageHash = -join ($packageHashBytes | ForEach-Object { $_.ToString('x2') })
    # $packageAccountName = "pawpkg$($packageHash.Substring(0, 18))"
    $resourceGroupId = "/subscriptions/$env:TF_VAR_SUBSCRIPTION_ID/resourceGroups/$env:TF_VAR_IMAGE_GALLERY_NAME"
    $galleryId = "$resourceGroupId/providers/Microsoft.Compute/galleries/$env:TF_VAR_IMAGE_GALLERY_NAME"
    $resources = @{
        "azurerm_resource_group.paw_image" = $resourceGroupId
        # "azurerm_storage_account.packages" = "$resourceGroupId/providers/Microsoft.Storage/storageAccounts/$packageAccountName"
        "azurerm_shared_image_gallery.paw" = $galleryId
        "azurerm_shared_image.paw"         = "$galleryId/images/$env:TF_VAR_IMAGE_NAME"
    }

    $state = terraform state list
    # Without this, apply would delete the old package account.
    if ($state -contains 'azurerm_storage_account.packages') {
        terraform state rm azurerm_storage_account.packages
        if ($LASTEXITCODE -ne 0) { throw "terraform state rm failed with exit code $LASTEXITCODE." }
    }
    foreach ($address in $resources.Keys) {
        if (-not ($state | Select-String ([regex]::Escape($address)))) {
            # Ignore failures here - on first-ever run these resources don't
            # exist in Azure yet either, so `apply` will create them instead.
            terraform import $address $resources[$address] 2>$null
        }
    }

    terraform apply
    if ($LASTEXITCODE -ne 0) { throw "terraform apply failed with exit code $LASTEXITCODE." }
}
finally {
    Pop-Location
}
