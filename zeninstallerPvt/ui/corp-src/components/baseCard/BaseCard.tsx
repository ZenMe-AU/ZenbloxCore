/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState, type ReactNode, Component } from "react";
import { Box, Button, ButtonBase, CircularProgress, Collapse, Link, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import BlockIcon from "@mui/icons-material/Block";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { alpha, useTheme } from "@mui/material/styles";
import type { AppContext } from "../../appContext";
import { borderHoverTint, borderTint } from "../../config/styles";
import type { BaseCardContext, Lifecycle } from "./basecardlifecycle";
import type { StateDiagramLayout } from "./StateDiagram/StateDiagram";
import CardInfo from "./CardInfo";

/**
 * Error Boundary for BaseCard Components
 * Reusable error boundary that catches render errors in any BaseCard sub-component.
 * Shows a friendly error message and prevents the entire card from crashing.
 */
interface BaseCardErrorBoundaryProps {
  children: ReactNode;
  label?: string;
  cardInfoId?: string;
}

class BaseCardErrorBoundary extends Component<BaseCardErrorBoundaryProps, { hasError: boolean }> {
  constructor(props: BaseCardErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    if (this.props.cardInfoId) {
      console.error("BaseCard: section render failed", {
        cardId: this.props.cardInfoId, section: "card info",
        correlationId: crypto.randomUUID().replaceAll("-", ""), systemInitiated: true,
      });
      return;
    }
    console.error(`Error in BaseCard ${this.props.label ? `(${this.props.label})` : "component"}:`, error);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.cardInfoId) {
        return (
          <Box role="alert">
            <Typography>Couldn't display card info.</Typography>
            <Button onClick={() => this.setState({ hasError: false })}>Try displaying again</Button>
          </Box>
        );
      }
      return (
        <Box sx={{ p: 1, display: "flex", alignItems: "center", gap: 1 }}>
          <ErrorOutlineIcon sx={{ color: "error.main" }} />
          <Typography sx={{ color: "error.main" }}>
            {this.props.label ? `Error in ${this.props.label}` : "Component error"}
          </Typography>
        </Box>
      );
    }
    return this.props.children;
  }
}

export { BaseCardErrorBoundary };

/**
 * Props for card entrypoint components.
 * All cards use this interface to accept AppContext as a prop in JSX syntax.
 * Example: `function MyCard({ appCtx }: CardEntrypointProps): ReactElement { ... }`
 */
export interface CardEntrypointProps {
  appCtx: AppContext;
}

type Props<StateId extends string> = {
  baseCardContext: BaseCardContext<StateId>;
  appContext?: ReturnType<AppContext["getSnapshot"]>;
  privateContext?: object;
  expanded?: boolean;
  onToggle?: () => void;
  ribbonButtonsPanel?: ReactNode;
  action?: ReactNode;
  descriptionId?: string;
  children: ReactNode;
  blockedIntro?: ReactNode;
  blockedContent?: ReactNode;
  loadingContent?: ReactNode;
  stateDiagramLayout?: StateDiagramLayout<StateId>;
};

const lifecycleLabels: Record<Lifecycle, string> = {
  blocked: "Blocked",
  loading: "Checking prerequisites",
  ready: "Ready",
  action: "Action",
  commit: "Commit",
  complete: "Complete",
  error: "Error",
  forceUnlocked: "Force unlocked",
};


