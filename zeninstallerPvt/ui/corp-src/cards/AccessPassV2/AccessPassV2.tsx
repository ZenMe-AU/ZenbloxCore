/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactElement, type ReactNode } from "react";
import {
  Box, Button, ButtonBase, Collapse, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import type { AppContext } from "../../appContext";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import ViewLink from "../../components/ViewLink/ViewLink";
import { getEntraGroupsUrl, getEntraPimUrl, getEntraUsersUrl } from "../../logic/consoleUrls";
import { getEntraGroupIdUrl } from "./consoleUrls";
import { newCorrelationId } from "./logic";
import SetAccessPass from "./SetAccessPass";
import { PAGE_SIZE } from "./stateMachine";
import { SOURCE_LABEL } from "./status";
import { useAccessPassV2, getIssue, getHookContextJson } from "./useAccessPassV2";
import type { UseAccessPassV2 } from "./types";
import type { Issue, IssueKind } from "./types";

function Intro() {
  return (
    <Typography color="text.secondary">
      This card resets selected user's password and creates a one-hour Temporary Access Pass in Microsoft Entra ID. All existing MFA methods are removed so that the user must use the new access pass to authenticate.
      This step is recorded in non editable security logs that can be viewed at <ExternalLink href={"//TODO: Link to log Analytics workspace that was created in core_infra_v2 card."} label="Authentication Log Analytics Workbook">Authentication Log Analytics Workbook</ExternalLink>.
    </Typography>
  );
}

const checks = (issue: Issue) => issue.sources.map((source) => SOURCE_LABEL[source]).join(", ");

// Display content per issue kind; the resolver's `guidance` is only for developers and logs.
function PrerequisitesPanel({ privateContext }: { privateContext: UseAccessPassV2 }) {
  const { facts, privilegedGroupId, baseCardContext } = privateContext;
  const issue = getIssue(facts);
  const lifecycle = baseCardContext.lifecycle;
  const needsAttention = !!issue;
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: needsAttention });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: needsAttention });
  }
  return (
    <CollapsiblePanel label="Prerequisites" id="access-pass-v2-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {issue && (
          <Typography role={issue.severity === "error" ? "alert" : "status"} data-issue={issue.kind} color={`${issue.severity}.main`}>
            {issue.kind === "consent" && (
              <>Microsoft Graph consent is missing for this app. Sign in again on the{" "}
                <Link href="#card-azure_login_v2">Azure login card</Link> and accept the consent prompt, then refresh.</>
            )}
            {issue.kind === "role" && (
              <>Your account cannot read {checks(issue)}. Activate an eligible Entra role, such as Global Reader, in{" "}
                <ExternalLink href={getEntraPimUrl()} label="Privileged Identity Management">PIM</ExternalLink>, then refresh.</>
            )}
            {issue.kind === "failed" && (
              <>Could not check {checks(issue)}. Details are in the browser console. Refresh to try again.</>
            )}
            {issue.kind === "tapDisabled" && (
              <>Temporary Access Pass is disabled in this tenant. Creating a pass enables it if your account can manage the authentication-methods policy.</>
            )}
            {issue.kind === "notMember" && (
              <>You must sign in with an internal account that is a member of the{" "}
                {privilegedGroupId ? (
                  <ExternalLink href={getEntraGroupIdUrl(privilegedGroupId)} label="PrivilegedAccounts group">PrivilegedAccounts group</ExternalLink>
                ) : (
                  <ExternalLink href={getEntraGroupsUrl()} label="PrivilegedAccounts group">PrivilegedAccounts group</ExternalLink>
                )}
                , which automatically marks this card as complete.</>
            )}
          </Typography>
        )}
        <Typography color="text.secondary">
          Card completion validates internal PrivilegedAccounts membership, not permission to reset access passes.
          This read-only policy check does not verify permission to remove sign-in methods or reset a particular user's password; Microsoft Graph checks those during creation.
        </Typography>
      </Box>
    </CollapsiblePanel>
  );
}

function ResultsPanel({ privateContext }: { privateContext: UseAccessPassV2 }) {
  const lifecycle = privateContext.baseCardContext.lifecycle;
  const [panel, setPanel] = useState({ lifecycle, open: lifecycle === "complete" });
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: lifecycle === "complete" });
  }
  return (
    <CollapsiblePanel label="Results" id="access-pass-v2-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      {lifecycle === "complete" ? (
        <Typography role="status" color="card.summary.complete" align="center">
          Card marked as complete because you are logged in with an internal privileged user account.
        </Typography>
      ) : (
        <Typography role="status" color="card.summary.warning" align="center">
          This card is not complete. See Prerequisites.
        </Typography>
      )}
    </CollapsiblePanel>
  );
}

