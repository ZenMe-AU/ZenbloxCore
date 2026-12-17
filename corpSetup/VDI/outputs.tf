output "vdi_resource_group" {
  description = "Resource group holding the VDI."
  value       = azurerm_resource_group.vdi.name
}

output "vdi_session_hosts" {
  description = "Session host VM names (their Intune device names)."
  value       = azurerm_windows_virtual_machine.session_host[*].name
}

output "vdi_intune_enroll" {
  description = "Whether the session hosts are enrolled in Intune."
  value       = var.INTUNE_ENROLL
}
