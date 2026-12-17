# The group itself is managed outside this module; this module only grants it access.
data "azuread_group" "vdi_users" {
  display_name = var.VDI_GROUP
}

resource "azurerm_resource_group" "vdi" {
  name     = "${var.HOST_POOL_NAME}-rg"
  location = var.VDI_LOCATION
  tags     = var.TAGS
}

resource "azurerm_virtual_desktop_host_pool" "pooled" {
  name                     = var.HOST_POOL_NAME
  location                 = azurerm_resource_group.vdi.location
  resource_group_name      = azurerm_resource_group.vdi.name
  type                     = "Pooled"
  preferred_app_group_type = "Desktop"
  maximum_sessions_allowed = var.MAX_SESSIONS_PER_HOST
  load_balancer_type       = "BreadthFirst"
  start_vm_on_connect      = true
  validate_environment     = false
  # Entra-joined hosts with Entra single sign-on. Clipboard and printers on,
  # like an office PC; local drives off. Intune policies manage the rest.
  custom_rdp_properties = "targetisaadjoined:i:1;enablerdsaadauth:i:1;redirectclipboard:i:1;redirectprinters:i:1;drivestoredirect:s:;"
  tags                  = var.TAGS
}

resource "azurerm_virtual_desktop_workspace" "workspace" {
  name                = var.WORKSPACE_NAME
  location            = azurerm_resource_group.vdi.location
  resource_group_name = azurerm_resource_group.vdi.name
  friendly_name       = "Company Desktop"
  description         = "Shared employee desktop (VDI)."
  tags                = var.TAGS
}

resource "azurerm_virtual_desktop_application_group" "desktop" {
  name                         = "${var.HOST_POOL_NAME}-Desktop"
  location                     = azurerm_resource_group.vdi.location
  resource_group_name          = azurerm_resource_group.vdi.name
  default_desktop_display_name = "Company Desktop"
  type                         = "Desktop"
  host_pool_id                 = azurerm_virtual_desktop_host_pool.pooled.id
  friendly_name                = "Company Desktop"
  description                  = "Desktop application group for the pooled VDI host pool."
  tags                         = var.TAGS
}

resource "azurerm_virtual_desktop_workspace_application_group_association" "desktop" {
  workspace_id         = azurerm_virtual_desktop_workspace.workspace.id
  application_group_id = azurerm_virtual_desktop_application_group.desktop.id
}

resource "azurerm_virtual_desktop_host_pool_registration_info" "pooled" {
  hostpool_id     = azurerm_virtual_desktop_host_pool.pooled.id
  expiration_date = timeadd(timestamp(), "24h")
}

# Deallocates idle hosts; Start VM on Connect starts one for a user. The
# "Desktop Virtualization Power On Off Contributor" role the AVD service needs
# for this sits at subscription scope and is shared with the PAW, so
# deployVDI.ps1 checks it rather than this state owning it (deleting the VDI
# must not take it from the PAW).
resource "azurerm_virtual_desktop_scaling_plan" "pooled" {
  name                = "${var.HOST_POOL_NAME}-scaling"
  location            = azurerm_resource_group.vdi.location
  resource_group_name = azurerm_resource_group.vdi.name
  time_zone           = var.TIMEZONE
  description         = "Deallocates VDI session hosts with no sessions; Start VM on Connect starts them for users."
  tags                = var.TAGS

  schedule {
    name                                 = "daily"
    days_of_week                         = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    ramp_up_start_time                   = "00:00"
    ramp_up_load_balancing_algorithm     = "BreadthFirst"
    ramp_up_minimum_hosts_percent        = 0
    ramp_up_capacity_threshold_percent   = 1
    peak_start_time                      = "00:15"
    peak_load_balancing_algorithm        = "BreadthFirst"
    ramp_down_start_time                 = "00:30"
    ramp_down_load_balancing_algorithm   = "DepthFirst"
    ramp_down_capacity_threshold_percent = 50
    ramp_down_minimum_hosts_percent      = 0
    ramp_down_force_logoff_users         = false
    ramp_down_stop_hosts_when            = "ZeroActiveSessions"
    ramp_down_wait_time_minutes          = 30
    ramp_down_notification_message       = "This desktop is shutting down because nobody is using it."
    off_peak_start_time                  = "23:45"
    off_peak_load_balancing_algorithm    = "DepthFirst"
  }
}

resource "azurerm_virtual_desktop_scaling_plan_host_pool_association" "pooled" {
  scaling_plan_id = azurerm_virtual_desktop_scaling_plan.pooled.id
  host_pool_id    = azurerm_virtual_desktop_host_pool.pooled.id
  enabled         = true
}

# Members may open the desktop (no PIM: an everyday desktop) ...
resource "azurerm_role_assignment" "vdi_desktop_user" {
  scope                = azurerm_virtual_desktop_application_group.desktop.id
  role_definition_name = "Desktop Virtualization User"
  principal_id         = data.azuread_group.vdi_users.object_id
}

# ... and sign in to the Entra-joined session hosts (not as administrators).
resource "azurerm_role_assignment" "vdi_vm_login" {
  scope                = azurerm_resource_group.vdi.id
  role_definition_name = "Virtual Machine User Login"
  principal_id         = data.azuread_group.vdi_users.object_id
}