function CardContentMain({ privateContext, appStore }: { privateContext: UseAccessPassV2; appStore: AppContext }) {
  const { baseCardContext } = privateContext;
  const complete = baseCardContext.lifecycle === "complete";
  const [usersPanel, setUsersPanel] = useState({ complete, open: !complete });
  if (usersPanel.complete !== complete) {
    setUsersPanel({ complete, open: complete ? false : usersPanel.open });
  }
  const usersOpen = usersPanel.open;
  const {
    users, usersLoading, facts, currentPage, pageInput, totalPages, visiblePages, error,
    dispatch, identity, canSetAccessPass, goToPage, refresh, refreshing,
  } = privateContext;
  const azureLogin = privateContext.appContext.cards.azure_login_v2;
  const azureLoginTitle = azureLogin?.initialised ? azureLogin.title : "Azure";
  const usersFailed = facts.users.status === "failed";
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <Intro />
      <PrerequisitesPanel privateContext={privateContext} />
      {error && <ErrorText>{error}</ErrorText>}
      <Box sx={{
        backgroundColor: "background.default", border: "1px solid", borderColor: "divider", borderRadius: 1,
        px: 1, py: 0.5, display: "flex", flexDirection: "column",
      }}>
        <Box sx={{ display: "flex", alignItems: "center" }}>
          <ButtonBase
            aria-expanded={usersOpen}
            aria-controls="access-pass-v2-users"
            onClick={() => setUsersPanel((panel) => ({ ...panel, open: !panel.open }))}
            sx={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "flex-start", gap: 0.75, px: 0.5 }}
          >
            <KeyboardArrowDownIcon aria-hidden="true" sx={{ color: "text.muted", transform: usersOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
            <Typography variant="sectionLabel">User accounts</Typography>
          </ButtonBase>
          <RefreshButton busy={refreshing} result={null} onClick={() => refresh(newCorrelationId())} disabled={!privateContext.identityKey}
            sx={{ "&.refresh-button": { minWidth: 44, minHeight: 44 } }} />
        </Box>
        <Collapse in={usersOpen}>
          <Box id="access-pass-v2-users" role="region" aria-label="User accounts" sx={{ display: "flex", flexDirection: "column", gap: 1.25, pt: 1.25 }}>
            {users.length === 0 && !usersFailed && (
              <Typography color="text.secondary" role="status">
                {!privateContext.identityKey ? `Sign in with ${azureLoginTitle} to load users.` : usersLoading ? "Loading users..." : "No users were found in the selected tenant."}
              </Typography>
            )}
            {users.length > 0 && identity && (
              <TableContainer sx={{ display: usersFailed ? "none" : undefined, border: "1px solid", borderColor: "divider", borderRadius: 1, backgroundColor: "background.paper", overflowX: "auto" }}>
                <Table size="small" sx={{ minWidth: 640 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell >Name</TableCell>
                      <TableCell >UPN</TableCell>
                      <TableCell align="right" >Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.map((user, index) => (
                      <SetAccessPass key={`${identity.key}:${user.id}`} appStore={appStore} identity={identity} user={user}
                        enabled={canSetAccessPass}
                        visible={!usersFailed && index >= (currentPage - 1) * PAGE_SIZE && index < currentPage * PAGE_SIZE}
                        privateContext={privateContext}
                      />
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {totalPages > 1 && !usersFailed && (
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
                <Box sx={{ display: "flex", gap: 0.5 }}>
                  <Button variant="outlined" disabled={currentPage === 1} onClick={() => dispatch({ type: "page", page: currentPage - 1, totalPages })}>Prev</Button>
                  {visiblePages.map((page) => (
                    <Button key={page} variant={page === currentPage ? "contained" : "outlined"}
                      aria-current={page === currentPage ? "page" : undefined} onClick={() => dispatch({ type: "page", page, totalPages })}>{page}</Button>
                  ))}
                  <Button variant="outlined" disabled={currentPage === totalPages} onClick={() => dispatch({ type: "page", page: currentPage + 1, totalPages })}>Next</Button>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                  <Typography color="text.secondary">Page {currentPage} of {totalPages}</Typography>
                  <TextField value={pageInput} onChange={(event) => dispatch({ type: "page-input", value: event.target.value })}
                    onKeyDown={(event) => { if (event.key === "Enter") goToPage(); }} placeholder="Page"
                    inputProps={{ "aria-label": "Go to user page", inputMode: "numeric", style: { width: 48 } }} />
                  <Button variant="outlined" onClick={goToPage}>Go</Button>
                </Box>
              </Box>
            )}
          </Box>
        </Collapse>
      </Box>
      <ResultsPanel privateContext={privateContext} />
    </Box>
  );
}

function OpenEntraUsersButton() {
  return <ViewLink href={getEntraUsersUrl()} label="Open Entra users list" />;
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = useAccessPassV2(appCtx);
  return (
    <BaseCard baseCardContext={{ ...card.baseCardContext, getHookContextJson: () => getHookContextJson(card) }} appContext={card.appContext} privateContext={card} blockedIntro={<Intro />}
      ribbonButtonsPanel={<OpenEntraUsersButton />}>
      <CardContentMain privateContext={card} appStore={appCtx} />
    </BaseCard>
  );
}

export default CardEntrypoint;
