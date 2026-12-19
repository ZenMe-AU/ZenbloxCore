# Wiring of the PAW approved apps task (PAW_WINGET_AUTO_INSTALL) and the
# winget machine policies. Mocked providers, no Azure: from deployPaw run
#   terraform init -backend=false && terraform test
mock_provider "azurerm" {
  mock_data "azurerm_shared_image_version" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/gallery/providers/Microsoft.Compute/galleries/gallery/images/paw/versions/1.0.0"
    }
  }
  mock_data "azurerm_role_definition" {
    defaults = {
      id                 = "/subscriptions/00000000-0000-0000-0000-000000000001/providers/Microsoft.Authorization/roleDefinitions/1d18fff3-a72a-46b5-b4a9-0b38a3cd7e63"
      role_definition_id = "1d18fff3-a72a-46b5-b4a9-0b38a3cd7e63"
    }
  }
}

mock_provider "azuread" {
  mock_data "azuread_group" {
    defaults = {
      object_id = "00000000-0000-0000-0000-000000000004"
    }
  }
  mock_data "azuread_service_principal" {
    defaults = {
      object_id = "00000000-0000-0000-0000-000000000005"
    }
  }
}

mock_provider "random" {}

# The task's identity, known during plan so the assertions can read it.
override_resource {
  target          = azurerm_user_assigned_identity.session_host_apps
  override_during = plan
  values = {
    id           = "/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/paw-hp-rg/providers/Microsoft.ManagedIdentity/userAssignedIdentities/paw-hp-apps-reader"
    client_id    = "00000000-0000-0000-0000-0000000000c1"
    principal_id = "00000000-0000-0000-0000-0000000000a1"
  }
}

# Known only after a real apply; the DNS records for the host pool's private
# endpoint loop over it.
override_resource {
  target          = azurerm_private_endpoint.hostpool_connection
  override_during = plan
  values = {
    custom_dns_configs = [{ fqdn = "rdweb.wvd.microsoft.com", ip_addresses = ["10.0.0.5"] }]
  }
}

variables {
  SUBSCRIPTION_ID          = "00000000-0000-0000-0000-000000000001"
  PAW_LOCATION             = "southafricanorth"
  IMAGE_VERSION            = "1.0.0"
  SESSION_HOST_COUNT       = 1
  APPROVED_STORAGE_ACCOUNT = "erv99akprivstor"
  IMAGE_GALLERY_NAME       = "paw_gallery"
}

run "task_on_by_default" {
  command = plan

  assert {
    condition     = length(azurerm_user_assigned_identity.session_host_apps) == 1
    error_message = "One identity for all session hosts."
  }
  assert {
    condition     = alltrue([for vm in azurerm_windows_virtual_machine.session_host : vm.identity[0].type == "SystemAssigned, UserAssigned" && contains(vm.identity[0].identity_ids, azurerm_user_assigned_identity.session_host_apps[0].id)])
    error_message = "Every session host carries the task's identity next to its own."
  }
  assert {
    condition     = length(azurerm_virtual_machine_run_command.paw_apps) == 1
    error_message = "The paw-apps run command runs on every session host."
  }
  assert {
    condition = alltrue([for rc in azurerm_virtual_machine_run_command.paw_apps : alltrue([
      strcontains(rc.source[0].script, "$ZbAutoInstall = 'true'"),
      strcontains(rc.source[0].script, "$ZbWingetPolicy = 'true'"),
      strcontains(rc.source[0].script, "$ZbStorageAccount = 'erv99akprivstor'"),
      strcontains(rc.source[0].script, "$ZbClientId = '${azurerm_user_assigned_identity.session_host_apps[0].client_id}'"),
    ])])
    error_message = "The task is switched on with the storage account and the identity's client ID."
  }
  assert {
    condition     = output.paw_session_host_principal_id == azurerm_user_assigned_identity.session_host_apps[0].principal_id
    error_message = "The output carries the identity's principal ID for the Artifact Keeper .env."
  }
}

run "task_off" {
  command = plan

  variables {
    PAW_WINGET_AUTO_INSTALL = false
  }

  assert {
    condition     = length(azurerm_user_assigned_identity.session_host_apps) == 0 && output.paw_session_host_principal_id == ""
    error_message = "No identity and no output with the task off."
  }
  assert {
    condition     = alltrue([for vm in azurerm_windows_virtual_machine.session_host : vm.identity[0].type == "SystemAssigned"])
    error_message = "Session hosts keep only their own identity."
  }
  assert {
    condition     = length(azurerm_virtual_machine_run_command.paw_apps) == 1 && alltrue([for rc in azurerm_virtual_machine_run_command.paw_apps : strcontains(rc.source[0].script, "$ZbAutoInstall = 'false'") && strcontains(rc.source[0].script, "$ZbWingetPolicy = 'false'")])
    error_message = "The run command still runs, to remove the task and the winget policies."
  }
}

run "shortcut_alone_keeps_the_policies" {
  command = plan

  variables {
    PAW_WINGET_AUTO_INSTALL = false
    PAW_WINGET_SHORTCUT     = true
    APPROVED_SHARE_NAME     = "paw-approved"
  }

  assert {
    condition     = alltrue([for rc in azurerm_virtual_machine_run_command.paw_apps : strcontains(rc.source[0].script, "$ZbWingetPolicy = 'true'") && strcontains(rc.source[0].script, "$ZbAutoInstall = 'false'")])
    error_message = "The winget shortcut needs the policies even with the task off."
  }
}

run "no_artifact_keeper_no_task" {
  command = plan

  variables {
    APPROVED_STORAGE_ACCOUNT = ""
  }

  assert {
    condition     = length(azurerm_user_assigned_identity.session_host_apps) == 0 && length(azurerm_virtual_machine_run_command.paw_apps) == 0 && output.paw_session_host_principal_id == ""
    error_message = "Without the approved-files storage there is nothing to read."
  }
}
