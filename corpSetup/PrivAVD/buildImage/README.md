# PAW image build

This folder builds and publishes the Windows golden image used by the PAW Azure
Virtual Desktop deployment. Run it through the parent wrapper:

```powershell
..\\build.ps1
```

Configuration is loaded from the shared parent `.env` file. The PAW Image
Gallery Terraform deployment must have created the gallery, image definition,
and package storage account before building.

## TODO

- [ ] Add a controlled image patching process and validate rebuilt images before
      replacing the PAW session host.

## Design decisions

### Product decisions (developer tools in the golden image)

- **2026-12-04 (Jake, via Erv): developer tools are back in the image, installed
  for the whole machine.** This reverses the 2026-11-27 "per user at sign-in"
  direction. Reasons: first sign-in time (every new user had a ~10 minute
  install), one shared copy instead of one per user (disk), and the machine is
  useful the moment a user signs in. Updates later come through Artifact Keeper
  and winget. With tools in the image, set `TF_VAR_PAW_DEV_TOOLS_SHORTCUT=false`
  in the deploy .env (the per-user installer is then not needed).

- **Five tools for all users, baked at build time** (`img-install-devtools.ps1`,
  runs right after hardening): Visual Studio Code, Git for Windows, Node.js LTS
  with npm, pnpm and Terraform. A deployed PAW is born locked and cannot
  download installers, so nothing is installed on a running PAW.
- **Pinned versions** (2026-11-27): VS Code 1.148.0, Node.js 24.22.3 LTS
  (npm 11.19.1), pnpm 11.22.0, Git 2.56.1, Terraform 1.17.2. pnpm matches the
  `packageManager` pin of the project used on the PAW (ZBApp: pnpm@11.22.0),
  and Node.js 24 meets its `engines` requirement.
- **Every download is checked before it is installed.** It must match the
  checksum pinned in the script, and the Windows installers must carry a valid
  signature from the expected publisher (Microsoft, OpenJS Foundation,
  Johannes Schindelin for Git for Windows). Any mismatch fails the build. The
  pins come from the vendors' published checksums; the Node.js and Terraform
  checksum files were verified against the Node.js release keys and
  HashiCorp's signing key when the versions were pinned.
- **Switch:** `TF_VAR_INSTALL_DEV_TOOLS` in the shared `.env` (Packer variable
  `INSTALL_DEV_TOOLS`), default `true`; `false` leaves the tools out.
- **Settings for a PAW without internet:** VS Code self-update off and
  telemetry off (machine policy); Terraform's version check off
  (`CHECKPOINT_DISABLE=1`); npm's update, audit and funding lookups off
  (packages are audited before they are approved); Windows long paths on.
  Git uses VS Code as its editor, `main` as the default branch and the Windows
  certificate store for HTTPS.
- **pnpm and npm work in any PowerShell, including VS Code's terminal:** their
  `.ps1` launchers are removed, so PowerShell uses the `.cmd` launchers, which
  no execution policy blocks. No execution policy is changed.
- **Not in the image:** where npm/pnpm, Terraform and VS Code fetch packages,
  providers and extensions, and the certificate authority they trust. Those
  differ per environment and are deploy-time settings (the inside Artifact
  Keeper).
- **Each build records its contents** in `C:\ProgramData\Zenblox\paw-devtools.json`
  (version, download URL and checksum per tool).
- **Bumping a version:** change Version, Url, File and the checksum of that
  entry together, from the sources listed at the top of the script, then run a
  test build. The script is idempotent and can be run on a test VM first
  (tested 2026-11-27 on a throwaway VM from the same base image: all five
  tools installed and passed the smoke test; a second run skipped every
  install).

### Winget-Repo removed (2026-12)

- The localhost Winget-Repo service (and its Python, offline package archive,
  package storage account and `TF_VAR_INSTALL_WINGET_REPO` /
  `TF_VAR_WINGET_REPO_PACKAGE_URL` settings) was taken out of the image and the
  repository: PAW software comes from the image and Artifact Keeper. Old `.env`
  files can keep those two lines; nothing reads them. The code is in git history
  before this change.

### Earlier decisions

- The source is the latest Windows 11 multi-session AVD image.
- Current Microsoft-signed AVD Agent and Boot Loader installers are staged in
  the image but installed only after deployment with a host-pool registration token.
- Hardening runs before the VM is restarted and generalized.
- App Installer (winget) is updated during the build (`img-install-appinstaller.ps1`,
  2026-12): the 24H2 image ships 1.26.509, whose winget fails every manifest install
  on a PAW with `0x8A150001`; v1.29.380 is provisioned for all users from the
  winget-cli GitHub release, checked against pinned SHA256 values. It is a Windows
  component, so the no-developer-tools-in-the-image rule still holds. To move to a
  newer release, change the release tag and the three hashes in the script.
- Windows can drop the App Installer provisioning between image capture and a
  session host's first boot (erv16, 2026-12-04: nobody got winget). The image
  therefore keeps the release files in `C:\ProgramData\Zenblox\AppInstaller`
  (users read, admins write) and a startup task `\Zenblox\PAW App Installer
repair` (SYSTEM) provisions it again when missing; log `repair.log` there.
  The PAW winget shortcut installs it for one user from the same copy. Test
  every image on a VM created from the FINISHED gallery image: a test VM that
  never went through sysprep cannot show this.
- Each build publishes a new immutable timestamped image version.
- The image is replicated to the configured PAW region.
- Windows Update is not run unless its Packer provisioner is explicitly enabled.

- Packer builds the image; Terraform only creates the gallery prerequisites.
- Azure CLI authentication is reused instead of storing build credentials.
- Relative build scripts are resolved by running Packer from this folder.
