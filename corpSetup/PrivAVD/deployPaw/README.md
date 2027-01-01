# Shared PAW AVD host pool

This folder is an independent Terraform state boundary. It consumes the
gallery and image definition created by the parent `PrivAVD` configuration and
does not modify the parent `init.tf` state.

The host pool contains exactly one multi-session host. `start_vm_on_connect`
starts the deallocated host when a user connects. Every day, the scaling plan
stays in ramp-down mode from 00:30 through 23:45 and deallocates the host when
it has zero active sessions. It does not interrupt active sessions. The narrow
midnight scheduling window is required by the AVD autoscale schedule model.
Terraform grants the Azure Virtual Desktop service principal the Desktop
Virtualization Power On Off Contributor role at this resource-group scope.

## Apply

Create a `terraform.tfvars` file locally or pass these values through a secure
variable mechanism. Do not commit credentials or the registration token.

```powershell
terraform init @(& ..\tfBackend.ps1 -Key privavd-paw.tfstate)
terraform validate
terraform plan -out avd.tfplan
terraform apply avd.tfplan
```

When the selected Terraform workspace has no state, deployment automatically
scans Azure and imports existing PAW resources before planning. To force another
scan when state already exists, run:

```powershell
.\importPAW.ps1
```

The importer skips resources already in Terraform state, so it can safely resume
an interrupted import or apply. `.\deployPAW.ps1 -Import` forces this scan
before planning.

Required values are `subscription_id` and `image_version`. `image_version` must
be the exact version emitted by `..\buildImage\build.ps1`. Terraform generates the local
administrator password and stores it as sensitive state; it is not output.

The module creates the VNet, session-host subnet, and NSG in the AVD resource
group. Azure Firewall and its forced-egress route are temporarily commented out
in `network.tf`; session hosts use default Azure outbound access, while private
network egress remains denied by the NSG. Session hosts have no public IP, VNet
peering, or NAT gateway. This temporary setup does not restrict internet egress
to the AVD service allowlist.

The golden image contains Microsoft-signed AVD Agent and Boot Loader installers.
At deployment, Custom Script Extension runs the local registration script with
the short-lived host-pool token in protected settings. The retired PowerShell
DSC extension and its public configuration package are not used.

The hosts are Microsoft Entra joined, so no route to an external AD DS network
is required. Assign users the Virtual Machine User Login or Virtual Machine
Administrator Login role at the resource-group or VM scope in addition to the
AVD application-group assignment.

The current Compute Gallery definition is Gen2 but is not marked as Trusted
Launch supported, so its session host is deployed without Secure Boot or vTPM.
Enabling those features requires a Trusted Launch compatible image definition
and a newly published image version.

When using `..\deployPAW.ps1`, set the target name once as
`TF_VAR_HOST_POOL_NAME` in `..\.env`. Every Azure resource created by this module
uses that name. The existing Compute Gallery image is read through a
data source and remains in `TF_VAR_IMAGE_GALLERY_NAME`; it is not created or moved by this
module. The script keeps a separate Terraform workspace for each target
resource group, preventing stale state from another group from being applied.
Set `TF_VAR_PAW_LOCATION` to the Azure region name, such as `eastus`. The script uses
that region for every created resource and selects only an image version that
has been replicated there.

Azure Firewall Standard has a material recurring cost. Its configuration is
temporarily commented out in `network.tf`; restore it when outbound traffic must
be restricted to approved service endpoints. No NAT gateway is configured in
this module.

## TODO

- [ ] Reassess pooled versus personal host pools before granting users local elevation.
- [ ] Add persistent user profiles and approved backup and restore support.
- [ ] Add Defender for Endpoint, centralized diagnostics, and security alerts.
- [ ] Validate firewall rules against Microsoft's complete required endpoint list.

## Design decisions

- Exactly one pooled, Microsoft Entra joined session host is deployed.
- Start VM on Connect starts the host; autoscale deallocates it when unused.
- Runtime resources are contained in the configured PAW resource group.
- Session hosts have no public IP and use default Azure outbound access while
	the firewall configuration is commented out.
- Private network egress from session hosts is denied by the NSG.
- The local administrator password is generated and retained only in Terraform state.
- Device redirection is pinned: no local drives, USB devices, printers, COM
  ports, phones or cameras in the session (several Microsoft defaults are ON).
