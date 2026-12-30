/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactElement, type ReactNode } from "react";
import { Autocomplete, Box, Button, ButtonBase, CircularProgress, TextField, Typography } from "@mui/material";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import { DeploymentDetails, ProvisioningProgress } from "../../components/ResourceProvisioning/ResourceProvisioning";
import ViewLink from "../../components/ViewLink/ViewLink";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { BREAK_GLASS_GROUP, CARD_DESCRIPTION, CONDITIONAL_ACCESS_LICENCE_DOCS_URL, ENTRA_CONDITIONAL_ACCESS_INSIGHTS_URL, ENTRA_CONDITIONAL_ACCESS_URL, ENTRA_LICENCES_URL, getConditionalAccessPolicyUrl, POLICIES, POLICY_KEYS, type PolicyKey, PRIVILEGED_GROUP, SIGN_IN_LOGS_ACCESS } from "./config";
import type { EntraUser } from "./api";
import { accountLabel, needsWrite, type PolicyStatus } from "./logic";
import { useConditionalAccessV2, type UseConditionalAccessV2 } from "./useConditionalAccessV2";

const INTRO_POINTS = [
  "Policies are created in report-only mode: they record what they would block and block nothing.",
  "Check the report-only results in the Entra sign-in logs, then turn each policy on in the Entra admin center.",
  "After the PAW is rebuilt, pick its new device in the block policy and update it.",
  `Members of the ${BREAK_GLASS_GROUP} group are excluded from the policies that tie sign-in to the PAW, as the emergency accounts.`,
  "Also sends Entra's sign-in logs, including background and app sign-ins, to the Log Analytics workspace, where the Insights and reporting page reads them. Azure charges for storing them.",
  "Needs a role that can manage Conditional Access policies, such as Conditional Access Administrator.",
];

function Intro() {
  return (
    <Box>
      <Typography variant="body1" color="text.secondary">{CARD_DESCRIPTION}</Typography>
      <Box component="ul" sx={{ m: 0, pl: 3, color: "text.secondary" }}>
        {INTRO_POINTS.map((point) => (
          <Typography key={point} component="li" variant="body1">{point}</Typography>
        ))}
      </Box>
    </Box>
  );
}

const STATE_LABEL = {
  enabled: "On",
  enabledForReportingButNotEnforced: "Report-only, not enforced",
  disabled: "Off",
} as const;

type PolicyRowProps = { policyKey: PolicyKey; status: PolicyStatus | null } & Pick<UseConditionalAccessV2["privateContext"],
  "names" | "groupMembers" | "checking" | "pawDeviceName" | "pawDevice" | "devices" | "selectedDevices" | "devicePicked" | "devicesFromPolicy" | "pickDevices" | "running" | "withoutPasskey">;