export default function BaseCard<StateId extends string = Lifecycle>({
  baseCardContext, appContext, privateContext, expanded, onToggle, ribbonButtonsPanel, action, descriptionId, children,
  blockedIntro, blockedContent, loadingContent, stateDiagramLayout,
}: Props<StateId>) {
  const [localExpanded, setLocalExpanded] = useState(false);
  // Every action must be logged, so cards are locked without Application Insights unless force-unlocked.
  const monitoring = appContext?.monitoring ?? true;
  const isExpanded = expanded ?? localExpanded;
  const toggle = useCallback(() => {
    if (onToggle) onToggle();
    else setLocalExpanded((value) => !value);
  }, [onToggle]);
  const { cardId, title, summary, lifecycle: cardLifecycle } = baseCardContext;
  const [displayLifecycle, setDisplayLifecycle] = useState<{ source: Lifecycle; current: Lifecycle }>(() => ({
    source: cardLifecycle,
    current: cardLifecycle,
  }));
  if (displayLifecycle.source !== cardLifecycle) {
    setDisplayLifecycle({ source: cardLifecycle, current: cardLifecycle });
  }
  const controlled = !!baseCardContext.setForceUnlocked;
  const forceUnlocked = controlled ? !!baseCardContext.forceUnlocked : displayLifecycle.current === "forceUnlocked";
  // A card-controlled override ends once prerequisites are met. Its lifecycle can't tell us: unlocking already leaves "blocked".
  const prerequisitesMet = baseCardContext.unmetCardPrerequisites?.length === 0;
  useEffect(() => {
    if (monitoring && prerequisitesMet && baseCardContext.forceUnlocked) baseCardContext.setForceUnlocked?.(false);
  }, [monitoring, prerequisitesMet, baseCardContext.forceUnlocked, baseCardContext.setForceUnlocked]);
  const lifecycle = controlled
    ? forceUnlocked && cardLifecycle === "blocked" ? "forceUnlocked" : monitoring || forceUnlocked ? cardLifecycle : "blocked"
    : monitoring || forceUnlocked ? displayLifecycle.current : "blocked";
  const theme = useTheme();
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number } | null>(null);
  const [showCardInfo, setShowCardInfo] = useState(false);
  const colors = theme.vars.palette.card;
  const colorKey = lifecycle === "blocked" ? "idle" : lifecycle === "forceUnlocked" || lifecycle === "ready" || lifecycle === "action" || lifecycle === "commit" ? "warning" : lifecycle;
  const muted = lifecycle === "blocked";
  const titleId = `card-title-${cardId}`;
  const contentId = `card-content-${cardId}`;
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.shiftKey || event.key.toLowerCase() !== "c" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && (
        event.target.isContentEditable
        || event.target.matches("input, textarea, select")
        || event.target.closest('[role="dialog"]')
      )) return;
      event.preventDefault();
      if (event.target instanceof Node && document.getElementById(contentId)?.contains(event.target)) {
        document.getElementById(titleId)?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
      }
      toggle();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [contentId, isExpanded, titleId, toggle]);
  const iconColor = colors.icon[colorKey];
  const icon = muted
    ? <BlockIcon aria-hidden="true" sx={{ typography: "caption", color: colors.lockedIcon }} />
    : lifecycle === "loading"
      ? <CircularProgress size={16} aria-hidden="true" sx={{ color: iconColor }} />
      : lifecycle === "complete"
        ? <CheckCircleIcon aria-hidden="true" sx={{ typography: "caption", color: iconColor }} />
        : lifecycle === "error"
          ? <ErrorOutlineIcon aria-hidden="true" sx={{ typography: "caption", color: iconColor }} />
          : lifecycle === "forceUnlocked"
            ? <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: iconColor }} />
            : <RadioButtonUncheckedIcon aria-hidden="true" sx={{ typography: "caption", color: iconColor }} />;

  function setForceUnlock(value: boolean) {
    if (baseCardContext.setForceUnlocked) baseCardContext.setForceUnlocked(value);
    else setDisplayLifecycle({ source: cardLifecycle, current: value ? "forceUnlocked" : cardLifecycle });
  }

  const forceUnlockNotice = (
    <Typography role="status" sx={{ mb: 2 }}>
      <Link component="button" type="button" color="warning.main" onClick={() => setForceUnlock(false)}>
        {controlled ? "This card is force-unlocked; prerequisite checks are overridden." : "This card is force-unlocked; its prerequisites are still incomplete."} (Click to undo)
      </Link>
    </Typography>
  );

  const defaultLoadingContent = (
    <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <CircularProgress size={20} aria-hidden="true" />
      <Typography>Loading...</Typography>
    </Box>
  );

  const blockedPrerequisites = baseCardContext.unmetCardPrerequisites ?? [];
  // opens the card (cards keep their own expanded state, so through its title button) and scrolls to it.
  const openPrerequisite = (id: string) => {
    const card = document.getElementById(`card-${id}`);
    const titleButton = card?.querySelector<HTMLButtonElement>("h3 button");
    if (titleButton?.getAttribute("aria-expanded") === "false") titleButton.click();
    titleButton?.focus({ preventScroll: true });
    card?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
  };
  const defaultBlockedContent = (
    <>
      {blockedIntro && <Box sx={{ mb: 2 }}>{blockedIntro}</Box>}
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
        <Typography sx={{ typography: "body1", color: theme.vars.palette.text.secondary }}>
          The following prerequisites are incomplete, or{" "}
          <Link component="button" type="button" onClick={() => setForceUnlock(true)}>
            click here to force unlock this card.
          </Link>
        </Typography>
        {blockedContent ?? blockedPrerequisites.map((id, index) => {
          const card = Object.entries(appContext?.cards ?? {}).find(([registeredId]) => registeredId === id)?.[1];
          return card?.initialised ? (
            <Link key={`${index}-${id}`} component="button" type="button" onClick={() => openPrerequisite(id)} sx={{ alignSelf: "flex-start", fontWeight: 500 }}>
              {card.title} ({id})
            </Link>
          ) : (
            <Typography key={`${index}-${id}`} sx={{ typography: "body1", color: colors.requirementText, fontWeight: 500 }}>
              {id}
            </Typography>
          );
        })}
      </Box>
    </>
  );

  function RibbonButtonPanel() {
    return (
      isExpanded && ribbonButtonsPanel && (
        <Box
          onClick={(event) => event.stopPropagation()}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            px: 1,
            py: 0.5,
            borderRight: `1px solid ${colors.mutedIcon}`,
            mr: 0.5,
          }}
        >
          {ribbonButtonsPanel}
        </Box>
      )
    );
  }

  function RibbonHeader() {
    return (
      <Box
        onContextMenu={isExpanded ? (event) => {
          event.preventDefault();
          setContextMenu({ mouseX: event.clientX + 2, mouseY: event.clientY - 6 });
        } : undefined}
        onPointerDown={(event) => {
          pointerStart.current = { x: event.clientX, y: event.clientY };
        }}
        onClick={(event) => {
          const start = pointerStart.current;
          pointerStart.current = null;
          const dragged = event.detail > 0 && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 2;
          const selection = dragged ? event.currentTarget.ownerDocument.getSelection() : null;
          if (selection && !selection.isCollapsed && selection.containsNode(event.currentTarget, true)) return;
          toggle();
        }}
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: isExpanded ? "wrap" : "nowrap",
          gap: 1.25,
          px: 2,
          py: 1.5,
          minHeight: 80,
          boxSizing: "border-box",
          cursor: "pointer",
          background: muted ? undefined : borderTint(colors.border[colorKey], theme.vars.palette.background.paper, 30),
          transition: "background 0.2s",
          "&:hover": {
            background: muted
              ? borderHoverTint(theme.palette.divider, theme.vars.palette.background.paper)
              : borderTint(colors.border[colorKey], theme.vars.palette.background.paper, 45),
          },
        }}
      >
        <Typography component="h3" id={titleId} variant="inherit" sx={{ flex: isExpanded ? "1 1 240px" : 1, minWidth: 0, m: 0, fontWeight: "inherit" }}>
          <ButtonBase
            disableRipple
            aria-expanded={isExpanded}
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
            {icon}
            <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: isExpanded ? "row" : "column", flexWrap: "wrap", alignItems: isExpanded ? "baseline" : "stretch", columnGap: 2, rowGap: 0.25 }}>
              <Typography
                component="span"
                sx={{
                  display: "block",
                  userSelect: "text",
                  typography: "body1",
                  fontWeight: 600,
                  color: muted ? colors.mutedText : theme.vars.palette.text.primary,
                  letterSpacing: 0,
                  whiteSpace: isExpanded ? "normal" : "nowrap",
                  overflowWrap: "anywhere",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                title={title}
              >
                {title}
              </Typography>
              {summary && (
                <Typography
                  component="span"
                  sx={{
                    display: "block",
                    typography: "body1",
                    color: muted ? colors.mutedText : colors.summary[colorKey],
                    minWidth: 0,
                    maxWidth: "100%",
                    whiteSpace: isExpanded ? "normal" : "nowrap",
                    overflowWrap: "anywhere",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={summary}
                >
                  {summary}
                </Typography>
              )}
            </Box>
          </ButtonBase>
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexShrink: 0, ml: "auto" }}>
          <BaseCardErrorBoundary label="ribbon buttons">
            <RibbonButtonPanel />
          </BaseCardErrorBoundary>
          <Box sx={{ display: "flex", alignItems: "center", color: colors.mutedIcon }}>
            {isExpanded ? <ExpandLessIcon fontSize="small" aria-hidden="true" /> : <ExpandMoreIcon fontSize="small" aria-hidden="true" />}
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      id={`card-${cardId}`}
      sx={{
        boxSizing: "border-box",
        width: "100%",
        gridColumn: isExpanded ? "1 / -1" : "auto",
        maxWidth: "100%",
        border: "1px solid",
        borderColor: muted ? theme.vars.palette.divider : colors.border[colorKey],
        borderRadius: theme.palette.card.radius,
        background: muted ? colors.mutedBackground : theme.vars.palette.background.paper,
        overflow: "hidden",
        boxShadow: colors.shadow,
        transition: "width 0.25s ease, border-color 0.2s, background 0.2s, box-shadow 0.2s",
        "&:hover": { boxShadow: colors.hoverShadow },
      }}
    >
      {contextMenu && (
        <Menu
          open
          onClose={() => setContextMenu(null)}
          anchorReference="anchorPosition"
          anchorPosition={{ top: contextMenu.mouseY, left: contextMenu.mouseX }}
        >
          <MenuItem
            role="menuitemcheckbox"
            aria-checked={showCardInfo}
            onClick={() => {
              setShowCardInfo((visible) => !visible);
              setContextMenu(null);
            }}
          >
            <ListItemIcon>
              {showCardInfo ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
            </ListItemIcon>
            <ListItemText>{showCardInfo ? "Hide card info" : "Show card info"}</ListItemText>
          </MenuItem>
        </Menu>
      )}
      <BaseCardErrorBoundary label="ribbon">
        <RibbonHeader />
      </BaseCardErrorBoundary>
      <Collapse in={isExpanded}>
        <Box id={contentId} role="region" aria-labelledby={titleId} sx={{ borderTop: `1px solid ${colors.contentDivider}`, px: 2.5, py: 1 }}>
          {/* START CONTENT SECTION, render based on lifecycle state */}
          {forceUnlocked && forceUnlockNotice}
          {lifecycle === "loading" ? loadingContent ?? defaultLoadingContent
            : lifecycle === "blocked" ? defaultBlockedContent
              : (/* ONLY RENDER THIS SECTION IF NOT LOADING OR BLOCKED */
                <>
                  {children}
                </>
              )}
          {showCardInfo && (
            <BaseCardErrorBoundary label="card info" cardInfoId={cardId}>
              <CardInfo
                baseCardContext={baseCardContext}
                appContext={appContext}
                privateContext={privateContext}
                forceUnlocked={forceUnlocked}
                stateDiagramLayout={stateDiagramLayout}
              />
            </BaseCardErrorBoundary>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}
