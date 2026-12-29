# Machine-wide winget manifests (PAW images with the developer tools built in)

Use these instead of `../user-tools/Manifests` when the PAW image has the developer
tools installed for the whole machine (`TF_VAR_INSTALL_DEV_TOOLS=true`).

| Manifest | Installer to upload next to it (Artifact Keeper `paw-approved`) | Same as the image? |
|---|---|---|
| `Manifests/Git/2.56.1/Git.Git.yaml` | `Installers/Git/2.56.1/Git-2.56.1-64-bit.exe` | yes |
| `Manifests/VSCode/1.148.0/Microsoft.VisualStudioCode.yaml` | `Installers/VSCode/1.148.0/VSCodeSetup-x64-1.148.0.exe` (system installer) | yes |
| `Manifests/NodeJS.LTS/24.22.3/OpenJS.NodeJS.LTS.yaml` | `Installers/NodeJS/24.22.3/node-v24.22.3-x64.msi` | yes |

The checksums are pinned in `buildImage/img-install-devtools.ps1`. The publish job
checks each upload against Artifact Keeper's SHA256 and writes the time-limited
download link.

- **Same version as the image:** the "Install approved apps (winget)" shortcut
  reports "already installed on this PC" and installs nothing, so users get no
  per-user second copies.
- **Newer approved version:** installing it needs admin rights (machine scope).
  A SYSTEM update task that installs approved machine-wide updates on every
  host is the next step and is not built yet.
- **Terraform** is not in this set. The image unpacks it into `C:\Program Files\Terraform`,
  which winget does not track, so it updates with a new image for now. The
  per-user Terraform manifest is skipped by the same "already installed" check.
- Node.js has its own folder (`NodeJS.LTS`) because the per-user
  `OpenJS.NodeJS.Portable` manifest may still sit in `Manifests/NodeJS/24.22.3`
  on the share. The publish job never deletes, and winget reads one package per
  folder.
