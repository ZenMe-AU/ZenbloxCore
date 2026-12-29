mock_provider "azurerm" {}
mock_provider "random" {}
mock_provider "azuread" {
  mock_data "azuread_group" {
    defaults = {
      object_id = "00000000-0000-0000-0000-000000000011"
    }
  }
}

variables {
  SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000001"
  VDI_LOCATION    = "southafricanorth"
  HOST_POOL_NAME  = "erv99-vdi-hp"
  VDI_GROUP       = "PrivilegedAccounts"
}

run "intune_enrollment_on_by_default" {
  command = plan

  assert {
    condition     = jsondecode(azurerm_virtual_machine_extension.entra_login[0].settings).mdmId == "0000000a-0000-0000-c000-000000000000"
    error_message = "Session hosts must be enrolled in Intune at Entra join (mdmId)."
  }
}

run "intune_enrollment_off" {
  command = plan
  variables {
    INTUNE_ENROLL = false
  }

  assert {
    condition     = azurerm_virtual_machine_extension.entra_login[0].settings == null
    error_message = "INTUNE_ENROLL=false must only Entra-join."
  }
}

run "stock_image_and_names" {
  command = plan

  assert {
    condition = (
      azurerm_windows_virtual_machine.session_host[0].source_image_reference[0].publisher == "MicrosoftWindowsDesktop" &&
      azurerm_windows_virtual_machine.session_host[0].source_image_reference[0].sku == "win11-25h2-avd-m365" &&
      azurerm_windows_virtual_machine.session_host[0].computer_name == "erv99-vdi-hp-1" &&
      azurerm_resource_group.vdi.name == "erv99-vdi-hp-rg"
    )
    error_message = "Stock multi-session image and <pool>-1 / <pool>-rg names expected."
  }
}

run "group_gets_desktop_and_login_not_admin" {
  command = plan

  assert {
    condition = (
      azurerm_role_assignment.vdi_desktop_user.role_definition_name == "Desktop Virtualization User" &&
      azurerm_role_assignment.vdi_desktop_user.principal_id == "00000000-0000-0000-0000-000000000011" &&
      azurerm_role_assignment.vdi_vm_login.role_definition_name == "Virtual Machine User Login"
    )
    error_message = "The VDI group must get the desktop and user (not admin) login."
  }
}

run "internet_out_nothing_in" {
  command = plan

  assert {
    condition = (
      length(azurerm_public_ip.session_host) == 1 &&
      one([for r in azurerm_network_security_group.session_hosts.security_rule : r if r.direction == "Inbound"]).access == "Deny" &&
      length([for r in azurerm_network_security_group.session_hosts.security_rule : r if r.direction == "Outbound"]) == 0
    )
    error_message = "Outbound must be open (no outbound deny rules), inbound from the internet denied."
  }
}

run "host_pool_name_fits_computer_name" {
  command = plan
  variables {
    HOST_POOL_NAME = "erv99-vdi-hostpool"
  }
  expect_failures = [var.HOST_POOL_NAME]
}
