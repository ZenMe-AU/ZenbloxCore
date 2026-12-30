/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactElement } from "react";
import { Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, IconButton, TextField, Typography } from "@mui/material";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { BREAK_GLASS_ALERT, CARD_DESCRIPTION } from "./config";
import { NO_BREAK_GLASS, emailsIn, isEmail, type LockItem } from "./logic";
import { useLockdown, type UseLockdown } from "./useLockdown";

const INTRO_POINTS = [
  "Work from top to bottom. The last items can lock people out.",
  "Add a member to BreakGlassUsers first, so you can get back in if something goes wrong.",
  "You need roles such as Conditional Access Administrator and Privileged Role Administrator in Entra, and Contributor in Azure.",
];

const column = { display: "flex", flexDirection: "column", gap: 1 } as const;

function Points({ points }: { points: readonly string[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 3, color: "text.secondary" }}>
      {points.map((point) => (
        <Typography key={point} component="li" variant="body1">{point}</Typography>
      ))}
    </Box>
  );
}

function Intro() {
  return (
    <Box>
      <Typography variant="body1" color="text.secondary">{CARD_DESCRIPTION}</Typography>
      <Points points={INTRO_POINTS} />
    </Box>
  );
}

// Shown only while something needs fixing.
function PrerequisitesPanel({ privateContext }: UseLockdown) {
  const { access, breakGlass, checking, recheck } = privateContext;
  const [open, setOpen] = useState(true);
  const accessGap = access.status === "warning" || access.status === "error";
  const noBreakGlass = breakGlass?.length === 0;
  if (!accessGap && !noBreakGlass) return null;
  return (
    <CollapsiblePanel label="Prerequisites" id="lockdown-prerequisites" open={open} onToggle={() => setOpen(!open)}>
      <Box sx={column}>
        {noBreakGlass && (
          <WarningNotice message={NO_BREAK_GLASS}>
            <Button size="small" variant="outlined" onClick={recheck} disabled={checking} sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}>
              {checking ? "Checking..." : "Refresh"}
            </Button>
          </WarningNotice>
        )}
        {accessGap && <AzureAccessCheck access={access} resourceAccess errorStyle />}
      </Box>
    </CollapsiblePanel>
  );
}

// What may cut someone off; none of it stops the lock.
function warnings({ breakGlass, finishFirst }: UseLockdown["privateContext"]): string[] {
  return [
    ...(breakGlass?.length && breakGlass.every((account) => account.globalAdministrator === false)
      ? ["No BreakGlassUsers member is an active Global Administrator, so they may not be able to undo an item."] : []),
    ...finishFirst,
  ];
}

function AlertRecipients({ recipients, locked, disabled }: { recipients: UseLockdown["privateContext"]["recipients"]; locked: boolean; disabled: boolean }) {
  const [text, setText] = useState("");
  // The clicked one goes back to text; what was being typed becomes a chip.
  const edit = (email: string) => {
    recipients.set(emailsIn([...recipients.emails.filter((other) => other !== email), text].join(" ")));
    setText(email);
  };
  return (
    <>
      <Autocomplete
        multiple
        freeSolo
        autoSelect // Leaving the field keeps what was typed.
        size="small"
        options={[] as string[]}
        value={recipients.emails}
        onChange={(_, emails) => recipients.set(emailsIn(emails.join(" ")))}
        inputValue={text}
        onInputChange={(_, typed, reason) => {
          const ended = reason === "input" && /[\s,;]/.test(typed);
          if (ended) recipients.set(emailsIn([...recipients.emails, typed].join(" ")));
          setText(ended ? "" : typed);
        }}
        disabled={locked || disabled}
        renderValue={(emails, getItemProps) => emails.map((email, index) => {
          const { key, ...chip } = getItemProps({ index });
          return <Chip key={key} {...chip} size="small" label={email} title="Click to edit" onClick={() => edit(email)} color={isEmail(email) ? "default" : "error"} />;
        })}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Recipients"
            placeholder={recipients.emails.length ? "" : "alice@example.com"}
            helperText={locked ? `To change them now, edit the action group ${BREAK_GLASS_ALERT} in the Azure portal.` : "Starts with the members' own email addresses. Press Enter after each address, or paste several. Click one to edit it."}
          />
        )}
      />
      {recipients.onlyBreakGlass && <WarningNotice message="Only BreakGlassUsers members get this email. Add someone else too: whoever takes over an account may also read, and delete, its email." />}
    </>
  );
}

