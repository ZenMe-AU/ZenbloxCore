variable "SUBSCRIPTION_ID" {
  description = "Azure subscription to deploy into."
  type        = string
}

variable "VDI_LOCATION" {
  description = "Azure region for every VDI resource, e.g. southafricanorth."
  type        = string
}

variable "HOST_POOL_NAME" {
  description = "VDI host pool name, e.g. erv19-vdi-hp. Also names the resource group (<name>-rg), network and session hosts (<name>-1). At most 13 characters: Windows computer names stop at 15."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9][A-Za-z0-9-]{0,12}$", var.HOST_POOL_NAME))
    error_message = "HOST_POOL_NAME: 1-13 letters, digits or '-' (the session host's computer name <name>-1 must fit in 15 characters)."
  }
}

variable "WORKSPACE_NAME" {
  description = "VDI workspace name (what users see in the Windows App)."
  type        = string
  default     = "vdi-workspace"
}

variable "VDI_GROUP" {
  description = "Existing Entra group whose members may use the VDI desktop (no PIM). Display name."
  type        = string
  default     = "VdiUsers"
}

variable "VM_SIZE" {
  description = "Size of each session host. The DSv4 family has quota in southafricanorth (shared with the PAWs); DSv5 has none."
  type        = string
  default     = "Standard_D2s_v4"
}

variable "SESSION_HOST_COUNT" {
  description = "Number of session hosts."
  type        = number
  default     = 1

  validation {
    condition     = var.SESSION_HOST_COUNT >= 1 && var.SESSION_HOST_COUNT <= 9
    error_message = "SESSION_HOST_COUNT must be 1-9."
  }
}

variable "MAX_SESSIONS_PER_HOST" {
  description = "Users that may share one session host."
  type        = number
  default     = 10
}

variable "ADMINISTRATOR_USERNAME" {
  description = "Local administrator account on each session host."
  type        = string
  default     = "avdadmin"
}

variable "IMAGE_OFFER" {
  description = "Microsoft's marketplace image (publisher MicrosoftWindowsDesktop): office-365 = Windows multi-session with Microsoft 365 apps; windows-11 = without."
  type        = string
  default     = "office-365"
}

variable "IMAGE_SKU" {
  description = "Marketplace image SKU, multi-session Windows 11 for AVD (e.g. win11-25h2-avd-m365 or win11-26h2-avd-m365, or win11-25h2-avd with IMAGE_OFFER windows-11). List: az vm image list-skus -l <region> -p MicrosoftWindowsDesktop -f office-365"
  type        = string
  default     = "win11-25h2-avd-m365"
}

variable "INTUNE_ENROLL" {
  description = "true (default) = each session host is enrolled in Intune when it joins Entra. Needs Intune automatic enrollment (Entra: Mobility (MDM and MAM) > Microsoft Intune > MDM user scope) and Intune licences for the users."
  type        = bool
  default     = true
}

variable "VIRTUAL_NETWORK_ADDRESS_SPACE" {
  description = "VDI network address space."
  type        = string
  default     = "10.249.0.0/16"
}

variable "SESSION_HOST_SUBNET_ADDRESS_PREFIX" {
  description = "Session host subnet."
  type        = string
  default     = "10.249.1.0/24"
}

variable "TIMEZONE" {
  description = "Scaling-plan timezone in Windows timezone format."
  type        = string
  default     = "South Africa Standard Time"
}

variable "TAGS" {
  description = "Tags on the resource group and its resources."
  type        = map(string)
  default = {
    workload = "vdi"
  }
}
