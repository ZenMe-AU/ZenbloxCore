resource "random_password" "local_administrator" {
  length           = 32
  special          = true
  override_special = "!#%+,-.:=?@_"
}

resource "azurerm_public_ip" "session_host" {
  count               = var.SESSION_HOST_COUNT
  name                = "${var.HOST_POOL_NAME}-pip-${count.index + 1}"
  location            = azurerm_resource_group.vdi.location
  resource_group_name = azurerm_resource_group.vdi.name
  allocation_method   = "Static"
  sku                 = "Standard"
  tags                = var.TAGS
}

resource "azurerm_network_interface" "session_host" {
  count               = var.SESSION_HOST_COUNT
  name                = "${var.HOST_POOL_NAME}-nic-${count.index + 1}"
  location            = azurerm_resource_group.vdi.location
  resource_group_name = azurerm_resource_group.vdi.name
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
  location              = azurerm_resource_group.vdi.location
  resource_group_name   = azurerm_resource_group.vdi.name
  size                  = var.VM_SIZE
  admin_username        = var.ADMINISTRATOR_USERNAME
  admin_password        = random_password.local_administrator.result
  network_interface_ids = [azurerm_network_interface.session_host[count.index].id]
  license_type          = "Windows_Client"
  secure_boot_enabled   = true
  vtpm_enabled          = true
  tags                  = var.TAGS

  # Microsoft's stock multi-session image; Intune installs and configures the rest.
  source_image_reference {
    publisher = "MicrosoftWindowsDesktop"
    offer     = var.IMAGE_OFFER
    sku       = var.IMAGE_SKU
    version   = "latest"
  }

  os_disk {
    name                 = "${var.HOST_POOL_NAME}-${count.index + 1}-os"
    caching              = "ReadWrite"
    storage_account_type = "StandardSSD_LRS"
  }

  identity {
    type = "SystemAssigned"
  }

  depends_on = [azurerm_subnet_network_security_group_association.session_hosts]
}

# Entra join; with INTUNE_ENROLL the same step enrolls the host in Intune
# (mdmId = Microsoft Intune's fixed application ID).
resource "azurerm_virtual_machine_extension" "entra_login" {
  count                      = var.SESSION_HOST_COUNT
  name                       = "AADLoginForWindows"
  virtual_machine_id         = azurerm_windows_virtual_machine.session_host[count.index].id
  publisher                  = "Microsoft.Azure.ActiveDirectory"
  type                       = "AADLoginForWindows"
  type_handler_version       = "2.2"
  auto_upgrade_minor_version = true
  settings                   = var.INTUNE_ENROLL ? jsonencode({ mdmId = "0000000a-0000-0000-c000-000000000000" }) : null
}

# Joins the host pool: downloads Microsoft's AVD agent and boot loader (the
# stock image has neither) and installs them with the registration token.
# Does nothing on a host that already has both.
resource "azurerm_virtual_machine_run_command" "avd_register" {
  count              = var.SESSION_HOST_COUNT
  name               = "avd-registration"
  location           = azurerm_resource_group.vdi.location
  virtual_machine_id = azurerm_windows_virtual_machine.session_host[count.index].id
  tags               = var.TAGS

  source {
    script = file("${path.module}/scripts/Register-AvdSessionHost.ps1")
  }

  protected_parameter {
    name  = "RegistrationToken"
    value = azurerm_virtual_desktop_host_pool_registration_info.pooled.token
  }

  depends_on = [azurerm_virtual_machine_extension.entra_login]
}
