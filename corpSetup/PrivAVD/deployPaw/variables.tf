variable "SUBSCRIPTION_ID" {
  description = "Azure subscription that contains the AVD deployment."
  type        = string
}

variable "PAW_LOCATION" {
  description = "Azure region for the AVD resources."
  type        = string
}

variable "VIRTUAL_NETWORK_ADDRESS_SPACE" {
  description = "Address space for the isolated AVD virtual network."
  type        = string
  default     = "10.250.0.0/16"
}

variable "FIREWALL_SUBNET_ADDRESS_PREFIX" {
  description = "Address prefix for AzureFirewallSubnet. Must be /26 or larger."
  type        = string
  default     = "10.250.0.0/26"
}

variable "SESSION_HOST_SUBNET_ADDRESS_PREFIX" {
  description = "Address prefix for the isolated AVD session-host subnet."
  type        = string
  default     = "10.250.1.0/24"
}

variable "IMAGE_GALLERY_NAME" {
  description = "Name used for both the existing Azure Compute Gallery resource group and gallery."
  type        = string
  default     = "paw-gallery"
}

variable "IMAGE_NAME" {
  description = "Existing gallery image definition name."
  type        = string
  default     = "PrivilegedWorkstation"
}

variable "IMAGE_VERSION" {
  description = "Exact gallery image version published by build.ps1, for example 1.0.1720000000."
  type        = string
}

variable "HOST_POOL_NAME" {
  description = "Azure Virtual Desktop host pool name."
  type        = string
  default     = "paw"
}

variable "WORKSPACE_NAME" {
  description = "Azure Virtual Desktop workspace name."
  type        = string
  default     = "privavd-workspace"
}

variable "APPLICATION_GROUP_NAME" {
  description = "Azure Virtual Desktop desktop application group name."
  type        = string
  default     = "privavd-desktop"
}

variable "VM_SIZE" {
  description = "Size of each pooled session host."
  type        = string
  default     = "Standard_D4s_v4"
}

variable "SESSION_HOST_COUNT" {
  description = "Number of session hosts. This PAW deployment is restricted to one host."
  type        = number
  default     = 1

  validation {
    condition     = var.SESSION_HOST_COUNT == 1
    error_message = "SESSION_HOST_COUNT must be exactly one for this PAW deployment."
  }
}

variable "ADMINISTRATOR_USERNAME" {
  description = "Local administrator account created on each session host."
  type        = string
  default     = "avdadmin"
}

variable "TIMEZONE" {
  description = "Scaling-plan timezone in Windows timezone format."
  type        = string
  default     = "Eastern Standard Time"
}

variable "TAGS" {
  description = "Tags applied to the resource group and session hosts."
  type        = map(string)
  default = {
    workload = "privileged-access-workstation"
    managed  = "terraform"
  }
}

variable "PAW_GROUP" {
  description = "Entra ID group created for PAW sign-in access."
  type        = string
  default     = "PawUsers"
}

variable "ENABLE_PIM" {
  description = "Whether to create the eligible Desktop Virtualization User assignment."
  type        = bool
  default     = false
}

variable "PRIVATE_ENDPOINTS_SUBNET_ADDRESS_PREFIX" {
  description = "Address prefix for the private-endpoints subnet hosting the AVD connection private endpoint."
  type        = string
  default     = "10.250.2.0/26"
}

variable "PAW_BLOB_DNS_ZONE_ID" {
  description = "Existing privatelink.blob.core.windows.net zone already linked to this VNet. Empty = create one here (fresh deployments)."
  type        = string
  default     = ""
}

variable "APPROVED_STORAGE_ACCOUNT" {
  description = "Name of the approved-files storage account (ZbArtifactKeeper TF_VAR_APPROVED_STORAGE_ACCOUNT): Artifact Keeper's publish job writes to it, the PAW reads it through its private endpoints. Set = session hosts trust its blob host as a Local Intranet site. Empty = no Artifact Keeper integration."
  type        = string
  default     = ""

  validation {
    condition     = can(regex("^([a-z0-9]{3,24})?$", var.APPROVED_STORAGE_ACCOUNT))
    error_message = "APPROVED_STORAGE_ACCOUNT must be empty or a storage account name: 3-24 lowercase letters and digits (no .blob.core.windows.net)."
  }
}

variable "PAW_FILE_DNS_ZONE_ID" {
  description = "Existing privatelink.file.core.windows.net zone already linked to this VNet. Empty = create one here (fresh deployments)."
  type        = string
  default     = ""
}

variable "APPROVED_SHARE_NAME" {
  description = "Read-only file share on the approved-files storage that users map as a drive (ZbArtifactKeeper TF_VAR_APPROVED_SHARE_NAME, same value). Set = session hosts get cloud Kerberos tickets at sign-in, trust the share's file host as Local Intranet, and get the desktop shortcuts. Empty = no share. Needs APPROVED_STORAGE_ACCOUNT. Takes effect at each session host's next restart."
  type        = string
  default     = ""

  validation {
    # Referring to APPROVED_STORAGE_ACCOUNT here needs Terraform 1.9 or later.
    condition     = var.APPROVED_SHARE_NAME == "" || (var.APPROVED_STORAGE_ACCOUNT != "" && can(regex("^[a-z0-9](?:[a-z0-9]|-[a-z0-9]){2,62}$", var.APPROVED_SHARE_NAME)))
    error_message = "APPROVED_SHARE_NAME must be empty, or a file share name (3-63 lowercase letters, digits and single hyphens) with APPROVED_STORAGE_ACCOUNT set."
  }
}

