# Packer template that builds the Windows golden image for Privileged Access
# Workstations (PAW) used with Azure Virtual Desktop.

packer {
  required_plugins {
    azure = {
      version = ">= 1.1.1"
      source  = "github.com/hashicorp/azure"
    }
    windows-update = {
      version = ">= 0.14.3"
      source  = "github.com/rgl/windows-update"
    }
  }
}

variable "SUBSCRIPTION_ID" {
  description = "Azure subscription used for the image build (TF_VAR_SUBSCRIPTION_ID in the shared .env; build.ps1 passes it)"
  type        = string
}

variable "PAW_LOCATION" {
  description = "Azure region where the build VM and image are created"
  type        = string
}

variable "BUILD_VM_SIZE" {
  description = "Size of the temporary VM used during the image build"
  type        = string
  default     = "Standard_B4ms"
}

variable "IMAGE_GALLERY_NAME" {
  description = "Name used for both the Azure Compute Gallery resource group and gallery"
  type        = string
  default     = "privavd"
}

variable "IMAGE_NAME" {
  description = "Gallery image definition name (stable handle, never changes)"
  type        = string
  default     = "PrivilegedWorkstation"
}

variable "IMAGE_VERSION" {
  description = "Gallery image version (semver); build.ps1 auto-generates this from the current time so every build adds a new version"
  type        = string
  default     = "1.0.0"
}

variable "WINGET_REPO_PACKAGE_URL" {
  description = "Read-only SAS URL of the wingetrepo-packages.zip blob in Azure Storage (maintained by upload-packages.ps1, stored as TF_VAR_WINGET_REPO_PACKAGE_URL in the shared .env). Only used when INSTALL_WINGET_REPO = true. The build VM downloads the archive from this URL - bulk WinRM transfer was abandoned after two hangs."
  type        = string
  default     = ""
}

variable "INSTALL_WINGET_REPO" {
  description = "Include the localhost Winget-Repo service in the image (TF_VAR_INSTALL_WINGET_REPO in the shared .env; build.ps1 passes it). Default false: PAW software comes from the image and Artifact Keeper instead. true restores the Winget-Repo install and needs WINGET_REPO_PACKAGE_URL."
  type        = bool
  default     = false
}

variable "INSTALL_DEV_TOOLS" {
  description = "Install the developer tools for all users: VS Code, Git, Node.js with npm, pnpm and Terraform, at the versions and checksums pinned in img-install-devtools.ps1 (TF_VAR_INSTALL_DEV_TOOLS in the shared .env; build.ps1 passes it). Default true; false leaves them out of the image."
  type        = bool
  default     = true
}

source "azure-arm" "paw" {
  use_azure_cli_auth = true
  subscription_id    = var.SUBSCRIPTION_ID

  location = var.PAW_LOCATION
  vm_size  = var.BUILD_VM_SIZE
  os_type  = "Windows"

  image_publisher = "MicrosoftWindowsDesktop"
  image_offer     = "windows-11"
  image_sku       = "win11-24h2-avd"
  image_version   = "latest"

  security_type       = "TrustedLaunch"
  secure_boot_enabled = true
  # Keep vTPM disabled so that bitlocker is not enabled, so that sysprep can run. Otherwise sysprep will freeze.
  vtpm_enabled        = false 

  communicator   = "winrm"
  winrm_use_ssl  = true
  winrm_insecure = true
  winrm_timeout  = "15m"
  winrm_username = "packer"

  azure_tags = {
    purpose = "paw-golden-image"
    builtBy = "packer"
  }

  shared_image_gallery_destination {
    subscription         = var.SUBSCRIPTION_ID
    resource_group       = var.IMAGE_GALLERY_NAME
    gallery_name         = var.IMAGE_GALLERY_NAME
    image_name           = var.IMAGE_NAME
    image_version        = var.IMAGE_VERSION
    replication_regions  = [var.PAW_LOCATION]
    storage_account_type = "Standard_LRS"
  }
  shared_image_gallery_timeout = "60m"
}