const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? "" : "s"}`;
const plural = (amount: number) => (amount === 1 ? "" : "s");

const section = { borderTop: "1px solid", borderColor: "divider", mt: 1, pt: 1.5, display: "flex", flexDirection: "column", gap: 1 } as const;
const tile = { backgroundColor: "action.hover", borderRadius: 1, px: 1.5, py: 1, display: "flex", flexDirection: "column", gap: 0.75 } as const;
const line = { display: "flex", alignItems: "center", gap: 1 } as const;

function SectionHeader({ label, summary }: { label: string; summary: string }) {
  return (
    <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
      <Typography color="text.primary" sx={{ fontWeight: 700 }}>{label}</Typography>
      <Typography color="text.muted">{summary}</Typography>
    </Box>
  );
}

function Account({ children }: { children: ReactNode }) {
  return (
    <Box sx={line}>
      <PersonOutlineIcon aria-hidden="true" fontSize="small" sx={{ color: "text.muted" }} />
      <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{children}</Typography>
    </Box>
  );
}

// Members stay closed until asked for.
function ExcludedGroup({ name, members }: { name: string; members: PolicyRowProps["groupMembers"][string] }) {
  const [open, setOpen] = useState(false);
  return (
    <Box sx={tile}>
      <ButtonBase disableRipple aria-expanded={open} onClick={() => setOpen(!open)} sx={{ ...line, width: "100%", justifyContent: "flex-start", textAlign: "left" }}>
        <GroupOutlinedIcon aria-hidden="true" fontSize="small" sx={{ color: "text.muted" }} />
        <Typography color="text.primary" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{name}</Typography>
        <Typography color="text.muted" sx={{ ml: "auto", whiteSpace: "nowrap" }}>{count(members.length, "member")}</Typography>
        <KeyboardArrowDownIcon aria-hidden="true" sx={{ color: "text.muted", transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
      </ButtonBase>
      {open && (
        <Box sx={{ borderTop: "1px solid", borderColor: "divider", pt: 0.75, display: "flex", flexDirection: "column", gap: 0.75 }}>
          {members.length ? members.map((user) => <Account key={user.id}>{accountLabel(user)}</Account>) : <Typography color="text.muted">No members.</Typography>}
        </Box>
      )}
    </Box>
  );
}

// Names what the policy excludes.
function Excluded({ status, names, groupMembers }: { status: PolicyStatus } & Pick<PolicyRowProps, "names" | "groupMembers">) {
  const { groups, users } = status.excluded;
  const name = (id: string) => names[id] ?? id;
  if (!groups.length && !users.length) {
    return <Box sx={section}><Typography color="text.muted">{status.policy ? "Excludes" : "Will exclude"} no one.</Typography></Box>;
  }
  return (
    <Box sx={section}>
      {!!groups.length && (
        <SectionHeader label={status.policy ? `Excluded group${plural(groups.length)}` : `Group${plural(groups.length)} to exclude`} summary={count(groups.length, "group")} />
      )}
      {groups.map((id) => <ExcludedGroup key={id} name={name(id)} members={groupMembers[id] ?? []} />)}
      {!!users.length && (
        <>
          <SectionHeader label={status.policy ? `Excluded account${plural(users.length)}` : `Account${plural(users.length)} to exclude`} summary={count(users.length, "account")} />
          <Box sx={tile}>
            {users.map((id) => <Account key={id}>{name(id)}</Account>)}
          </Box>
        </>
      )}
    </Box>
  );
}

// Names repeat, so options show the device ID.
const deviceLabel = (device: PolicyRowProps["devices"][number]) => `${device.displayName} (${device.deviceId})`;

function WithoutPasskey({ users }: { users: readonly EntraUser[] }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? users : users.slice(0, 3);
  return (
    <WarningNotice message="These accounts have no passkey or other phishing-resistant method yet. Once this policy is on, they can't connect to the PAW.">
      <Box component="ul" sx={{ m: 0, pl: 3, color: "text.secondary" }}>
        {shown.map((user) => (
          <Typography key={user.id} component="li" variant="body1">{user.userPrincipalName}</Typography>
        ))}
      </Box>
      {users.length > 3 && (
        <Button size="small" variant="text" onClick={() => setShowAll(!showAll)} sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}>
          {showAll ? "Show less" : `Show ${users.length - 3} more`}
        </Button>
      )}
    </WarningNotice>
  );
}

// A null status means Entra wasn't read.
function PolicyRow({ policyKey: key, status, names, groupMembers, checking, pawDeviceName, pawDevice, devices, selectedDevices, devicePicked, devicesFromPolicy, pickDevices, running, withoutPasskey }: PolicyRowProps) {
  const policy = status?.policy ?? null;
  // A changed pick shows as an update.
  const deviceHint = devicePicked
    ? selectedDevices.length ? null : "No device picked. Pick one to create or update the policies."
    : devicesFromPolicy
      ? selectedDevices.length ? null : "The policy in Entra allows only devices Entra no longer lists."
      : selectedDevices.length
        ? `The PAW's device: the newest one Entra lists under ${pawDeviceName}. Add others to allow them as well.`
        : `Entra lists no device named ${pawDeviceName} yet. Until one is picked, this policy allows no device.`;
  return (
    <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, backgroundColor: "background.paper", px: 1.5, py: 1, display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, flexWrap: "wrap" }}>
        <Typography color="text.primary" sx={{ fontWeight: 700 }}>{POLICIES[key].name}</Typography>
        <Typography color={policy?.state === "enabled" ? "success.main" : "text.muted"}>
          {!status ? (checking ? "Checking..." : "Status unknown") : policy ? STATE_LABEL[policy.state] : "Not created"}
        </Typography>
        <Box sx={{ flex: 1 }} />
        {policy && <ViewLink href={getConditionalAccessPolicyUrl(policy.id)} label={`Open ${POLICIES[key].name} in Entra`} />}
      </Box>
      <Typography color="text.secondary">{POLICIES[key].description}</Typography>
      {key === "phishingResistantMfa" && !!withoutPasskey?.length && (
        <WithoutPasskey users={withoutPasskey} />
      )}
      {status?.drift.map((difference) => (
        <Typography key={difference} color="warning.dark">Needs an update: {difference}</Typography>
      ))}
      {status && <Excluded status={status} names={names} groupMembers={groupMembers} />}
      {key === "blockOutsidePaw" && status && (
        <Box sx={section}>
          <SectionHeader label="Allowed devices" summary={count(selectedDevices.length, "device")} />
          <Autocomplete
            size="small"
            multiple
            options={devices}
            value={selectedDevices}
            onChange={(_, picked) => pickDevices(picked.map((option) => option.deviceId))}
            getOptionLabel={deviceLabel}
            getOptionKey={(option) => option.id}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            noOptionsText="Entra lists no devices"
            disabled={running}
            renderInput={(params) => <TextField {...params} placeholder={selectedDevices.length ? undefined : "No device"} inputProps={{ ...params.inputProps, "aria-label": "Allowed devices" }} />}
          />
          {pawDevice && !selectedDevices.includes(pawDevice) && (
            <WarningNotice message="Newest PAW device is not in the allowed list">
              <Typography color="text.secondary">{deviceLabel(pawDevice)} isn't among the allowed devices. Add it if the PAW was rebuilt.</Typography>
            </WarningNotice>
          )}
          {deviceHint && <Typography color={devicePicked ? "warning.dark" : "text.muted"}>{deviceHint}</Typography>}
        </Box>
      )}
    </Box>
  );
}

