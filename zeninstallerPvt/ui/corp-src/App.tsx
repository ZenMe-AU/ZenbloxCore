/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { Box, Button, LinearProgress, Link, Typography } from "@mui/material";
import WarningIcon from "@mui/icons-material/Warning";
import { groupSx } from "./config/cardLayout";
import ProtoCard from "./cards/ProtoCard/ProtoCard";
import { useGithubVariablesCacheSession } from "./hooks/useGithubVariablesV2";
import { INITIAL_URL_PARAMS } from "./hooks/useUrlStateManager";
import GaCloudFront from "./cards/GaCloudFront/GaCloudFront";
import GaSubscriptionBudget from "./cards/GaSubscriptionBudget/GaSubscriptionBudget";

import Header from "./page/components/Header/Header";
import Footer from "./page/components/Footer/Footer";
import CardIntro from "./page/components/CardIntro/CardIntro";
import ExternalLink from "./components/ExternalLink/ExternalLink";
import GithubLoginV2 from "./cards/GithubLoginV2/GithubLoginV2";
import RepoV2 from "./cards/RepoV2/RepoV2";
import AzureLoginV2 from "./cards/AzureLoginV2/AzureLoginV2";
import AzureSubscriptionCardV2 from "./cards/AzureSubscriptionV2/AzureSubscriptionV2";
import AzureAppRegistrationCardV2 from "./cards/AzureAppRegistrationV2/AzureAppRegistrationCardV2";
import CoreInfraV2 from "./cards/CoreInfraV2/CoreInfraV2";
import DnsVerifyV2 from "./cards/DnsVerifyV2/DnsVerifyV2";
import PrivateZeninstallerV2 from "./cards/PrivateZeninstallerV2/PrivateZeninstallerV2";
import CreateAdminUsersV2 from "./cards/CreateAdminUsersV2/CreateAdminUsersV2";
import AccessPassV2 from "./cards/AccessPassV2/AccessPassV2";
import AwsSsoV2 from "./cards/AwsSsoV2/AwsSsoV2";
import AwsSsoStackV2 from "./cards/AwsSsoStackV2/AwsSsoStackV2";
import AvdGalleryV2 from "./cards/AvdGalleryV2/AvdGalleryV2";
import PawImageV2 from "./cards/PawImageV2/PawImageV2";
import PawDeployV2 from "./cards/PawDeployV2/PawDeployV2";
import ConditionalAccessV2 from "./cards/ConditionalAccessV2/ConditionalAccessV2";
import Lockdown from "./cards/Lockdown/Lockdown";
import { cardId as progressGoal } from "./cards/ConditionalAccessV2/stateMachine";

import { withAITracking } from "@microsoft/applicationinsights-react-js";
import { reactPlugin, verifyTelemetryConnectivity } from "./monitor/applicationInsights";
import { createAppContext } from "./appContext";
import { getAppProgress } from "./appProgress";

// ─── App ──────────────────────────────────────────────────────────────────────

