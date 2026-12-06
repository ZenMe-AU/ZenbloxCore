/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState } from "react";
import { Box, Button, ButtonBase, Checkbox, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import type { AppContext } from "../../appContext";
import AzureAccessCheck from "../../components/AzureAccessCheck";
import BaseCard from "../../components/BaseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel";
import ErrorText from "../../components/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice";
import StatusText from "../../components/StatusText";
import { warningMessageIconSx } from "../../config/styles";
import StepRow from "../StepRow";
import AdminUserRow from "./AdminUserRow";
import { ADMIN_GROUPS, PIM_OPTION } from "./config";
import ExistingAdminRow from "./ExistingAdminRow";
import LicenceOption from "./LicenceOption";
import SecurityGroupRow from "./SecurityGroupRow";
import { box, circle, header } from "./styles";
import { useCreateAdminUsersV2, type UseCreateAdminUsersV2 } from "./useCreateAdminUsersV2";

type Props = {
  appCtxStore: AppContext;
};

const INTRO_POINTS = [
  "Creates the security groups and their roles.",
  "Each admin gets a cloud-only user account and a privileged adm_ account.",
  "The manager of each user account is added to the PrivilegedAccounts group.",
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
  const { admins, rowErrors, rowIssues, addAdmin, missingGroups, existingAdmins, waitingAdmins, checking, recheck, entraLicence, roleTarget, usePim, setUsePim, access, steps, running, canRun, run, reset, error } = privateContext;
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(() => admins[0]?.key ?? null);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(false);
  const incomplete = admins.filter((admin) => rowErrors[admin.key]).length;
  const clashing = admins.some((admin) => rowIssues[admin.key]?.some((issue) => issue.kind === "conflict")); // Red only then; an empty field is unfinished, so amber.
  const groupSummary = error ? "Couldn't read Entra" : !missingGroups ? "Checking..." : `${missingGroups.length} to create · ${ADMIN_GROUPS.length - missingGroups.length} existing`;
  const toggle = (key: string) => setOpenKey(openKey === key ? null : key);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Intro />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography color="text.muted">Is Entra Privileged Identity Management (PIM) available?</Typography>
        <LicenceOption
          control={<Checkbox size="small" checked={usePim} onChange={(event) => setUsePim(event.target.checked)} />}
          option={PIM_OPTION}
          licence={entraLicence}
          selected={usePim}
          running={running}
        />
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography variant="sectionLabel">Security groups</Typography>
          <Typography color="text.muted">{groupSummary}</Typography>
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
          />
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

      {error && <ErrorText>Couldn't read the groups and admins from Entra: {error}</ErrorText>}

      {steps.length === 0 ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Button variant="contained" onClick={() => void run()} disabled={!canRun}>
            {admins.length ? "Create groups and admin accounts" : "Create groups"}
          </Button>
          {access.status === "error" && (
            <Box role="alert" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <ErrorOutlineIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "error.main" }} />
              <Typography color="error.main">Insufficient permissions to continue</Typography>
            </Box>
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
      {(access.status === "warning" || access.status === "error") && (
        <CollapsiblePanel label="Prerequisites" id="create-admin-users-v2-prerequisites" open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)}>
          <AzureAccessCheck access={access} resourceAccess errorStyle />
        </CollapsiblePanel>
      )}
    </Box>
  );
}

function CardEntrypoint({ appCtxStore }: Props) {
  const { baseCardContext, privateContext } = useCreateAdminUsersV2(appCtxStore);
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} blockedIntro={<Intro />}>
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
