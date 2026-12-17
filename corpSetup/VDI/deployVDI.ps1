<#
.SYNOPSIS
Plan and apply the VDI (shared employee desktop on Azure Virtual Desktop).

.DESCRIPTION
Reads corpSetup\VDI\.env (see .env.example), keeps Terraform state in Azure
storage (same TF_STATE_* settings as PrivAVD, blob vdi.tfstate, one workspace
per resource group) and deploys into <TF_VAR_HOST_POOL_NAME>-rg.

.PARAMETER PlanOnly
deployVDI.ps1 -PlanOnly
Show the Terraform plan without applying it.
#>
param(
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'

$scriptDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $scriptDirectory '.env'
if (-not (Test-Path -LiteralPath $envFile)) {
    throw "Environment file was not found: $envFile (copy .env.example to .env and fill it in)."
}
foreach ($tool in 'terraform', 'az') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool was not found on PATH." }
}

Get-Content -LiteralPath $envFile | ForEach-Object {
    $line = $_.Trim()
    if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith('#')) { return }
    $idx = $line.IndexOf('=')
    if ($idx -lt 1) { return }
    [Environment]::SetEnvironmentVariable($line.Substring(0, $idx).Trim(), $line.Substring($idx + 1).Trim('"', "'"), 'Process')
}

function Get-Required([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if ([string]::IsNullOrWhiteSpace($value)) { throw "Required VDI setting '$Name' is missing from $envFile." }
    return $value
}

$subscriptionId = Get-Required 'TF_VAR_SUBSCRIPTION_ID'
$location = Get-Required 'TF_VAR_VDI_LOCATION'
$hostPoolName = Get-Required 'TF_VAR_HOST_POOL_NAME'
$null = Get-Required 'TF_VAR_VDI_GROUP'
$resourceGroup = "$hostPoolName-rg"
Write-Host "Deploying the VDI to resource group '$resourceGroup' in '$location'"

# --- Autoscale role (shared with the PAW, subscription scope) ---
# The scaling plan needs the AVD service to hold "Desktop Virtualization Power
# On Off Contributor" on the subscription. A PAW deploy normally created it
# already; it is not kept in this state so deleting the VDI never removes it.
$autoscaleRoleGuid = '40c5ff49-9181-41f8-ae61-143b0e78555e'
$avdAppId = '9cdead84-a844-4324-93f2-b2e6bb768d07'
$assignmentsJson = az role assignment list --subscription $subscriptionId --scope "/subscriptions/$subscriptionId" --role $autoscaleRoleGuid --query "[?scope=='/subscriptions/$subscriptionId'] | length(@)" -o tsv
if ($LASTEXITCODE -ne 0) {
    Write-Host "WARNING: could not check the autoscale role (az exit code $LASTEXITCODE); idle hosts may not shut down until it exists."
} elseif ([int]$assignmentsJson -ge 1) {
    Write-Host "Autoscale role: present."
} elseif (-not $PlanOnly) {
    Write-Host "Autoscale role: missing; granting it to the Azure Virtual Desktop service."
    $avdObjectId = az ad sp show --id $avdAppId --query id -o tsv
    if ($LASTEXITCODE -eq 0 -and $avdObjectId) {
        az role assignment create --assignee-object-id $avdObjectId --assignee-principal-type ServicePrincipal --role $autoscaleRoleGuid --scope "/subscriptions/$subscriptionId" -o none
    }
    if ($LASTEXITCODE -ne 0) { Write-Host "WARNING: could not grant the autoscale role; idle hosts will not shut down until it exists." }
} else {
    Write-Host "Autoscale role: missing (PlanOnly: not granting it)."
}

Push-Location $scriptDirectory
try {
    terraform init -input=false @(& (Join-Path (Join-Path (Split-Path -Parent $scriptDirectory) 'PrivAVD') 'tfBackend.ps1') -Key 'vdi.tfstate' -EnvFile $envFile)
    if ($LASTEXITCODE -ne 0) { throw "terraform init failed with exit code $LASTEXITCODE." }

    terraform workspace select $resourceGroup
    if ($LASTEXITCODE -ne 0) {
        terraform workspace new $resourceGroup
        if ($LASTEXITCODE -ne 0) { throw "Unable to select or create Terraform workspace '$resourceGroup'." }
    }

    # A resource group that exists while this workspace has no state means the
    # records were lost: stop rather than create a second copy over it.
    $stateList = @(terraform state list 2>$null | Where-Object { -not [string]::IsNullOrWhiteSpace("$_") })
    if ($stateList.Count -eq 0) {
        $exists = az group exists --subscription $subscriptionId --name $resourceGroup
        if ($LASTEXITCODE -eq 0 -and "$exists".Trim() -eq 'true') {
            throw "Resource group '$resourceGroup' exists but workspace '$resourceGroup' in vdi.tfstate has no records. Delete the group, or restore its state, before deploying."
        }
    }

    terraform validate
    if ($LASTEXITCODE -ne 0) { throw "terraform validate failed with exit code $LASTEXITCODE." }

    $planFile = Join-Path $scriptDirectory 'vdi.tfplan'
    terraform plan -input=false "-out=$planFile"
    if ($LASTEXITCODE -ne 0) { throw "terraform plan failed with exit code $LASTEXITCODE." }
    if ($PlanOnly) { return }

    terraform apply -input=false $planFile
    if ($LASTEXITCODE -ne 0) { throw "terraform apply failed with exit code $LASTEXITCODE." }

    # Local admin password to a file, never the screen (logs get pasted).
    try {
        $state = terraform state pull | Out-String | ConvertFrom-Json
        $pw = ($state.resources | Where-Object { $_.type -eq 'random_password' -and $_.name -eq 'local_administrator' }).instances[0].attributes.result
        $user = ($state.resources | Where-Object { $_.type -eq 'azurerm_windows_virtual_machine' }).instances[0].attributes.admin_username
        $credsDir = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'hermes_scratch'
        New-Item -ItemType Directory -Force -Path $credsDir | Out-Null
        $credsPath = Join-Path $credsDir "$hostPoolName-admin-creds.txt"
        @("VDI session host local administrator (workspace $resourceGroup):", "username: $user", "password: $pw") | Set-Content -Path $credsPath -Encoding ASCII
        Write-Host ''
        Write-Host 'DEPLOY COMPLETE' -ForegroundColor Green
        Write-Host "  Local admin credentials: $credsPath"
    } catch {
        Write-Host "WARNING: deploy applied, but writing the credentials file failed - $($_.Exception.Message)"
    }
}
finally {
    Pop-Location
}
