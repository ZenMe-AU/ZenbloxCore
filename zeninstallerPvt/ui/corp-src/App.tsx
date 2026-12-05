/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, LinearProgress, Link, Typography } from "@mui/material";
import { type AppContextCardId } from "./appContext";
import { type CardId } from "./types";
import type { CardHook } from "./components/baseGithubActions/types";
import { groupSx } from "./config/cardLayout";
import { createResultStorage } from "./logic/resultStorage";
import ProtoCard from "./cards/ProtoCard/ProtoCard";
import { useGithubVariablesCacheSession, useGithubVariablesV2 } from "./hooks/useGithubVariablesV2";
import { INITIAL_URL_PARAMS } from "./hooks/useUrlStateManager";
import { createGithubApi } from "./api/github";
import { createRepoApi } from "./cards/RepoV2/api";
import { useDeploymentPlan as useGaDeploymentPlan } from "./components/baseGithubActions/useDeploymentPlan";
import { createGaCardModel } from "./components/baseGithubActions/createGaCardModel";
import { GA_DEFINITIONS } from "./components/baseGithubActions/gaDefinitions";
import GaCloudFront from "./cards/GaCloudFront/GaCloudFront";
import { GA_CLOUDFRONT_CARD_ID, GA_CLOUDFRONT_STAGE } from "./cards/GaCloudFront/config";
import GaSubscriptionBudget from "./cards/GaSubscriptionBudget/GaSubscriptionBudget";
import { GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_SUBSCRIPTION_BUDGET_STAGE } from "./cards/GaSubscriptionBudget/config";

import Header from "./components/Header";
import Footer from "./components/Footer";
import CardIntro from "./components/CardIntro";
import ExternalLink from "./components/ExternalLink";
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

import { withAITracking } from "@microsoft/applicationinsights-react-js";
import { reactPlugin } from "./monitor/applicationInsights";
import { createAppContext } from "./appContext";

// ─── App ──────────────────────────────────────────────────────────────────────

const EXPANDED_CARDS_KEY = "zeninstaller_corp_expanded_cards";
const { save: saveExpandedCards, load: loadExpandedCards } = createResultStorage<(AppContextCardId | CardId)[]>(EXPANDED_CARDS_KEY);
const CORE_PROGRESS_CARDS = [
  ["github_login_v2", "GitHub Login 2"],
  ["repo_v2", "Repository & environment 2"],
  ["azure_login_v2", "Azure login 2"],
  ["azure_subscription_v2", "Choose Azure subscription 2"],
  ["azure_app_registration_v2", "Azure app registration 2"],
  ["core_infra_v2", "Private hosting environment 2"],
  ["dns_verify_v2", "Verify DNS domain 2"],
  ["create_admin_users_v2", "Create admin users 2"],
  ["private_zeninstaller_v2", "Private Zeninstaller 2"],
] as const;