function AppDashboard() {
  const [appCtxStore] = useState(() => createAppContext(Object.fromEntries(INITIAL_URL_PARAMS.entries())));
  useGithubVariablesCacheSession(appCtxStore);
  const appContext = useSyncExternalStore(appCtxStore.subscribe, appCtxStore.getSnapshot, appCtxStore.getSnapshot);
  const openCard = (id: string) => {
    requestAnimationFrame(() => {
      const card = document.getElementById(`card-${id}`);
      const button = card?.querySelector<HTMLButtonElement>("h3 button");
      if (button?.getAttribute("aria-expanded") === "false") button.click();
      button?.focus({ preventScroll: true });
      card?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    });
  };

  const { cards: progressCards, missing, error: progressError, registering, refreshingTitles } = getAppProgress(appContext, progressGoal);
  const completedCount = progressCards.filter((item) => item.lifecycle === "complete").length;
  const missingKey = missing.join(", ");
  const [unregisteredKey, setUnregisteredKey] = useState("");
  useEffect(() => {
    if (!missingKey || registering || refreshingTitles.length > 0) {
      const timer = window.setTimeout(() => setUnregisteredKey(""), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setUnregisteredKey(missingKey), 750);
    return () => window.clearTimeout(timer);
  }, [missingKey, registering, refreshingTitles.length]);
  const missingTimedOut = !!missingKey && missingKey === unregisteredKey;
  const graphError = progressError ?? (missingTimedOut ? `Cards did not register: ${missingKey}.` : null);
  const refreshActive = (missing.length > 0 && !missingTimedOut) || registering || refreshingTitles.length > 0;
  const [refreshHold, setRefreshHold] = useState(true);
  const [startupRefreshComplete, setStartupRefreshComplete] = useState(false);
  // ponytail: temporary quiet-period hold because card state is published in effects one card at a time.
  // Replace with an explicit page-refresh lifecycle when card publication is coordinated.
  useEffect(() => {
    if (refreshActive) {
      const timer = window.setTimeout(() => setRefreshHold(true), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      setRefreshHold(false);
      setStartupRefreshComplete(true);
    }, startupRefreshComplete ? 300 : 750);
    return () => window.clearTimeout(timer);
  }, [refreshActive, startupRefreshComplete]);
  useEffect(() => {
    if (graphError) console.error("Deployment progress dependency error:", graphError);
  }, [graphError]);
  const refreshing = refreshActive || refreshHold;
  const refreshingCardTitles = [...new Set(refreshingTitles)];
  if (missing.length > 0 || registering) refreshingCardTitles.push("Waiting for cards to register");
  const nextStep = progressCards.find((item) => !["complete", "blocked", "loading", "unavailable"].includes(item.lifecycle));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <Box sx={{ minHeight: "100vh" }}>
        <Link className="visually-hidden skip-link" href="#main-content">
          Skip to main content
        </Link>
        <Header />

        <Box
          component="main"
          id="main-content"
          tabIndex={-1}
          sx={{ maxWidth: "var(--card-w-expanded)", mx: "auto", px: { xs: 2, sm: 4 }, py: { xs: 3, sm: 5 } }}
        >
          {/* Intro */}
          <Box
            id="installer-intro"
            sx={{
              bgcolor: "background.paper",
              borderRadius: (theme) => theme.palette.card.radius,
              border: "1px solid",
              borderColor: "divider",
              px: { xs: 2, sm: 3 },
              py: 2.5,
              boxShadow: (theme) => theme.palette.card.shadow,
            }}
          >
            <CardIntro variant="body1" >
              This ZenInstaller page creates the core of your secure cloud environment. It starts from an empty GitHub, Azure, and AWS account and creates the security essentials.
              Complete the cards below from top to bottom, but you can skip any card and complete it later. The cards are orange when they are ready to be completed, gray when they wait for another card, and green when completed.
            </CardIntro>
          </Box>

          <Box sx={groupSx}>
            <Box component="section" aria-label="Deployment setup progress" sx={{ ...groupSx, mt: 3 }}>
              <Box sx={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: "1fr", alignItems: "center", gap: 0.5, mb: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, minWidth: 0 }}>
                  <Typography component="h2" variant="sectionLabel" sx={{ flexShrink: 0 }}>
                    {refreshing ? "Refreshing latest state" : "Deployment setup progress"}
                  </Typography>
                  {refreshing ? (
                    <Typography role="status" aria-live="polite" color="text.muted" sx={{ fontWeight: 500, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {refreshingCardTitles.length > 0 ? refreshingCardTitles.join(", ") : "Finalising refreshed state"}
                    </Typography>
                  ) : graphError ? (
                    <Typography role="alert" color="error">Unable to calculate progress. Check the browser console for details.</Typography>
                  ) : (
                    <Button
                      size="small"
                      variant="text"
                      disabled={!nextStep}
                      onClick={() => nextStep && openCard(nextStep.id)}
                      sx={{ flexShrink: 0 }}
                    >
                      {nextStep ? `Next step: ${nextStep.title}` : completedCount === progressCards.length ? "All setup tasks complete" : "No available setup tasks"}
                    </Button>
                  )}
                </Box>
                {!graphError || refreshing ? <LinearProgress
                  aria-label={refreshing ? `Refreshing latest state${refreshingCardTitles.length ? ` for ${refreshingCardTitles.join(", ")}` : ""}` : "Deployment setup progress"}
                  variant={refreshing ? "indeterminate" : "determinate"}
                  value={refreshing ? undefined : (completedCount / progressCards.length) * 100}
                  sx={{
                    gridColumn: "1 / -1",
                    height: 6,
                    borderRadius: 3,
                    ...(refreshing && {
                      backgroundColor: "action.hover",
                      "& .MuiLinearProgress-bar": { backgroundColor: "text.disabled" },
                    }),
                  }}
                /> : null}
              </Box>

              <GithubLoginV2 appCtx={appCtxStore} />
              <RepoV2 appCtx={appCtxStore} />
              <AzureLoginV2 appCtx={appCtxStore} />
              <AzureSubscriptionCardV2 appCtx={appCtxStore} />
              <AzureAppRegistrationCardV2 appCtx={appCtxStore} />
              <CoreInfraV2 appCtx={appCtxStore} />
              <DnsVerifyV2 appCtx={appCtxStore} />
              <PrivateZeninstallerV2 appCtx={appCtxStore} />
              {/* THIS IS THE END OF THE PUBLIC ZENINSTALLER APP */}

              <AvdGalleryV2 appCtx={appCtxStore} />
              <PawImageV2 appCtx={appCtxStore} />
              <PawDeployV2 appCtx={appCtxStore} />

              <CreateAdminUsersV2 appCtx={appCtxStore} />
              <AccessPassV2 appCtx={appCtxStore} />

              <AwsSsoV2 appCtx={appCtxStore} />
              <AwsSsoStackV2 appCtx={appCtxStore} />

              <GaSubscriptionBudget appCtx={appCtxStore} />
              <GaCloudFront appCtx={appCtxStore} />
              <ConditionalAccessV2 appCtx={appCtxStore} />
              <Lockdown appCtx={appCtxStore} />

              {/* ProtoCard: Pass protocard=true in URL to show it at the end of the card list. */}
              {INITIAL_URL_PARAMS.get("protocard") === "true" && <ProtoCard appCtx={appCtxStore} />}
            </Box>
          </Box>
        </Box >
        <Footer />
      </Box >

    </>
  );
}

const TrackedAppDashboard = withAITracking(reactPlugin, AppDashboard, "corpInstaller");

export default function App() {
  const [startup, setStartup] = useState<"checking" | "ready" | "failed">("checking");
  const [startupAttempt, setStartupAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    verifyTelemetryConnectivity().then(
      () => { if (active) setStartup("ready"); },
      (error: unknown) => {
        if (!active) return;
        console.error("[startup] Application startup check failed:", error);
        setStartup("failed");
      },
    );
    return () => { active = false; };
  }, [startupAttempt]);

  if (startup === "ready") return <TrackedAppDashboard />;
  if (startup === "failed") return (
    <Box component="main" sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 3 }}>
      <Box role="alert" sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, maxWidth: 480 }}>
        <WarningIcon color="warning" aria-hidden="true" sx={{ width: (theme) => theme.spacing(10), height: (theme) => theme.spacing(10) }} />
        <Typography component="h1" variant="h1" align="center">Unavailable</Typography>
        <Typography variant="body1" align="center">
          The page is unavailable because startup checks failed. <br />Check the browser console for details.
        </Typography>
        <Button variant="contained" onClick={() => {
          setStartup("checking");
          setStartupAttempt((attempt) => attempt + 1);
        }}>
          Retry startup
        </Button>
      </Box>
    </Box>
  );
  return <Typography role="status">Checking application startup...</Typography>;
}