variable "APPROVED_SHARE_DRIVE_LETTER" {
  description = "Drive letter the desktop shortcuts map the Artifact Keeper file share to, for the session of the user who runs them (default P). Empty = they use the UNC path."
  type        = string
  default     = "P"

  validation {
    condition     = can(regex("^([D-Zd-z])?$", var.APPROVED_SHARE_DRIVE_LETTER))
    error_message = "APPROVED_SHARE_DRIVE_LETTER must be one letter D-Z, or empty."
  }
}

variable "PAW_DEV_TOOLS_SHORTCUT" {
  description = "true (default) = a public-desktop shortcut \"Install developer tools\" installs, for the user who runs it and without admin rights, the tools listed in Installers/paw-user-tools.json on the Artifact Keeper file share. Nothing installs at sign-in. Needs APPROVED_SHARE_NAME."
  type        = bool
  default     = true
}

variable "PAW_WINGET_SHORTCUT" {
  description = "false (default) = off. true = a public-desktop shortcut \"Install approved apps (winget)\" runs winget install --manifest, per user and without admin rights, for every app in Apps/ on the Artifact Keeper file share (Manifests/ on stacks from before 2026-12-07; the AK publish job writes them, with time-limited download links: run that job daily). Machine-wide installers need PAW_WINGET_AUTO_INSTALL instead (users have no admin rights). Needs APPROVED_SHARE_NAME and an image with App Installer 1.29.380 or newer (buildImage img-install-appinstaller.ps1, 2026-12); older images fail with 0x8A150001. With this or PAW_WINGET_AUTO_INSTALL on, the session hosts get two machine policies winget needs on a PAW: local manifests allowed (EnableLocalManifestFiles), and .exe/.msi as low-risk file types (Attachment Manager LowRiskFileTypes; winget leaves every download marked as from the internet, so without it Git and VS Code installers wait at a security prompt nobody can answer). SmartScreen stays on. Both off removes the two policies."
  type        = bool
  default     = false
}

variable "PAW_WINGET_AUTO_INSTALL" {
  description = "true (default) = the PAW approved apps task on every session host (SYSTEM, 5 minutes after start-up and every 4 hours): installs the Required apps from the Artifact Keeper app list (Apps/apps.json in the approved-files storage) and updates the apps the PC already has to the newest approved version. Available apps stay on the shelf; an open app waits for the next run; the PC is never restarted; nothing is uninstalled. Needs APPROVED_STORAGE_ACCOUNT, an image with App Installer 1.29.380 or newer, and on the Artifact Keeper side TF_VAR_PAW_SESSION_HOST_PRINCIPAL_ID = this deployment's output paw_session_host_principal_id (until then the task logs \"no read access\" and does nothing). false = no task."
  type        = bool
  default     = true
}

variable "SESSION_IDLE_MINUTES" {
  description = "Minutes a session may stay connected but idle before it is disconnected (0 = no limit). Applies after the session host's next restart."
  type        = number
  default     = 60

  validation {
    condition     = var.SESSION_IDLE_MINUTES >= 0 && var.SESSION_IDLE_MINUTES <= 10080 && floor(var.SESSION_IDLE_MINUTES) == var.SESSION_IDLE_MINUTES
    error_message = "SESSION_IDLE_MINUTES must be a whole number of minutes from 0 to 10080 (one week)."
  }
}

variable "SESSION_DISCONNECTED_MINUTES" {
  description = "Minutes a disconnected session is kept before it is signed out (0 = never; anything unsaved in it is lost). Closing Windows App only disconnects, and the scaling plan never stops a session host that still holds a session, so this limit is what lets an unused PAW shut down. Applies after the session host's next restart."
  type        = number
  default     = 60

  validation {
    condition     = var.SESSION_DISCONNECTED_MINUTES >= 0 && var.SESSION_DISCONNECTED_MINUTES <= 10080 && floor(var.SESSION_DISCONNECTED_MINUTES) == var.SESSION_DISCONNECTED_MINUTES
    error_message = "SESSION_DISCONNECTED_MINUTES must be a whole number of minutes from 0 to 10080 (one week)."
  }
}

variable "CLIPBOARD_MODE" {
  description = "Clipboard between the user's device and the PAW: \"paste-in\" (default) = plain text can be pasted INTO the session, nothing can be copied out; \"two-way\" = no restriction (testing only); \"off\" = no clipboard. Enforced on each session host by scripts/Set-PawRedirectionPolicy.ps1; takes effect after the session host's next restart."
  type        = string
  default     = "paste-in"

  validation {
    condition     = contains(["paste-in", "two-way", "off"], var.CLIPBOARD_MODE)
    error_message = "CLIPBOARD_MODE must be paste-in, two-way or off."
  }
}
