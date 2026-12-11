/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactElement } from "react";
import {
  Box, Button, ButtonBase, Collapse, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import type { AppContext } from "../../appContext";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText";
import InsufficientAccess from "../../components/InsufficientAccess/InsufficientAccess";
import RefreshButton from "../../components/RefreshButton";
import ViewLink from "../../components/ViewLink";
import { getEntraUsersUrl } from "../../logic/consoleUrls";
import SetAccessPass from "./SetAccessPass";
import { PAGE_SIZE } from "./stateMachine";
import { useAccessPassV2 } from "./useAccessPassV2";
import type { UseAccessPassV2 } from "./types";

function Intro() {
  return (
    <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
      Create a one-hour Temporary Access Pass in Microsoft Entra.
      Existing Passwords and sign-in methods are removed so that the user must user the new access pass to authenticate.
    </Typography>
  );
}

function PrerequisitesPanel({ baseCardContext, privateContext }: UseAccessPassV2) {
  const {
    usersError, membership, membershipError, retryMembershipCheck,
    resetPrerequisiteWarning, resetPrerequisitesChecking, retryResetPrerequisites,
  } = privateContext;
  const lifecycle = baseCardContext.lifecycle;
  const needsAttention = !!usersError || !!resetPrerequisiteWarning || membership === "error" || membership === "non-member" || membership === "external";
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: needsAttention });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: needsAttention });
  }
  return (
    <CollapsiblePanel label="Prerequisites" id="access-pass-v2-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {resetPrerequisitesChecking && <Typography role="status" color="text.secondary">Checking access-pass prerequisites...</Typography>}
        {resetPrerequisiteWarning && (
          <>
            <Typography role="status" color="warning.main">{resetPrerequisiteWarning}</Typography>
            <Button size="small" variant="outlined" disabled={resetPrerequisitesChecking} onClick={retryResetPrerequisites}>
              Recheck Permissions
            </Button>
          </>
        )}
        <Typography color="text.secondary">
          Card completion validates internal PrivilegedAccounts membership, not permission to reset access passes.
          This read-only policy check does not verify permission to remove sign-in methods or reset a particular user's password; Microsoft Graph checks those during creation.
        </Typography>
        {usersError && (
          <>
            <ErrorText>{usersError}</ErrorText>
            <Typography color="text.secondary">
              Check that the signed-in account can read users and that Azure has the required Microsoft Graph permissions, then refresh users.
            </Typography>
          </>
        )}
        {(membership === "non-member" || membership === "external") && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography color="text.secondary">Only internal PrivilegedAccounts members can complete this card.</Typography>
            <Button size="small" variant="outlined" onClick={retryMembershipCheck}>Retry Access Check</Button>
          </Box>
        )}
        {membership === "error" && (
          <>
            <Typography color="text.secondary">Card completion is unavailable until account can be verified.</Typography>
            <InsufficientAccess membership="error" membershipError={membershipError} onRetry={retryMembershipCheck} />
          </>
        )}
      </Box>
    </CollapsiblePanel>
  );
}

function ResultsPanel({ baseCardContext, privateContext }: UseAccessPassV2) {
  const lifecycle = baseCardContext.lifecycle;
  const [panel, setPanel] = useState({ lifecycle, open: lifecycle === "complete" });
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: lifecycle === "complete" });
  }
  return (
    <CollapsiblePanel label="Results" id="access-pass-v2-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Typography role="status">{privateContext.membership === "member"
        ? "Internal privileged (administrator) account validated" : "Internal administrator account not yet validated"}</Typography>
    </CollapsiblePanel>
  );
}

function CardContentMain({ baseCardContext, privateContext, appStore }: UseAccessPassV2 & { appStore: AppContext }) {
  const [usersOpen, setUsersOpen] = useState(true);
  const {
    users, usersLoading, usersError, currentPage, pageInput, totalPages, visiblePages, error,
    dispatch, identity, canSetAccessPass, goToPage, refresh,
  } = privateContext;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />
      {error && error !== usersError && <ErrorText>{error}</ErrorText>}
      <Box sx={{
        backgroundColor: "background.default", border: "1px solid", borderColor: "divider", borderRadius: 1,
        px: 2, py: 1.5, display: "flex", flexDirection: "column", gap: 1.25,
      }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <ButtonBase
            aria-expanded={usersOpen}
            aria-controls="access-pass-v2-users"
            onClick={() => setUsersOpen((open) => !open)}
            sx={{ minHeight: 44, gap: 0.75, px: 0.5 }}
          >
            <KeyboardArrowDownIcon aria-hidden="true" sx={{ color: "text.muted", transform: usersOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
            <Typography variant="sectionLabel">User accounts</Typography>
          </ButtonBase>
          <RefreshButton ariaLabel="Refresh users" busy={usersLoading} result={null} onClick={refresh} disabled={!privateContext.identityKey}
            sx={{ "&.refresh-button": { minWidth: 44, minHeight: 44 } }} />
        </Box>
        <Collapse in={usersOpen}>
          <Box id="access-pass-v2-users" role="region" aria-label="User accounts" sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
            {users.length === 0 && !usersError && (
              <Typography color="text.secondary" role="status">
                {!privateContext.identityKey ? "Sign in with Azure login 2 to load users." : usersLoading ? "Loading users..." : "No users were found in the selected tenant."}
              </Typography>
            )}
            {users.length > 0 && identity && (
              <TableContainer sx={{ display: usersError ? "none" : undefined, border: "1px solid", borderColor: "divider", borderRadius: 1, backgroundColor: "background.paper", overflowX: "auto" }}>
                <Table size="small" sx={{ minWidth: 640 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>UPN</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.map((user, index) => (
                      <SetAccessPass key={`${identity.key}:${user.id}`} appStore={appStore} identity={identity} user={user}
                        enabled={canSetAccessPass}
                        visible={!usersError && index >= (currentPage - 1) * PAGE_SIZE && index < currentPage * PAGE_SIZE}
                        baseCardContext={baseCardContext} privateContext={privateContext}
                      />
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {totalPages > 1 && !usersError && (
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
      <ResultsPanel baseCardContext={baseCardContext} privateContext={privateContext} />
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = useAccessPassV2(appCtx);
  return (
    <BaseCard baseCardContext={card.baseCardContext} appContext={card.privateContext.appContext} privateContext={card.privateContext} blockedIntro={<Intro />}
      action={<ViewLink href={getEntraUsersUrl()} label="Open Entra users list" />}>
      <CardContentMain {...card} appStore={appCtx} />
    </BaseCard>
  );
}

export default CardEntrypoint;