- Clipboard: `CLIPBOARD_MODE` (`TF_VAR_CLIPBOARD_MODE`) is `paste-in` by default
  (plain text can be pasted into the PAW, nothing can be copied out); `two-way`
  is for testing only; `off` removes the clipboard. Enforced on the session host
  by `scripts/Set-PawRedirectionPolicy.ps1`; applies after the next restart.
- Session time limits (`SESSION_IDLE_MINUTES`, `SESSION_DISCONNECTED_MINUTES`,
  default 60 and 5): a session left connected but idle is disconnected after an
  hour, and a disconnected session is signed out 5 minutes later (anything unsaved
  in it is lost). Closing Windows App only disconnects, and the scaling plan
  never stops a host that still holds a session; once the session is signed out,
  the host is deallocated within minutes. Same script; applies after the next
  restart.
- The scaling plan keeps 0 % of hosts running in every phase, so nothing starts
  the session host on a schedule; Start VM on Connect starts it for a user.

- The gallery image is read as an external dependency and is not managed here.
- The PAW deployment has its own Terraform state and workspace per resource group.
- Planning happens before apply so proposed changes are visible and repeatable.
- Imports discover clearly identified existing resources and skip objects already in state.

## Artifact Keeper integration

To feed this PAW's winget from an Artifact Keeper stack (ZbArtifactKeeper), see
`docs/PAW-INTEGRATION.md` in that repo. In short: deployPaw creates (or reuses)
the `privatelink.blob.core.windows.net` zone and outputs
`paw_endpoint_subnet_id` and `paw_blob_dns_zone_id` for the AK `.env`.
Setting `TF_VAR_APPROVED_STORAGE_ACCOUNT` (the approved-files storage account
name, same as in the AK `.env`) makes the session hosts trust its blob host, so
winget installs from it run unattended.

### Approved apps task (`PAW_WINGET_AUTO_INSTALL`, default true)

With `TF_VAR_APPROVED_STORAGE_ACCOUNT` set, every session host gets the task
**\Zenblox\PAW approved apps** (SYSTEM, 5 minutes after start-up and every 4
hours). It reads the Artifact Keeper app list (`Apps/apps.json` in the private
blob container) and:

| The app is | The task |
|---|---|
| Required, not on the PC | installs the newest approved version |
| on the PC (installed for the whole machine) in an older version | updates it to the newest approved version |
| Available and not on the PC, or up to date | leaves it |
| open when its update is due | leaves it for a later run |

The PC is never restarted and nothing is uninstalled. Code:
`scripts/paw-apps/Update-PawApps.ps1` (what "on the PC" means is described at
its top), set up by `scripts/Install-PawAppsTask.ps1` through the `paw-apps` run
command. Tests without Azure: `pwsh scripts/paw-apps/Update-PawApps.Tests.ps1`
(also under Windows PowerShell 5.1) and `terraform test` (`tests/`). On a
session host: `C:\Program Files\Zenblox\PawApps\last-run.json` (the last
result, per app) and `logs\paw-apps.log` next to it; users can read them.

SYSTEM cannot open the users' share, so the task signs in to the storage as
one user-assigned identity that every session host carries. **Connecting
value:** after `terraform apply`, put the output `paw_session_host_principal_id`
into the Artifact Keeper `.env` as `TF_VAR_PAW_SESSION_HOST_PRINCIPAL_ID` and
deploy that stack; it gives the identity read access to the approved files and
nothing else. Until then the task logs "no read access" and installs nothing.

### Desktop tools: approved files, developer tools, winget apps

With `TF_VAR_APPROVED_SHARE_NAME` set, every user gets shortcuts on the
public desktop. **Nothing runs at sign-in**: users start them when they choose,
and none needs admin rights. Deployed by the `paw-signin` run command (the name
is historical) running `scripts/Install-PawDesktopTools.ps1`, which puts the
scripts from `scripts/paw-desktop/` into `C:\ProgramData\Zenblox\PawTools`
(users can read but not change them) and removes the earlier sign-in task.

