resource "azurerm_virtual_network" "vdi" {
  name                = "${var.HOST_POOL_NAME}-vnet"
  location            = azurerm_resource_group.vdi.location
  resource_group_name = azurerm_resource_group.vdi.name
  address_space       = [var.VIRTUAL_NETWORK_ADDRESS_SPACE]
  tags                = var.TAGS
}

# Outbound internet rides each session host's own static public IP
# (session_hosts.tf): new Azure subnets no longer get implicit outbound access.
resource "azurerm_subnet" "session_hosts" {
  name                            = "session-hosts"
  resource_group_name             = azurerm_resource_group.vdi.name
  virtual_network_name            = azurerm_virtual_network.vdi.name
  address_prefixes                = [var.SESSION_HOST_SUBNET_ADDRESS_PREFIX]
  default_outbound_access_enabled = false
}

# Full internet access out (Azure's default outbound rules). Nothing comes in
# from the internet: AVD connects in reverse through the agent, so the hosts
# need no inbound port; the explicit rule documents and pins that.
resource "azurerm_network_security_group" "session_hosts" {
  name                = "${var.HOST_POOL_NAME}-session-hosts-nsg"
  location            = azurerm_resource_group.vdi.location
  resource_group_name = azurerm_resource_group.vdi.name
  tags                = var.TAGS

  security_rule {
    name                       = "DenyInternetInbound"
    priority                   = 4000
    direction                  = "Inbound"
    access                     = "Deny"
    protocol                   = "*"
    source_port_range          = "*"
    destination_port_range     = "*"
    source_address_prefix      = "Internet"
    destination_address_prefix = "*"
  }
}

resource "azurerm_subnet_network_security_group_association" "session_hosts" {
  subnet_id                 = azurerm_subnet.session_hosts.id
  network_security_group_id = azurerm_network_security_group.session_hosts.id
}