function LockRow({ item, privateContext }: { item: LockItem; privateContext: UseLockdown["privateContext"] }) {
  const { runningKeys, failures, canRun, run } = privateContext;
  const [open, setOpen] = useState(false);
  const running = runningKeys.includes(item.key);
  const blocked = !canRun || running || !!item.waitsFor;
  const descriptionId = `lockdown-${item.key}`;
  const titleId = `${descriptionId}-title`;
  const detailsId = `${descriptionId}-details`;
  return (
    <Box component="li" sx={{ px: 1.5, py: 1, "& + li": { borderTop: "1px solid", borderColor: "divider" } }}>
      {/* The whole row opens it; a disabled checkbox lets the click through. */}
      <Box onClick={() => setOpen(!open)} sx={{ display: "flex", alignItems: "flex-start", gap: 1, cursor: "pointer" }}>
        {/* Ticked only once it is done. */}
        {running
          ? <CircularProgress size={20} aria-label={`Working on ${item.label}`} sx={{ m: "2px" }} />
          : <Checkbox size="small" sx={{ p: 0.25, "&.Mui-checked.Mui-disabled": { color: "success.main" } }} checked={item.locked} disabled={item.locked || blocked}
              slotProps={{ input: { "aria-labelledby": titleId, "aria-describedby": descriptionId } }} />}
        <Typography id={titleId} color="text.primary" sx={{ flex: 1, minWidth: 0 }}>{item.label}</Typography>
        <IconButton size="small" aria-expanded={open} aria-controls={detailsId} aria-label={`Details: ${item.label}`} sx={{ p: 0.25 }}>
          {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
        </IconButton>
      </Box>
      <Box id={descriptionId} sx={{ ...column, gap: 0.5, ml: 4 }}>
        <Typography color="text.muted">{item.description}</Typography>
        {!item.locked && item.waitsFor && <Typography color="text.secondary">{item.waitsFor}</Typography>}
        {!running && failures[item.key] && <ErrorText>{failures[item.key]}</ErrorText>}
      </Box>
      <Box id={detailsId} role="group" aria-label={`Details: ${item.label}`} hidden={!open}>
        {open && (
          <Box sx={{ ...column, ml: 4, mt: 1, pl: 1.25, borderLeft: "2px solid", borderColor: item.locked || blocked ? "divider" : "warning.main" }}>
            {item.action.type === "alert" && <AlertRecipients recipients={privateContext.recipients} locked={item.locked} disabled={running} />}
            <Points points={item.effects} />
            {item.undo && <Typography color="text.secondary">To undo: {item.undo}</Typography>}
            {!item.locked && !blocked && (
              <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                <Button onClick={() => setOpen(false)}>Cancel</Button>
                <Button variant="contained" color="warning" onClick={() => { setOpen(false); run(item.key); }}>Do this</Button>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseLockdown) {
  const { groups, checking, recheck, access, runningKeys, error, appContext } = privateContext;
  const unfinished = baseCardContext.unmetCardPrerequisites?.map((id) => {
    const card = appContext.cards[id];
    return card?.initialised ? card.title : id;
  }) ?? [];
  const found = warnings(privateContext);
  return (
    <Box sx={{ ...column, gap: 2 }}>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />
      {!!found.length && baseCardContext.lifecycle !== "complete" && <WarningNotice message="Check these first"><Points points={found} /></WarningNotice>}

      {!groups && (
        <Box component="section" aria-label="Checklist" sx={{ ...column, p: 1.5, border: "1px dashed", borderColor: "divider", borderRadius: 1 }}>
          {/* An access notice already explains a denied read. */}
          {unfinished.length ? <Typography color="text.secondary">The checklist needs these cards complete first: {unfinished.join(", ")}.</Typography>
            : error && access.status !== "checking" && access.status !== "warning" ? <ErrorText>{error}</ErrorText>
            : <Typography color="text.secondary">{checking || access.status === "checking" ? "Reading the settings for the checklist..." : "The checklist appears once the prerequisites above are fixed."}</Typography>}
        </Box>
      )}
      {groups?.map(({ label, advice, items }) => (
        <Box key={label} sx={column}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
            <Typography variant="sectionLabel">{label}</Typography>
            <Typography color="text.muted">{items.filter((item) => item.locked).length} of {items.length} done</Typography>
          </Box>
          {advice && <Typography color="text.secondary">{advice}</Typography>}
          <Box component="ul" aria-label={label} sx={{ m: 0, p: 0, listStyle: "none", border: "1px solid", borderColor: "divider", borderRadius: 1, backgroundColor: "background.paper" }}>
            {items.map((item) => <LockRow key={item.key} item={item} privateContext={privateContext} />)}
          </Box>
        </Box>
      ))}
      <Button size="small" onClick={recheck} disabled={checking || !!runningKeys.length} sx={{ alignSelf: "flex-start" }}>
        {checking ? "Checking..." : "Refresh"}
      </Button>
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const { baseCardContext, privateContext } = useLockdown(appCtx);
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} privateContext={privateContext} blockedIntro={<Intro />}>
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
