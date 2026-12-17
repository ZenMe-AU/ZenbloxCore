/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useRef, useState } from "react";
import { Box, ButtonBase, Collapse, IconButton, Link, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import BlockIcon from "@mui/icons-material/Block";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { alpha, useTheme } from "@mui/material/styles";
import type { CardStatus, CardChrome, CardId } from "../../types";
import { borderHoverTint, borderTint } from "../../config/styles";

const forceUnlockedCards = new Set<CardId>();

const STATUS_LABEL: Record<CardStatus, string> = {
  idle: "Not started",
  loading: "In progress",
  complete: "Complete",
  warning: "Warning",
  error: "Error",
  skipped: "Skipped",
  unavailable: "Unavailable",
  locked: "Locked",
};

export function StatusIcon({
  status,
  locked,
  iconColors,
  lockedIconColor,
}: {
  status: CardStatus;
  locked: boolean;
  iconColors: Record<CardStatus, string>;
  lockedIconColor: string;
}) {
  /*
   * Same muted grey as the blocked icon - unavailable is styled identically to
   * locked, the glyph is the only thing that tells them apart.
   */
  if (locked) return <BlockIcon aria-hidden="true" sx={{ typography: "caption", color: lockedIconColor }} />;
  const c = iconColors[status];
  switch (status) {
    case "complete":
      return <CheckCircleIcon aria-hidden="true" sx={{ typography: "caption", color: c }} />;
    case "unavailable":
    case "warning":
      return <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: c }} />;
    case "error":
      return <ErrorOutlineIcon aria-hidden="true" sx={{ typography: "caption", color: c }} />;
    default:
      return <RadioButtonUncheckedIcon aria-hidden="true" sx={{ typography: "caption", color: c }} />;
  }
}

/*
 * summary: Result value (when complete) or short prompt (when actionable) shown on the card face.
 * locked: Prerequisites unmet - the card still expands, but shows the requirements instead of
 * live content. unavailable: Broken from the start (e.g. missing config), not something to
 * unlock - same muted chrome as `locked` but with a warning icon, and summary/content stay visible.
 */
type Props = CardChrome & {
  title: string;
  action?: React.ReactNode;
  lockedIntro?: React.ReactNode;
  descriptionId?: string;
  children: React.ReactNode;
};

/*
 * Collapses to a compact summary, expands (accordion) to the full card. Unlike
 * StepWrapper, a locked card still expands — it shows what's missing instead of blocking.
 * Owns its own outer id/width — App just renders <Card {...cardProps(id)} title="…"> directly,
 * no separate wrapping Box.
 */
