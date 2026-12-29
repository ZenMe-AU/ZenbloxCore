

## Setup

Provision the gallery and package storage account with Terraform, then build
the golden image with Packer. `upload-packages.ps1` uses Azure CLI for storage
container/blob operations and SAS generation; it does not create the account.

```powershell
.\init.ps1   # terraform init with the remote backend, imports, apply

..\buildImage\build.ps1
```

## References:
https://getnerdio.com/blog/privileged-access-workstation-avd-windows-365/


Prepare your .env file
Run files in this order
init.ps1
buildImage\build.ps1
deployPAW.ps1

## TODO

- [ ] Replace the image definition with a Trusted Launch compatible definition
  after planning migration of existing image versions and session hosts.

## Design decisions

- The gallery resource group and gallery use the same configured name.
- The image definition is Windows, generalized, and Generation 2.

- Terraform owns the gallery resource group, gallery, image definition, and
  package storage account.
- `upload-packages.ps1` owns package-container/blob upload and SAS generation;
  those data operations are not tracked as Terraform resources.
- The upload script uses the storage account key, so Terraform state can
  contain sensitive account attributes; keep access to the remote state backend
  restricted.
- 2026-12: the package storage account is no longer created; only the removed Winget-Repo used it.
- Packer owns image versions; Terraform does not publish image content.
- Gallery infrastructure has separate state from the PAW deployment.