resource "random_password" "local_administrator" {
  length           = 32
  special          = true
  override_special = "!#%+,-.:=?@_"
}

# Egress for Entra join, Windows Update, and KMS activation rides a
# dedicated static public IP: the subnet has default outbound access
# disabled, so without this the NSG service-tag allow-list has no SNAT
# path and public Microsoft endpoints time out. Inbound stays blocked
# by the NSG DenyAllInbound rule.
resource "azurerm_public_ip" "session_host" {
  count               = var.SESSION_HOST_COUNT
  name                = "${var.HOST_POOL_NAME}-pip-${count.index + 1}"
  location            = azurerm_resource_group.avd.location
  resource_group_name = azurerm_resource_group.avd.name
  allocation_method   = "Static"
  sku                 = "Standard"
  tags                = var.TAGS
}

resource "azurerm_network_interface" "session_host" {
  count               = var.SESSION_HOST_COUNT
  name                = "${var.HOST_POOL_NAME}-nic-${count.index + 1}"
  location            = azurerm_resource_group.avd.location
  resource_group_name = azurerm_resource_group.avd.name
  tags                = var.TAGS

  ip_configuration {
    name                          = "internal"
    subnet_id                     = azurerm_subnet.session_hosts.id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.session_host[count.index].id
  }
}

resource "azurerm_windows_virtual_machine" "session_host" {
  count                 = var.SESSION_HOST_COUNT
  name                  = "${var.HOST_POOL_NAME}-${count.index + 1}"
  computer_name         = "${var.HOST_POOL_NAME}-${count.index + 1}"
  location              = azurerm_resource_group.avd.location
  resource_group_name   = azurerm_resource_group.avd.name
  size                  = var.VM_SIZE
  admin_username        = var.ADMINISTRATOR_USERNAME
  admin_password        = random_password.local_administrator.result
  network_interface_ids = [azurerm_network_interface.session_host[count.index].id]
  license_type          = "Windows_Client"
  secure_boot_enabled   = true
  vtpm_enabled          = true
  tags                  = var.TAGS

  source_image_id = data.azurerm_shared_image_version.paw.id

  os_disk {
    name                 = "${var.HOST_POOL_NAME}-${count.index + 1}-os"
    caching              = "ReadWrite"
    storage_account_type = "StandardSSD_LRS"
  }

  # System-assigned: Entra sign-in. User-assigned (PAW_WINGET_AUTO_INSTALL):
  # the PAW approved apps task reads the app list with it (below).
  identity {
    type         = local.apps_task_on ? "SystemAssigned, UserAssigned" : "SystemAssigned"
    identity_ids = local.apps_task_on ? [azurerm_user_assigned_identity.session_host_apps[0].id] : null
  }
}

resource "azurerm_virtual_machine_extension" "entra_login" {
  count                      = var.SESSION_HOST_COUNT
  name                       = "AADLoginForWindows"
  virtual_machine_id         = azurerm_windows_virtual_machine.session_host[count.index].id
  publisher                  = "Microsoft.Azure.ActiveDirectory"
  type                       = "AADLoginForWindows"
  type_handler_version       = "2.2"
  auto_upgrade_minor_version = true
}

resource "azurerm_virtual_machine_extension" "avd_register" {
  count                      = var.SESSION_HOST_COUNT
  name                       = "avd-registration"
  virtual_machine_id         = azurerm_windows_virtual_machine.session_host[count.index].id
  publisher                  = "Microsoft.Compute"
  type                       = "CustomScriptExtension"
  type_handler_version       = "1.10"
  auto_upgrade_minor_version = true

  protected_settings = jsonencode({
    commandToExecute = "powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\PAW\\AvdRegistration\\register-avd-session-host.ps1 -RegistrationTokenBase64 ${base64encode(azurerm_virtual_desktop_host_pool_registration_info.pooled.token)}"
  })

  depends_on = [
    azurerm_virtual_machine_extension.entra_login,
    # azurerm_firewall_policy_rule_collection_group.avd_egress,
    # azurerm_subnet_route_table_association.session_hosts
  ]
}