export default function Card({
  cardId,
  title,
  summary,
  status,
  locked: prerequisitesUnmet,
  requirements,
  expanded,
  onToggle,
  onRequirementClick,
  action,
  lockedIntro,
  descriptionId,
  children,
}: Props) {
  const theme = useTheme();
  const colors = theme.vars.palette.card;
  const [forceUnlockedId, setForceUnlockedId] = useState<CardId | null>(null);
  const forceUnlocked = forceUnlockedId === cardId || forceUnlockedCards.has(cardId);
  const locked = prerequisitesUnmet && !forceUnlocked;
  /*
   * locked and unavailable share the same muted chrome - the only visual
   * difference between them is the icon (padlock vs warning triangle).
   */
  const muted = locked || status === "unavailable";
  /*
   * Unlike locked, an unavailable card still shows its summary - that IS the
   * "here's what's wrong" message, not a prerequisite result worth hiding.
   */
  const headerSummary = locked
    ? requirements.map((requirement) => requirement.label).join(", ")
    : summary;
  const showSummary = !!headerSummary;
  const titleId = `card-title-${cardId}`;
  const contentId = `card-content-${cardId}`;
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  return (
    <Box
      id={`card-${cardId}`}
      sx={{
        boxSizing: "border-box",
        width: "100%",
        gridColumn: expanded ? "1 / -1" : "auto",
        maxWidth: "100%",
        border: "1px solid",
        borderColor: muted ? theme.vars.palette.divider : colors.border[status],
        borderRadius: theme.palette.card.radius,
        background: muted ? colors.mutedBackground : theme.vars.palette.background.paper,
        overflow: "hidden",
        boxShadow: colors.shadow,
        transition: "width 0.25s ease, border-color 0.2s, background 0.2s, box-shadow 0.2s",
        "&:hover": { boxShadow: colors.hoverShadow },
      }}
    >
      {/*
       * Header (always clickable, even when locked/unavailable) — single flex row with a
       * consistent base height so cards align whether or not they have a summary.
       */}
      <Box
        onPointerDown={(event) => {
          pointerStart.current = { x: event.clientX, y: event.clientY };
        }}
        onClick={(event) => {
          const start = pointerStart.current;
          pointerStart.current = null;
          const dragged = event.detail > 0 && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 2;
          const selection = dragged ? event.currentTarget.ownerDocument.getSelection() : null;
          if (selection && !selection.isCollapsed && selection.containsNode(event.currentTarget, true)) return;
          onToggle();
        }}
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: expanded ? "wrap" : "nowrap",
          gap: 1.25,
          px: 2,
          py: 1.5,
          minHeight: 80,
          boxSizing: "border-box",
          cursor: "pointer",
          background: muted ? undefined : borderTint(colors.border[status], theme.vars.palette.background.paper, 30),
          transition: "background 0.2s",
          "&:hover": {
            background: muted
              ? borderHoverTint(theme.palette.divider, theme.vars.palette.background.paper)
              : borderTint(colors.border[status], theme.vars.palette.background.paper, 45),
          },
        }}
      >
        <Typography
          component="h3"
          id={titleId}
          variant="inherit"
          sx={{ flex: expanded ? "1 1 240px" : 1, minWidth: 0, m: 0, fontWeight: "inherit" }}
        >
          <ButtonBase
            disableRipple
            aria-expanded={expanded}
            aria-controls={contentId}
            aria-describedby={descriptionId}
            sx={{
              display: "flex",
              width: "100%",
              minWidth: 0,
              justifyContent: "flex-start",
              gap: 1.25,
              textAlign: "left",
              "&.Mui-focusVisible": {
                outline: `2px solid ${theme.palette.primary.light}`,
                outlineOffset: 2,
                borderRadius: "8px",
                boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.12)}`,
              },
            }}
          >
            <StatusIcon status={status} locked={locked} iconColors={colors.icon} lockedIconColor={colors.lockedIcon} />
            <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: expanded ? "row" : "column", flexWrap: "wrap", alignItems: expanded ? "baseline" : "stretch", columnGap: 2, rowGap: 0.25 }}>
              <Typography
                component="span"
                sx={{
                  display: "block",
                  userSelect: "text",
                  typography: "body1",
                  fontWeight: 600,
                  color: muted ? colors.mutedText : theme.vars.palette.text.primary,
                  letterSpacing: 0,
                  whiteSpace: expanded ? "normal" : "nowrap",
                  overflowWrap: "anywhere",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                title={title}
                data-a11y-contrast-exception={muted ? "muted-card-title" : undefined}
              >
                {title}
              </Typography>
              {showSummary && (
                <Typography
                  component="span"
                  sx={{
                    display: "block",
                    typography: "body1",
                    color: locked ? colors.mutedText : colors.summary[status],
                    minWidth: 0,
                    maxWidth: "100%",
                    whiteSpace: expanded ? "normal" : "nowrap",
                    overflowWrap: "anywhere",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={headerSummary}
                >
                  {headerSummary}
                </Typography>
              )}
              <Box component="span" className="visually-hidden">
                {locked ? "Locked" : STATUS_LABEL[status]}
              </Box>
            </Box>
          </ButtonBase>
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexShrink: 0, ml: "auto" }}>
          {expanded && !muted && (
            <Box onClick={(e) => e.stopPropagation()} sx={{ display: "flex", alignItems: "center" }}>
              {action}
            </Box>
          )}
          <IconButton
            disableRipple
            size="small"
            aria-label={`${expanded ? "Collapse" : "Expand"} ${title}`}
            aria-expanded={expanded}
            aria-controls={contentId}
            aria-describedby={descriptionId}
            sx={{
              color: colors.mutedIcon,
              "&:hover": { color: colors.mutedIconHover },
              "&.Mui-focusVisible": {
                outline: `2px solid ${theme.palette.primary.light}`,
                outlineOffset: 1,
                borderRadius: "50%",
                boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.12)}`,
              },
            }}
          >
            {expanded ? (
              <ExpandLessIcon fontSize="small" aria-hidden="true" />
            ) : (
              <ExpandMoreIcon fontSize="small" aria-hidden="true" />
            )}
          </IconButton>
        </Box>
      </Box>

      {/*
       * Content - a locked card can show read-only intro copy, then what's missing,
       * without rendering the unusable interactive content underneath it.
       */}
      <Collapse in={expanded}>
        <Box
          id={contentId}
          role="region"
          aria-labelledby={titleId}
          sx={{ borderTop: `1px solid ${colors.contentDivider}`, px: 2.5, py: 2.5 }}
        >
          {locked ? (// TODO: Extract this section to detect and render locked state consistently across cards
            <>
              {lockedIntro && <Box sx={{ mb: 2 }}>{lockedIntro}</Box>}
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.75,
                  px: 1.75,
                  py: 1.5,
                  background: colors.requirementPanel,
                  border: `1px solid ${theme.vars.palette.divider}`,
                  borderRadius: "8px",
                }}
              >
                <Typography
                  sx={{
                    typography: "body1",
                    color: theme.vars.palette.text.secondary,
                  }}
                >
                  Complete these setup steps first. Select a step to open its card, or{" "}
                  <Link
                    component="button"
                    type="button"
                    onClick={() => {
                      forceUnlockedCards.add(cardId);
                      setForceUnlockedId(cardId);
                    }}
                  >
                    click here to force unlock this card.
                  </Link>
                </Typography>
                {requirements.map((r) => (
                  <ButtonBase
                    key={r.label}
                    component="button"
                    onClick={() => onRequirementClick(r.target)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.5,
                      width: "100%",
                      justifyContent: "flex-start",
                      cursor: "pointer",
                      borderRadius: "6px",
                      px: 0.75,
                      py: 0.4,
                      mx: -0.75,
                      transition: "background 0.15s",
                      "&:hover": { background: colors.requirementHover },
                    }}
                  >
                    <ChevronRightIcon
                      aria-hidden="true"
                      sx={{ typography: "caption", color: colors.requirementText, flexShrink: 0 }}
                    />
                    <Typography
                      component="span"
                      className="req-label"
                      sx={{ typography: "body1", color: colors.requirementText, fontWeight: 500 }}
                    >
                      {r.label}
                    </Typography>
                  </ButtonBase>
                ))}
              </Box>
            </>
          ) : (
            <>
              {prerequisitesUnmet && forceUnlocked && (
                <Typography role="status" color="warning.main" sx={{ mb: 2 }}>
                  This card is force-unlocked; its prerequisites are still incomplete.
                </Typography>
              )}
              {children}
            </>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}
