# VDI - shared employee desktop (Azure Virtual Desktop)

An everyday company desktop, built from the PAW's AVD pieces without the
PAW's lockdown: full internet access, no PIM, no Artifact Keeper, and
**managed by Intune**.

| | PAW (`../PrivAVD`) | VDI (this folder) |
|---|---|---|
| Users | privileged admins, PIM | employees, a plain Entra group |
| Internet | blocked (private links only) | full |
| Image | own golden image (Packer) | Microsoft's Windows 11 multi-session + Microsoft 365 |
| Management | Terraform scripts on the host | **Intune** (enrolled at Entra join) |
| Sharing | pooled | pooled (several users per VM) |

## Before the first deploy (tenant, once)

1. **Intune automatic enrollment:** Entra admin center > Mobility (MDM and
   MAM) > Microsoft Intune > *MDM user scope* = All, or a group that holds
   the VDI users. Without it the VMs join Entra but never appear in Intune.
2. **Licences:** each VDI user needs Intune (Microsoft 365 Business Premium,
   E3/E5, or Intune Plan 1) and a Windows/AVD entitlement (M365 E3/E5/Business
   Premium covers it).
3. **The users' group** exists in Entra (`TF_VAR_VDI_GROUP`).
4. **Core quota:** the session host size counts against the region's vCPU
   quota together with the PAWs.

## Deploy

```powershell
cd corpSetup\VDI
copy .env.example .env   # then fill it in
.\deployVDI.ps1 -PlanOnly
.\deployVDI.ps1
```

State is in the same Azure storage as PrivAVD (`TF_STATE_*`), blob
`vdi.tfstate`, one workspace per resource group (`<HOST_POOL_NAME>-rg`).
The local admin password goes to `%USERPROFILE%\hermes_scratch\<pool>-admin-creds.txt`.

## What gets built

- Resource group `<HOST_POOL_NAME>-rg`; host pool (pooled, Start VM on
  Connect), workspace "Company Desktop", desktop app group, scaling plan
  (idle hosts are deallocated).
- Session host(s) `<HOST_POOL_NAME>-1..n`: trusted launch, Entra joined,
  **Intune enrolled** (AADLoginForWindows with Intune's `mdmId`), AVD agent
  installed by `scripts/Register-AvdSessionHost.ps1`.
- Network: own VNet; outbound internet through a static public IP per host;
  no inbound from the internet (AVD connects in reverse).
- Access: the group gets *Desktop Virtualization User* on the desktop and
  *Virtual Machine User Login* on the hosts (not admin).

## After the deploy

- Intune > Devices: `<HOST_POOL_NAME>-1` appears within ~15 minutes as a
  Windows 11 Enterprise multi-session device. Target policies and apps at
  **device** groups (multi-session supports device-scope Settings catalog
  policies; most user-scope policies do not apply).
- User profiles stay on the VM for now (no FSLogix); with more than one host
  a user may land on a different VM. FSLogix on Azure Files is the next step.