# Artifact Keeper trust (optional): marks the AK private blob host as a Local
# Intranet site, machine-wide, so unattended winget installs from it are not
# held by the Internet-zone security prompt. See
# scripts/Set-ArtifactKeeperTrust.ps1 and ZbArtifactKeeper
# docs/PAW-INTEGRATION.md.
resource "azurerm_virtual_machine_run_command" "artifact_keeper_trust" {
  count              = var.APPROVED_STORAGE_ACCOUNT == "" ? 0 : var.SESSION_HOST_COUNT
  name               = "artifact-keeper-trust"
  location           = azurerm_resource_group.avd.location
  virtual_machine_id = azurerm_windows_virtual_machine.session_host[count.index].id

  source {
    script = file("${path.module}/scripts/Set-ArtifactKeeperTrust.ps1")
  }

  parameter {
    name  = "BlobHost"
    value = local.approved_blob_host
  }

  depends_on = [azurerm_virtual_machine_extension.avd_register]
}

# Artifact Keeper read-only file share (optional): cloud Kerberos ticket
# retrieval, so users map the share with their Entra account (no password
# prompt), plus Local Intranet trust for the share's file host. Separate from
# the blob trust above so stacks without the share see no change. See
# scripts/Enable-ArtifactKeeperFileShare.ps1 and ZbArtifactKeeper
# docs/PAW-INTEGRATION.md. The Kerberos setting applies after a restart.
resource "azurerm_virtual_machine_run_command" "artifact_keeper_file_share" {
  count              = local.approved_share_on ? var.SESSION_HOST_COUNT : 0
  name               = "artifact-keeper-file-share"
  location           = azurerm_resource_group.avd.location
  virtual_machine_id = azurerm_windows_virtual_machine.session_host[count.index].id

  source {
    script = file("${path.module}/scripts/Enable-ArtifactKeeperFileShare.ps1")
  }

  parameter {
    name  = "FileHost"
    value = local.approved_file_host
  }

  # One run command at a time per VM.
  depends_on = [azurerm_virtual_machine_run_command.artifact_keeper_trust]
}

# Clipboard direction (CLIPBOARD_MODE) and phone/camera (MTP/PTP) blocking are
# session-host policies: the host pool RDP properties (avd.tf) only switch
# redirection on or off. The same script sets the session time limits
# (SESSION_IDLE_MINUTES, SESSION_DISCONNECTED_MINUTES) that let an unused
# session host shut down. See scripts/Set-PawRedirectionPolicy.ps1. Takes
# effect after the session host's next restart.
resource "azurerm_virtual_machine_run_command" "redirection_policy" {
  count              = var.SESSION_HOST_COUNT
  name               = "paw-redirection-policy"
  location           = azurerm_resource_group.avd.location
  virtual_machine_id = azurerm_windows_virtual_machine.session_host[count.index].id

  source {
    script = file("${path.module}/scripts/Set-PawRedirectionPolicy.ps1")
  }

  parameter {
    name  = "ClipboardMode"
    value = var.CLIPBOARD_MODE
  }

  parameter {
    name  = "IdleMinutes"
    value = tostring(var.SESSION_IDLE_MINUTES)
  }

  parameter {
    name  = "DisconnectedMinutes"
    value = tostring(var.SESSION_DISCONNECTED_MINUTES)
  }

  # One run command at a time per VM.
  depends_on = [
    azurerm_virtual_machine_extension.avd_register,
    azurerm_virtual_machine_run_command.artifact_keeper_trust,
    azurerm_virtual_machine_run_command.artifact_keeper_file_share,
  ]
}

# Desktop tools (optional, with the Artifact Keeper file share). Nothing runs
# at sign-in: shortcuts on the public desktop let each user, when they choose
# and without admin rights, open the share (APPROVED_SHARE_DRIVE_LETTER),
# install the developer tools listed in Installers/paw-user-tools.json
# (PAW_DEV_TOOLS_SHORTCUT), and install the winget packages in Manifests/
# (PAW_WINGET_SHORTCUT, which also allows winget local manifests and treats
# .exe/.msi as low-risk file types). See
# scripts/Install-PawDesktopTools.ps1 and scripts/paw-desktop/. The user
# scripts travel inside the run command as base64 text, defined above the
# installer. The resource and run command keep their first name (paw-signin):
# renaming would delete and recreate the run command in the same apply as the
# other run commands on the VM, and Azure runs one at a time.
locals {
  approved_blob_host = "${var.APPROVED_STORAGE_ACCOUNT}.blob.core.windows.net"
  approved_file_host = "${var.APPROVED_STORAGE_ACCOUNT}.file.core.windows.net"
  approved_share_on  = var.APPROVED_SHARE_NAME != ""
  paw_desktop_files  = ["PawShare.ps1", "Install-PawUserTools.ps1", "Install-PawDeveloperTools.ps1", "Install-PawWingetApps.ps1", "Open-PawShare.ps1"]
  apps_task_on       = var.APPROVED_STORAGE_ACCOUNT != "" && var.PAW_WINGET_AUTO_INSTALL
}

