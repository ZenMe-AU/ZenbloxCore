/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState } from "react";
import { Box, Button, ButtonBase, Checkbox, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import StatusText from "../../components/StatusText/StatusText";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { warningMessageIconSx } from "../../config/styles";
import StepRow from "../StepRow/StepRow";
import AdminUserRow from "./AdminUserRow";
import { ADMIN_GROUPS, BREAK_GLASS_GROUP, PIM_OPTION, PRIVILEGED_GROUP } from "./config";
import ExistingAdminRow from "./ExistingAdminRow";
import LicenceOption from "./LicenceOption";
import { MemberPicker } from "./ManagerPicker";
import SecurityGroupRow from "./SecurityGroupRow";
import { box, circle, header } from "./styles";
import { useCreateAdminUsersV2, type UseCreateAdminUsersV2 } from "./useCreateAdminUsersV2";


const INTRO_POINTS = [
  "Creates the security groups and their roles.",
  "Each admin gets a cloud-only user account and a privileged adm_ account.",
  "The manager of each user account is added to the PrivilegedAccounts group.",
  "The BreakGlassUsers group holds the emergency accounts: you choose its members, and the account you are signed in with is added by default.",
  "Needs Global Administrator in Entra, and Owner or User Access Administrator on the subscription and the tenant root management group.",
];

function Intro() {
  return (
    <Box>
      <Typography variant="body1" color="text.secondary">
        Sets up your organisation's admin groups and accounts in Entra.
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 3, color: "text.secondary" }}>
        {INTRO_POINTS.map((point) => (
          <Typography key={point} component="li" variant="body1">
            {point}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}

function CardContentMain({ privateContext }: UseCreateAdminUsersV2) {
  const { admins, rowErrors, rowIssues, addAdmin, missingGroups, stateRoleMissing, existingAdmins, waitingAdmins, checking, recheck, entraLicence, roleTarget, usePim, setUsePim, pimSaveError, breakGlassUsers, breakGlassChanges, setBreakGlassUsers, searchUsers, signedInUser, access, steps, running, canRun, run, reset, error } = privateContext;
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(() => admins[0]?.key ?? null);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(true);
  // Reopens when the access check's result changes.
  const [checkedStatus, setCheckedStatus] = useState(access.status);
  if (checkedStatus !== access.status) {
    setCheckedStatus(access.status);
    setPrerequisitesOpen(true);
  }
  const incomplete = admins.filter((admin) => rowErrors[admin.key]).length;
  const clashing = admins.some((admin) => rowIssues[admin.key]?.some((issue) => issue.kind === "conflict")); // Red only then; an empty field is unfinished, so amber.
  const toggle = (key: string) => setOpenKey(openKey === key ? null : key);
  const upns = (users: { userPrincipalName: string }[]) => users.map((user) => user.userPrincipalName).join(", ");
  const memberChanges = [
    ...(breakGlassChanges.add.length ? [{ short: `${breakGlassChanges.add.length} to add`, full: `Adds ${upns(breakGlassChanges.add)}.` }] : []),
    ...(breakGlassChanges.remove.length ? [{ short: `${breakGlassChanges.remove.length} to remove`, full: `Removes ${upns(breakGlassChanges.remove)}.` }] : []),
  ];
  const noMembers = !!missingGroups && breakGlassUsers.length === 0;
  const memberSummary = [...(noMembers ? [] : [`${breakGlassUsers.length} member${breakGlassUsers.length === 1 ? "" : "s"}`]), ...memberChanges.map((change) => change.short)].join(" · ");
  const toUpdate = !!missingGroups && !missingGroups.includes(BREAK_GLASS_GROUP) && memberChanges.length > 0;
  const updates = Number(toUpdate) + Number(stateRoleMissing);
  const accessGap = access.status === "warning";
  const groupSummary = error ? (accessGap ? "Needs access" : "Couldn't read Entra") : !missingGroups ? "Checking..."
    : `${missingGroups.length} to create · ${updates ? `${updates} to update · ` : ""}${ADMIN_GROUPS.length - missingGroups.length - updates} existing`;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Intro />
      {(access.status === "warning" || access.status === "error") && (
        <CollapsiblePanel label="Prerequisites" id="create-admin-users-v2-prerequisites" open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)}>
          <AzureAccessCheck access={access} resourceAccess errorStyle />
        </CollapsiblePanel>
      )}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography color="text.muted">Is Entra Privileged Identity Management (PIM) available?</Typography>
        <LicenceOption
          control={<Checkbox size="small" checked={usePim} onChange={(event) => setUsePim(event.target.checked)} />}
          option={PIM_OPTION}
          licence={entraLicence}
          selected={usePim}
          running={running}
        />
        {pimSaveError && <ErrorText>Couldn't save this choice to GitHub: {pimSaveError}</ErrorText>}
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography variant="sectionLabel">Security groups</Typography>
          <Typography color={error && !accessGap ? "error.main" : "text.muted"}>{groupSummary}</Typography>
        </Box>
        {ADMIN_GROUPS.map((group) => (
          <SecurityGroupRow
            key={group.name}
            group={group}
            missingGroups={missingGroups}
            roleTarget={roleTarget}
            usePim={usePim}
            open={openGroup === group.name}
            onToggle={() => setOpenGroup(openGroup === group.name ? null : group.name)}
            memberSummary={group.name === BREAK_GLASS_GROUP && missingGroups ? memberSummary : undefined}
            toUpdate={(group.name === BREAK_GLASS_GROUP && toUpdate) || (group.name === PRIVILEGED_GROUP && stateRoleMissing)}
            warning={group.name === BREAK_GLASS_GROUP && noMembers ? "No members" : group.name === PRIVILEGED_GROUP && stateRoleMissing ? "No access to the Terraform state" : undefined}
          >
            {group.name === BREAK_GLASS_GROUP && (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                <MemberPicker label={`Members of ${BREAK_GLASS_GROUP}`} value={breakGlassUsers} signedInUser={signedInUser} search={searchUsers} onChange={setBreakGlassUsers} disabled={running} />
                {memberChanges.length > 0 && <Typography color="text.muted">{memberChanges.map((change) => change.full).join(" ")}</Typography>}
                {noMembers && <Typography color="warning.dark">With no members, no emergency account is left out of the Conditional Access policies.</Typography>}
              </Box>
            )}
          </SecurityGroupRow>
        ))}
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography variant="sectionLabel">User accounts</Typography>
          <Typography color="text.muted">
            {admins.length} to add ·{" "}
            <Box component="span" sx={{ color: clashing ? "error.main" : incomplete ? "warning.dark" : undefined }}>
              {incomplete} incomplete
            </Box>
            {existingAdmins?.length ? ` · ${existingAdmins.length} existing` : ""}
            {waitingAdmins.length ? ` · ${waitingAdmins.length} waiting for Entra` : ""}
          </Typography>
          {waitingAdmins.some((admin) => admin.status === "unlisted") && (
            <Button size="small" onClick={recheck} disabled={checking} sx={{ py: 0 }}>
              {checking ? "Checking..." : "Recheck"}
            </Button>
          )}
        </Box>
        {existingAdmins?.map((existing) => (
          <ExistingAdminRow key={existing.user.id} admin={existing} open={openKey === existing.user.id} onToggle={() => toggle(existing.user.id)} />
        ))}
        {waitingAdmins.map((admin) => (
          <ExistingAdminRow key={admin.user.id} admin={admin} status={admin.status} checking={checking} open={openKey === admin.user.id} onToggle={() => toggle(admin.user.id)} />
        ))}
        {admins.map((admin, index) => (
          <AdminUserRow
            key={admin.key}
            adminUsers={privateContext}
            admin={admin}
            index={index}
            open={openKey === admin.key}
            onToggle={() => toggle(admin.key)}
            editing={editKey === admin.key}
            onEditToggle={() => setEditKey(editKey === admin.key ? null : admin.key)}
          />
        ))}
        <Box sx={box}>
          <ButtonBase onClick={() => setOpenKey(addAdmin())} disabled={running} disableRipple sx={header}>
            <Box sx={circle}>
              <AddIcon sx={{ typography: "body2" }} />
            </Box>
            <Typography color="text.secondary" sx={{ fontWeight: 700 }}>
              Add user
            </Typography>
          </ButtonBase>
        </Box>
      </Box>

      {/* An access notice already explains a denied read. */}
      {error && access.status !== "checking" && !accessGap && <ErrorText>Couldn't read the groups and admins from Entra: {error}</ErrorText>}

      {steps.length === 0 ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Button variant="contained" onClick={() => void run()} disabled={!canRun}>
            {admins.length ? "Create groups and admin accounts" : "Create groups"}
          </Button>
          {access.status === "error" && (
            <WarningNotice message="Insufficient permissions to continue. You need Global Administrator in Entra, and Owner or User Access Administrator on the subscription and tenant root management group." />
          )}
          {/* Why Create can't run yet; the rows say what's missing. */}
          {incomplete > 0 && (
            <Box role="note" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <ErrorOutlineIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "error.main" }} />
              <Typography color="error.main">{incomplete} incomplete</Typography>
            </Box>
          )}
          {admins.length === 0 && (
            <Box role="note" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <InfoOutlinedIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "info.main" }} />
              <Typography color="text.secondary">No users. Running the card only creates the groups.</Typography>
            </Box>
          )}
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25, borderLeft: "2px solid", borderColor: "divider", pl: 1.5 }}>
          {steps.map((step) => (
            <StepRow key={step.id} step={step} />
          ))}
          {running && <StatusText>Running...</StatusText>}
          <ProcessRetryNotice started />
          {!running && (
            <Button size="small" onClick={reset} sx={{ alignSelf: "flex-start", mt: 0.5, color: "text.muted", "&:hover": { color: "primary.main" } }}>
              ↩ Start over
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const { baseCardContext, privateContext } = useCreateAdminUsersV2(appCtx);
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} privateContext={privateContext} blockedIntro={<Intro />}>
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