build {
  sources = ["source.azure-arm.paw"]

  provisioner "file" {
    source      = "register-avd-session-host.ps1"
    destination = "C:\\Windows\\Temp\\register-avd-session-host.ps1"
  }

  provisioner "powershell" {
    script = "img-stage-avd-registration.ps1"
  }

  provisioner "powershell" {
    script = "img-harden-paw.ps1"
  }

  # Current App Installer (winget) for every user. The 24H2 image's own
  # App Installer 1.26.509 fails every winget manifest install on a PAW
  # (0x8A150001 at its download security check); 1.29.380 works. Part of
  # Windows, not a developer tool. Downloads the winget-cli GitHub release,
  # checked against pinned SHA256 values (see the script).
  provisioner "powershell" {
    script = "img-install-appinstaller.ps1"
  }

  # Developer tools (VS Code, Git, Node.js with npm, pnpm, Terraform) for all
  # users. The build VM is the image's only internet-connected moment, so the
  # tools are downloaded here from the vendors, checked against pinned
  # checksums and publisher signatures, installed, and smoke-tested; nothing is
  # installed on a running PAW. Where the tools fetch packages, providers and
  # extensions from (the inside Artifact Keeper) is a deploy-time setting.
  # Switch: INSTALL_DEV_TOOLS (default true).
  provisioner "powershell" {
    script           = "img-install-devtools.ps1"
    environment_vars = ["INSTALL_DEV_TOOLS=${var.INSTALL_DEV_TOOLS}"]
  }

  # Windows Update: every image ships with the current Windows updates
  # (Erv, 2026-12-04). The build VM is the image's only internet-connected
  # moment; a deployed PAW gets no updates until the update proxy exists, so a
  # new image is how Windows patches reach the PAW for now. Adds ~30-60 min.
  provisioner "windows-update" {
    search_criteria = "IsInstalled=0"
    filters = [
      "exclude:$_.Title -like '*Preview*'",
      # NB KB5007651 (Windows Security platform) can only be applied while a
      #    user is logged in, so it never completes in a Packer WinRM session
      #    and would loop the provisioner forever (documented upstream).
      "exclude:$_.Title -like '*KB5007651*'",
      "include:$true"
    ]
    update_limit = 25
  }

  provisioner "windows-restart" {
    restart_timeout = "15m"
  }

  # The Winget-Repo provisioner downloads the offline package archive from
  # Azure Blob Storage (WINGET_REPO_PACKAGE_URL variable, maintained by
  # upload-packages.ps1 into the shared .env). Bulk WinRM transfer was tried
  # twice and hung both times - a directory walk AND a single 53 MB zip -
  # because WinRM chunks every upload into hundreds of tiny PowerShell
  # commands with no progress output. The blob download runs on the build VM
  # over Azure's intra-Azure path (seconds, with progress output).

  # Winget-Repo: installs the private winget repository into the image as a
  # localhost-only service (Task Scheduler, AtStartup, SYSTEM, ssl=true).
  # Installs from the blob-downloaded package set in C:\packages - the
  # provisioner itself uses no PyPI/internet for the Winget-Repo software
  # (pip runs with --no-index). Every deployed PAW gets Python 3.12 +
  # Winget-Repo V2.9.2 + a 10-year localhost TLS cert + a winget source
  # pointing at the local repo. Default winget/msstore sources are removed.
  # The service is stopped at the end of this provisioner (before sysprep)
  # and re-starts on first boot.
  # OFF by default since 2026-11-27 (INSTALL_WINGET_REPO = false): the script
  # then exits at once and the restart below costs one extra reboot. Set
  # TF_VAR_INSTALL_WINGET_REPO=true in the shared .env to include it again.
  provisioner "powershell" {
    script = "img-install-wingetrepo.ps1"
    environment_vars = ["WINGET_REPO_PACKAGE_URL=${var.WINGET_REPO_PACKAGE_URL}", "INSTALL_WINGET_REPO=${var.INSTALL_WINGET_REPO}"]
  }

  # Restart after the Winget-Repo install: the Python installer and pip can
  # set pending-reboot flags (VC++ redistributables, service registrations)
  # that silently hang sysprep if not cleared. This restart clears them,
  # and the AtStartup trigger fires the WingetRepo service so the generalize
  # script can verify it starts correctly before stopping it for sysprep.
  provisioner "windows-restart" {
    restart_timeout = "15m"
  }

  provisioner "powershell" {
    script = "img-generalize.ps1"
  }
}