// Shown only while something needs fixing.
function PrerequisitesPanel({ privateContext }: UseConditionalAccessV2) {
  const { access, entraLicence, problem, checking, recheck } = privateContext;
  const refresh = (
    <Button size="small" variant="outlined" onClick={recheck} disabled={checking} sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}>
      {checking ? "Checking..." : "Refresh"}
    </Button>
  );
  const accessGap = access.status === "warning" || access.status === "error";
  const noLicence = entraLicence === "none";
  // Reopens when what needs fixing changes.
  const attention = `${access.status}:${noLicence}:${problem ?? ""}`;
  const [panel, setPanel] = useState<{ attention: string; open: boolean } | null>(null);
  if (panel?.attention !== attention) setPanel({ attention, open: true });
  if (!accessGap && !noLicence && !problem) return null;
  return (
    <CollapsiblePanel label="Prerequisites" id="conditional-access-v2-prerequisites" open={panel?.open ?? true} onToggle={() => setPanel((current) => current && { ...current, open: !current.open })}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {noLicence && (
          <WarningNotice
            message={
              <>
                This tenant has no Entra ID P1 licence, which Conditional Access needs (
                <ExternalLink href={CONDITIONAL_ACCESS_LICENCE_DOCS_URL} label="Open Conditional Access licence requirements">licence requirements</ExternalLink>
                ).
                <br />
                Get one or start a trial in{" "}
                <ExternalLink href={ENTRA_LICENCES_URL} label="Open licences in Entra">Entra → Billing → Licenses</ExternalLink>
                , then refresh.
              </>
            }
          >
            {refresh}
          </WarningNotice>
        )}
        {problem && <WarningNotice message={problem}>{refresh}</WarningNotice>}
        {accessGap && <AzureAccessCheck access={access} resourceAccess errorStyle />}
      </Box>
    </CollapsiblePanel>
  );
}

const SIGN_IN_LOGS_LABEL = { sent: "Sent to Log Analytics", "not-sent": "Not all sent to Log Analytics", "no-workspace": "No Log Analytics workspace" } as const;