function AppDashboard() {
  const [appCtxStore] = useState(() => createAppContext(Object.fromEntries(INITIAL_URL_PARAMS.entries())));
  useGithubVariablesCacheSession(appCtxStore);
  const appContext = useSyncExternalStore(appCtxStore.subscribe, appCtxStore.getSnapshot, appCtxStore.getSnapshot);
  const login = appContext.cards.github_login_v2;
  const githubToken = login?.initialised && login.currentBaseCardStatus === "complete" ? login.githubToken : null;
  const githubMode = login?.initialised && login.currentBaseCardStatus === "complete" ? login.githubMode : null;
  const githubSession = useMemo(() => githubToken && githubMode ? { token: githubToken, mode: githubMode } : null, [githubToken, githubMode]);
  const githubSessionKey = useMemo(() => githubSession ? crypto.randomUUID() : null, [githubSession]);
  const repoCard = appContext.cards.repo_v2;
  const repository = repoCard?.initialised && repoCard.currentBaseCardStatus === "complete" ? repoCard.githubRepository : null;
  const azureCard = appContext.cards.azure_login_v2;
  const azureAccount = azureCard?.initialised && azureCard.currentBaseCardStatus === "complete" ? azureCard.azureAccount : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const repoApi = useMemo(() => githubSession ? createRepoApi(githubSession.token, githubSession.mode) : null, [githubSession]);
  const githubVariables = useGithubVariablesV2({ target: repository, api: githubApi });
  const branchQuery = useQuery({
    queryKey: ["ga-stage", "branches", githubSessionKey, repository?.account.id, repository?.repository.name],
    enabled: !!repoApi && !!repository,
    retry: false,
    queryFn: () => repoApi!.fetchBranches(repository!.account, repository!.repository.name),
  });
  const selectedEnv = repository ? { ...repository.environment, url: repository.environment.settingsUrl } : null;
  const repoReady = !!repository && !!githubSession && branchQuery.isSuccess;

  const gaPlan = useGaDeploymentPlan({
    account: repository?.account ?? null,
    repoName: repository?.repository.name ?? null,
    stageDefinitions: GA_DEFINITIONS,
    selectedEnv,
    branches: branchQuery.data ?? [],
    branchMatchError: branchQuery.isError ? "Unable to load repository branches" : null,
    envReady: repoReady,
    githubSession,
    githubSessionKey,
  });

  // ── Accordion + completion flags ───────────────────────────────────────────
  // A Set, not a single id, so multiple cards can stay expanded at once. Persisted so
  // reloading or navigating back restores what was open.
  const [expandedIds, setExpandedIds] = useState<Set<AppContextCardId | CardId>>(() => new Set(loadExpandedCards() ?? []));
  useEffect(() => {
    saveExpandedCards(Array.from(expandedIds));
  }, [expandedIds]);
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only trigger on Shift + C without other modifier keys
      if (event?.shiftKey && (event?.key === "c" || event?.key === "C")) {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea, select") || event.target.closest('[role="dialog"]'))) return;
        event.preventDefault();
        const panel = event.target instanceof HTMLElement ? event.target.closest('[id^="card-content-"]') : null;
        const headingId = panel?.getAttribute("aria-labelledby");
        if (headingId) document.getElementById(headingId)?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
        setExpandedIds(new Set());
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  const toggle = (id: AppContextCardId | CardId) =>
    setExpandedIds((cur) => {
      const next = new Set(cur);
      if (next.has(id as CardId)) next.delete(id as CardId);
      else next.add(id as CardId);
      return next;
    });
  // Jumping to a prerequisite adds it to the expanded set rather than replacing it, so the card
  // you came from stays open too.
  const openCard = (id: string) => {
    if (id.startsWith("stage_")) setExpandedIds((cur) => new Set(cur).add(id as CardId));
    requestAnimationFrame(() => {
      const card = document.getElementById(`card-${id}`);
      const button = card?.querySelector<HTMLButtonElement>("h3 button");
      if (!id.startsWith("stage_") && button?.getAttribute("aria-expanded") === "false") button.click();
      button?.focus({ preventScroll: true });
      card?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    });
  };

  // Build allCards from appContext.cards for GA card model
  const allCards = Object.fromEntries(
    Object.entries(appContext.cards).map(([id, entry]) => [
      id,
      {
        cardId: id as AppContextCardId,
        done: entry?.initialised && entry?.currentStatus === "complete",
        status: entry?.initialised ? entry?.currentBaseCardStatus : ("loading" as const),
      },
    ])
  ) as Record<AppContextCardId, CardHook>;

  const gaStageCardInputs = {
    plan: gaPlan,
    allCards,
    repoDone: repoReady,
    repoDependencyLabel: branchQuery.isError ? "Unable to load repository branches" : repoCard?.initialised ? repoCard.title : "Repository & environment 2",
    expandedIds: expandedIds as Set<AppContextCardId>,
    account: repository?.account ?? null,
    repoName: repository?.repository.name ?? "",
    selectedEnv,
    variableValues: githubVariables.values,
    onVariableConfirmed: githubVariables.onConfirmed,
    onToggle: toggle,
    onRequirementClick: openCard,
  };
  const {
    stageDef: gaSubscriptionBudgetStageDef,
    ...gaSubscriptionBudgetProps
  } = createGaCardModel({
    ...gaStageCardInputs,
    cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
    stageDef: GA_SUBSCRIPTION_BUDGET_STAGE,
    externalDependency: { label: "Repository & environment", target: "repo_v2" as AppContextCardId },
  });
  const {
    stageDef: gaCloudFrontStageDef,
    ...gaCloudFrontProps
  } = createGaCardModel({
    ...gaStageCardInputs,
    cardId: GA_CLOUDFRONT_CARD_ID,
    stageDef: GA_CLOUDFRONT_STAGE,
    externalDependency: { label: "Repository & environment", target: "repo_v2" as AppContextCardId },
  });

  const progressCards = [
    ...CORE_PROGRESS_CARDS.map(([id, title]) => ({
      id,
      title,
      lifecycle: appContext.cards[id]?.initialised ? appContext.cards[id].currentBaseCardStatus : "loading",
    })),
    {
      id: GA_SUBSCRIPTION_BUDGET_CARD_ID,
      title: gaSubscriptionBudgetStageDef.label,
      lifecycle: gaSubscriptionBudgetProps.card.locked ? "blocked" : gaSubscriptionBudgetProps.card.status,
    },
    {
      id: GA_CLOUDFRONT_CARD_ID,
      title: gaCloudFrontStageDef.label,
      lifecycle: gaCloudFrontProps.card.locked ? "blocked" : gaCloudFrontProps.card.status,
    },
  ];
  const completedCount = progressCards.filter((item) => item.lifecycle === "complete").length;
  const uninitialisedCards = CORE_PROGRESS_CARDS.filter(([id]) => !appContext.cards[id]?.initialised);
  const activeRefreshingCards = progressCards.filter((item) => item.lifecycle === "loading");
  const refreshActive = uninitialisedCards.length > 0
    || activeRefreshingCards.length > 0
    || branchQuery.isFetching;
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
  const refreshing = refreshActive || refreshHold;
  const refreshingCardTitles = Array.from(new Set([
    ...uninitialisedCards.map(([, title]) => title),
    ...activeRefreshingCards.map((item) => item.title),
    ...(branchQuery.isFetching ? ["Repository & environment 2"] : []),
  ]));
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
            <CardIntro variant="body1" sx={{ lineHeight: 1.7, mb: 1 }}>
              ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:
            </CardIntro>
            <Box component="ol" sx={{ m: 0, pl: 3, color: "text.secondary" }}>
              <Typography component="li" variant="body2" sx={{ lineHeight: 1.7 }}>
                A personal email address.
              </Typography>
              <Typography component="li" variant="body2" sx={{ lineHeight: 1.7 }}>
                A GitHub account with permission to create a repository in the account or organisation that will own it.
              </Typography>
              <Typography component="li" variant="body2" sx={{ lineHeight: 1.7 }}>
                An organisation name and domain. You can register the domain with{" "}
                <ExternalLink href="https://www.godaddy.com/" label="GoDaddy">
                  GoDaddy
                </ExternalLink>
                {" "}or another provider.
              </Typography>
            </Box>
            <CardIntro variant="body1" sx={{ lineHeight: 1.7, mt: 1, mb: 0 }}>
              Complete the cards below in any order; each shows what it needs before it can run.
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
                <LinearProgress
                  aria-label={refreshing ? `Refreshing latest state for ${refreshingCardTitles.join(", ")}` : "Deployment setup progress"}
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
                />
                {branchQuery.isError && <Button onClick={() => void branchQuery.refetch()}>Retry loading repository branches</Button>}
              </Box>

              <GithubLoginV2 appCtx={appCtxStore} />
              <RepoV2 appCtx={appCtxStore} />
              <AzureLoginV2 appCtx={appCtxStore} />
              <AzureSubscriptionCardV2 appCtx={appCtxStore} />
              <AzureAppRegistrationCardV2 appCtx={appCtxStore} />
              <CoreInfraV2 appCtx={appCtxStore} />
              <DnsVerifyV2 appCtx={appCtxStore} />
              <CreateAdminUsersV2 appCtx={appCtxStore} />
              <AccessPassV2 appCtx={appCtxStore} />
              <PrivateZeninstallerV2 appCtx={appCtxStore} />

              <AvdGalleryV2 appCtx={appCtxStore} />
              <PawImageV2 appCtx={appCtxStore} />
              <PawDeployV2 appCtx={appCtxStore} />

              <AwsSsoV2 appCtx={appCtxStore} />
              <AwsSsoStackV2 appCtx={appCtxStore} />

              <GaSubscriptionBudget key={GA_SUBSCRIPTION_BUDGET_CARD_ID} appCtx={appCtxStore} {...gaSubscriptionBudgetProps} azureAccount={azureAccount} githubSession={githubSession} githubSessionKey={githubSessionKey} />
              <GaCloudFront key={GA_CLOUDFRONT_CARD_ID} appCtx={appCtxStore} {...gaCloudFrontProps} azureAccount={azureAccount} githubSession={githubSession} githubSessionKey={githubSessionKey} />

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

export default withAITracking(reactPlugin, AppDashboard, "corpInstaller");
