# Enforces clipboard direction and phone/camera blocking on the session host
# (deployPaw CLIPBOARD_MODE). The host pool RDP properties (avd.tf) only switch
# redirection on or off; these session-host policies decide what crosses:
#
# 1. Clipboard DIRECTION (Microsoft: "Configure the clipboard transfer
#    direction in Azure Virtual Desktop"):
#      SCClipLevel = session host -> user's device  (0 = blocked)
#      CSClipLevel = user's device -> session host  (1 = plain text only)
#    Modes:
#      paste-in : plain text can be pasted INTO the PAW, nothing copied out
#      two-way  : no direction policy (both values removed) - testing only
#      off      : both directions blocked (avd.tf also sets redirectclipboard:i:0)
# 2. Phones and cameras (MTP/PTP "supported Plug and Play devices") are
#    redirected by default; fDisablePNPRedir = 1 blocks them in every mode.
# 3. Session time limits (deployPaw SESSION_IDLE_MINUTES, SESSION_DISCONNECTED_MINUTES):
#      MaxIdleTime          = a session left connected but idle this long is
#                             disconnected
#      MaxDisconnectionTime = a disconnected session is signed out after this
#                             long (anything unsaved in it is lost)
#    0 = no limit (value removed). Closing Windows App only disconnects, and
#    the scaling plan never stops a host that still holds a disconnected
#    session (erv14, 2026-11-28: one disconnected session kept the VM running
#    for 35 hours); once the session is signed out, the host is deallocated
#    within minutes. fResetBroken = 0 keeps idle -> disconnect (1 would sign
#    idle sessions out straight away).
#
# The values live under HKLM\SOFTWARE\Policies\Microsoft\Windows NT\Terminal
# Services, which already holds other policy values (e.g. KeepAlive). The key
# is created only when missing: New-Item -Force on an EXISTING registry key
# wipes its values and subkeys (verified 2026-11-24).
#
# Run by deployPaw (azurerm_virtual_machine_run_command "paw-redirection-policy"). Idempotent.
# Microsoft: restart the session host for these settings to take effect (the
# scaling plan's stop/start counts as a restart).
param(
    [Parameter(Mandatory)] [ValidateSet('paste-in', 'two-way', 'off')] [string] $ClipboardMode,
    [ValidateRange(0, 10080)] [int] $IdleMinutes = 0,
    [ValidateRange(0, 10080)] [int] $DisconnectedMinutes = 0
)

$ErrorActionPreference = 'Stop'
$key = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services'

function Set-DwordValue {
    param([string] $Path, [string] $Name, [int] $Value)
    if (-not (Test-Path -Path $Path)) { New-Item -Path $Path -Force | Out-Null }
    New-ItemProperty -Path $Path -Name $Name -Value $Value -PropertyType DWord -Force | Out-Null
}

switch ($ClipboardMode) {
    'paste-in' {
        Set-DwordValue -Path $key -Name 'SCClipLevel' -Value 0
        Set-DwordValue -Path $key -Name 'CSClipLevel' -Value 1
    }
    'off' {
        Set-DwordValue -Path $key -Name 'SCClipLevel' -Value 0
        Set-DwordValue -Path $key -Name 'CSClipLevel' -Value 0
    }
    'two-way' {
        foreach ($name in 'SCClipLevel', 'CSClipLevel') {
            if ($null -ne (Get-ItemProperty -Path $key -Name $name -ErrorAction SilentlyContinue)) {
                Remove-ItemProperty -Path $key -Name $name
            }
        }
    }
}

Set-DwordValue -Path $key -Name 'fDisablePNPRedir' -Value 1

# Session time limits, stored in milliseconds; 0 = no limit.
foreach ($limit in @(@('MaxIdleTime', $IdleMinutes), @('MaxDisconnectionTime', $DisconnectedMinutes))) {
    $name, $minutes = $limit
    if ($minutes -gt 0) { Set-DwordValue -Path $key -Name $name -Value ($minutes * 60000) }
    elseif ($null -ne (Get-ItemProperty -Path $key -Name $name -ErrorAction SilentlyContinue)) { Remove-ItemProperty -Path $key -Name $name }
}
if ($IdleMinutes -gt 0) { Set-DwordValue -Path $key -Name 'fResetBroken' -Value 0 }

$now = Get-ItemProperty -Path $key
$idle = if ($IdleMinutes -gt 0) { "$IdleMinutes min" } else { 'none' }
$disc = if ($DisconnectedMinutes -gt 0) { "$DisconnectedMinutes min" } else { 'none' }
Write-Output ("Clipboard '{0}': SCClipLevel={1} CSClipLevel={2}; phones/cameras blocked: fDisablePNPRedir={3}; idle -> disconnect: {4}; disconnected -> sign-out: {5}. Applies after the next restart." -f $ClipboardMode, $now.SCClipLevel, $now.CSClipLevel, $now.fDisablePNPRedir, $idle, $disc)