| Shortcut | What it does |
|---|---|
| **Approved files (P)** | Maps `\\<account>.file.core.windows.net\<share>` to `APPROVED_SHARE_DRIVE_LETTER` (default `P`) for the session and opens it. Not persistent, so there is no stale reconnect at the next sign-in. |
| **Install developer tools** (`PAW_DEV_TOOLS_SHORTCUT`, default true) | Installs, for that user only, the tools listed in `Installers\paw-user-tools.json` on the share. Starting list: `user-tools/paw-user-tools.json` (VS Code, Git, Node.js with npm, pnpm, Terraform). Each file is copied from the share, its SHA-256 checked against the list (a mismatch is refused), installed into the user's profile, and smoke-tested. About 5 minutes the first time; tools that are already current are skipped. |
| **Install approved apps (winget)** (`PAW_WINGET_SHORTCUT`, default false) | Runs `winget install --manifest <folder> --scope user` for every app in `Apps\` on the share (`Manifests\` on Artifact Keeper stacks from before 2026-12-07) that this user does not have yet (the newest version of each). The installers download from the Artifact Keeper private blob store through time-limited links that the AK publish job renews (run it daily). With this shortcut or the approved apps task on, the `paw-apps` run command sets two machine policies: local manifests allowed (`EnableLocalManifestFiles`), so users can also run `winget install --manifest P:\Apps\<app id>\<version>` themselves, and `.exe;.msi` as low-risk file types (`LowRiskFileTypes`): winget leaves every download marked as from the internet, and with no internet Windows would hold Git and VS Code installers at a security prompt nobody can answer. SmartScreen stays on. Both off removes them. Needs an image with App Installer 1.29.380 or newer (2026-12 image build); older images fail with `0x8A150001`. Tested 2026-12-03 on a 24H2 VM behind the PAW firewall rules: Git, VS Code, Node.js and Terraform in about 10 minutes. |

Logs: `%LOCALAPPDATA%\Zenblox\logs\` (`paw-user-tools.log`, `paw-winget.log`,
`paw-share.log`).

**Share layout** (folders are the Artifact Keeper artifact paths; the publish
job copies files to the share unchanged, except manifests, see below):

```
Installers\paw-user-tools.json                 the developer tool list
Installers\<Tool>\<version>\<installer file>   one folder per tool and version
Files\<path>                                    plain files (approved into paw-files)
Apps\<app id>\<version>\                        a winget app: installer and recipe
Apps\apps.json                                  the app list (Available / Required)
```

Since 2026-12-07 the approver picks the destination at Promote (`paw-files`,
`paw-apps-available`, `paw-apps-required`) and the publish job writes `Files\`
and `Apps\`; see ZbArtifactKeeper `docs/PAW-INTEGRATION.md`, "What goes where".
Stacks from before keep `Manifests\<App>\<version>\<id>.yaml`.

**Adding or updating a developer tool:** upload the installer to Artifact Keeper
under `Installers/<Tool>/<version>/`, add or change its entry in
`paw-user-tools.json` (version, file, `sha256` = the artifact's
`checksum_sha256`), upload the list, and run the publish job (ZbArtifactKeeper:
`pwsh ./publish.ps1`). Users get it the next time they run the shortcut. Entry
types: `exe` (vendor installer that installs per user, run with `args`), `zip`
(unpacked into `%LOCALAPPDATA%\Programs\Zenblox\<folder>`, added to the user's
PATH), `npm` (a package `.tgz` installed into another tool's folder, e.g. pnpm
into Node.js). The list order is the install order.

**Adding a winget app (stacks from before 2026-12-07):** upload the installer
under `Installers/<App>/<version>/` and a manifest template under
`Manifests/<App>/<version>/<id>.yaml`, then run the publish job. Since 2026-12-07:
upload the installer (and, for apps Microsoft's catalogue does not list, its
recipe) to `paw-incoming` and approve it into `paw-apps-available` or
`paw-apps-required`. In the template, `InstallerUrl` is just the installer's file name;
the publish job points it at the private blob copy and fills in
`InstallerSha256`. An official winget-pkgs manifest also works as a template:
its vendor URLs are matched to the uploaded files by checksum, and installers
that were not uploaded are left out. Examples: `user-tools/Manifests/` (VS Code,
Git, Node.js, Terraform). Prefer per-user installers (`Scope: user`, or a zip
with a portable program): PAW users have no admin rights.

With either tool switch on, the session host also gets the machine policies the
tools need without internet: VS Code updates and telemetry off, Windows long
paths on.
