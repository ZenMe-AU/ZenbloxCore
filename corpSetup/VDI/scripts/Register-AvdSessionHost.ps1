# Joins this session host to its AVD host pool: downloads Microsoft's AVD
# agent and boot loader and installs them with the registration token.
# Run by Terraform (avd-registration run command). Safe to re-run: a host that
# already has both is left alone.
param(
    [Parameter(Mandatory)] [string] $RegistrationToken
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Test-Installed([string] $DisplayName) {
    $paths = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
             'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
    return $null -ne (Get-ItemProperty $paths -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName -eq $DisplayName } | Select-Object -First 1)
}

function Install-AvdMsi([string] $Url, [string] $FileName, [string[]] $Properties) {
    $dir = Join-Path $env:ProgramData 'VDI\AvdRegistration'
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $path = Join-Path $dir $FileName
    for ($try = 1; $try -le 5; $try++) {
        try { Invoke-WebRequest -Uri $Url -UseBasicParsing -OutFile $path -TimeoutSec 300; break }
        catch { if ($try -eq 5) { throw }; Start-Sleep -Seconds (15 * $try) }
    }
    $sig = Get-AuthenticodeSignature -FilePath $path
    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Microsoft Corporation') {
        throw "AVD installer does not have a valid Microsoft signature: $path"
    }
    $arguments = @('/i', "`"$path`"", '/quiet', '/norestart') + $Properties
    $p = Start-Process -FilePath 'msiexec.exe' -ArgumentList $arguments -Wait -PassThru
    if ($p.ExitCode -notin @(0, 1641, 3010)) { throw "AVD installer failed with exit code $($p.ExitCode): $FileName" }
    Write-Output "Installed $FileName"
}

$agent = Test-Installed 'Remote Desktop Services Infrastructure Agent'
$bootLoader = Test-Installed 'Remote Desktop Agent Boot Loader'
if ($agent -and $bootLoader) { Write-Output 'The AVD agent and boot loader are already installed.'; return }

if (-not $agent) {
    Install-AvdMsi 'https://go.microsoft.com/fwlink/?linkid=2310011' 'Microsoft.RDInfra.RDAgent.Installer-x64.msi' @("REGISTRATIONTOKEN=$RegistrationToken")
}
if (-not $bootLoader) {
    Install-AvdMsi 'https://go.microsoft.com/fwlink/?linkid=2311028' 'Microsoft.RDInfra.RDAgentBootLoader.Installer-x64.msi' @()
}