resource "azurerm_virtual_machine_run_command" "paw_signin" {
  count              = local.approved_share_on ? var.SESSION_HOST_COUNT : 0
  name               = "paw-signin"
  location           = azurerm_resource_group.avd.location
  virtual_machine_id = azurerm_windows_virtual_machine.session_host[count.index].id

  source {
    script = join("\n", [
      "$ZbShareRoot = '\\\\${local.approved_file_host}\\${var.APPROVED_SHARE_NAME}'",
      "$ZbDriveLetter = '${var.APPROVED_SHARE_DRIVE_LETTER}'",
      "$ZbUserTools = '${var.PAW_DEV_TOOLS_SHORTCUT}'",
      "$ZbWingetApps = '${var.PAW_WINGET_SHORTCUT}'",
      "$ZbFiles = @{ ${join("; ", [for f in local.paw_desktop_files : "'${f}' = '${filebase64("${path.module}/scripts/paw-desktop/${f}")}'"])} }",
      file("${path.module}/scripts/Install-PawDesktopTools.ps1"),
    ])
  }

  # One run command at a time per VM.
  depends_on = [azurerm_virtual_machine_run_command.redirection_policy]
}

# PAW approved apps (PAW_WINGET_AUTO_INSTALL, default on with
# APPROVED_STORAGE_ACCOUNT): a task on every session host (SYSTEM, 5 minutes
# after start-up and every 4 hours) installs the Required apps from the
# Artifact Keeper app list (Apps/apps.json in the approved-files storage) and
# updates the apps the PC already has to the newest approved version.
# Available apps stay on the shelf; an open app waits for the next run; the PC
# is never restarted. See scripts/Install-PawAppsTask.ps1 and
# scripts/paw-apps/Update-PawApps.ps1 (tests next to it), and ZbArtifactKeeper
# docs/PAW-INTEGRATION.md.
#
# The task reads the storage as this identity, one for all session hosts so it
# survives re-creating them. The Artifact Keeper deployment lets it read the
# approved files: its .env TF_VAR_PAW_SESSION_HOST_PRINCIPAL_ID = the output
# paw_session_host_principal_id. A direct role assignment rather than a group:
# Azure caches managed identity tokens for up to 24 hours, so a group change
# could take that long to reach a session host.
resource "azurerm_user_assigned_identity" "session_host_apps" {
  count               = local.apps_task_on ? 1 : 0
  name                = "${var.HOST_POOL_NAME}-apps-reader"
  location            = azurerm_resource_group.avd.location
  resource_group_name = azurerm_resource_group.avd.name
  tags                = var.TAGS
}

# Runs whenever APPROVED_STORAGE_ACCOUNT is set, also with the task off: it
# owns the winget machine policies (local manifests, .exe/.msi low-risk) that
# the task and the winget shortcut (PAW_WINGET_SHORTCUT) need, and removes the
# task when PAW_WINGET_AUTO_INSTALL is switched off. The task script travels
# inside the run command as base64 text, like the desktop tools above.
resource "azurerm_virtual_machine_run_command" "paw_apps" {
  count              = var.APPROVED_STORAGE_ACCOUNT == "" ? 0 : var.SESSION_HOST_COUNT
  name               = "paw-apps"
  location           = azurerm_resource_group.avd.location
  virtual_machine_id = azurerm_windows_virtual_machine.session_host[count.index].id

  source {
    script = join("\n", [
      "$ZbAutoInstall = '${local.apps_task_on}'",
      "$ZbWingetPolicy = '${local.apps_task_on || var.PAW_WINGET_SHORTCUT}'",
      "$ZbStorageAccount = '${var.APPROVED_STORAGE_ACCOUNT}'",
      "$ZbClientId = '${local.apps_task_on ? azurerm_user_assigned_identity.session_host_apps[0].client_id : ""}'",
      "$ZbTaskScript = '${filebase64("${path.module}/scripts/paw-apps/Update-PawApps.ps1")}'",
      file("${path.module}/scripts/Install-PawAppsTask.ps1"),
    ])
  }

  # One run command at a time per VM.
  depends_on = [
    azurerm_virtual_machine_run_command.redirection_policy,
    azurerm_virtual_machine_run_command.paw_signin,
  ]
}