function SignInLogsRow({ signInLogs, checking }: Pick<UseConditionalAccessV2["privateContext"], "signInLogs" | "checking">) {
  return (
    <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, backgroundColor: "background.paper", px: 1.5, py: 1, display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, flexWrap: "wrap" }}>
        <Typography color="text.primary" sx={{ fontWeight: 700 }}>Sign-in logs</Typography>
        <Typography color={signInLogs === "sent" ? "success.main" : "text.muted"}>
          {signInLogs ? SIGN_IN_LOGS_LABEL[signInLogs] : checking ? "Checking..." : "Status unknown"}
        </Typography>
      </Box>
      <Typography color="text.secondary">
        {"The "}
        <ExternalLink href={ENTRA_CONDITIONAL_ACCESS_INSIGHTS_URL} label="Open Conditional Access Insights and reporting in Entra">Insights and reporting page</ExternalLink>
        {" shows the impact of the policies from these logs. Only sign-ins after they are sent appear there."}
      </Typography>
      {signInLogs === "not-sent" && <Typography color="text.secondary">{SIGN_IN_LOGS_ACCESS}</Typography>}
      {signInLogs === "no-workspace" && <Typography color="text.secondary">Create the workspace on the Private Zeninstaller Environment card first.</Typography>}
    </Box>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseConditionalAccessV2) {
  const { statuses, checking, recheck, provisioning, running, canRun, run, error, access } = privateContext;
  const written = !!statuses && !statuses.some(needsWrite);
  const allOn = written && statuses.every((status) => status.policy?.state === "enabled");
  const toCreate = statuses?.filter((status) => !status.policy).length ?? 0;
  const toUpdate = statuses?.filter((status) => status.policy && status.drift.length).length ?? 0;
  const accessGap = access.status === "warning";
  const policySummary = error ? (accessGap ? "Needs access" : "Couldn't read policies")
    : !statuses ? (checking ? "Checking..." : "Status unknown")
      : `${toCreate} to create · ${toUpdate} to update · ${statuses.length - toCreate - toUpdate} existing`;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography variant="sectionLabel">Policies</Typography>
          <Typography color={error && !accessGap ? "error.main" : "text.muted"}>{policySummary}</Typography>
          <Button size="small" onClick={recheck} disabled={checking || running} sx={{ py: 0 }}>
            {checking ? "Checking..." : "Refresh"}
          </Button>
        </Box>
        {POLICY_KEYS.map((key) => (
          <PolicyRow key={key} policyKey={key} status={statuses?.find((status) => status.key === key) ?? null} {...privateContext} />
        ))}
        <SignInLogsRow signInLogs={privateContext.signInLogs} checking={checking} />
      </Box>

      {/* An access notice already explains a denied read. */}
      {error && access.status !== "checking" && !accessGap && <ErrorText>Couldn't read the policies from Entra: {error}</ErrorText>}

      <Box component="section" aria-label="Create" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <Button
            variant="contained"
            onClick={() => void run()}
            disabled={!canRun}
            startIcon={running ? <CircularProgress size={16} color="inherit" aria-hidden="true" /> : undefined}
          >
            {written && privateContext.signInLogs === "not-sent" ? "Send sign-in logs" : statuses?.some((status) => !status.policy) === false ? "Update policies" : "Create policies in report-only"}
          </Button>
          {provisioning.started && !running && (
            <Button size="small" onClick={provisioning.reset} sx={{ color: "text.muted", "&:hover": { color: "primary.main" } }}>
              ↩ Start over
            </Button>
          )}
        </Box>
        <ProvisioningProgress provisioning={provisioning} rowOfTask={() => undefined} />
      </Box>

      <DeploymentDetails provisioning={provisioning} footer={<ProcessRetryNotice started={provisioning.started} />} />
      {written && !allOn && (
        <Typography color="text.secondary">
          The policies are in Entra but not all are on. Turn them on in{" "}
          <ExternalLink href={ENTRA_CONDITIONAL_ACCESS_URL} label="Open Conditional Access policies in Entra">Entra → Conditional Access → Policies</ExternalLink>
          . Members of {PRIVILEGED_GROUP} who aren't on the PAW are blocked from then on.
        </Typography>
      )}
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const { baseCardContext, privateContext } = useConditionalAccessV2(appCtx);
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} privateContext={privateContext} blockedIntro={<Intro />}>
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
