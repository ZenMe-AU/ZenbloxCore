/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box } from "@mui/material";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ViewLink from "../../components/ViewLink/ViewLink";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import RepoDetail, { Intro as RepoDetailIntro } from "./RepoDetail";
import EnvDetail from "./EnvDetail";
import { getRepoUrl } from "./githubUrls";
import { TEMPLATE_REPO, VALID_ENVS } from "../../config/githubConfig";
import { useRepoV2, type UseRepoV2 } from "./useRepoV2";

function Intro() {
  return <RepoDetailIntro />;
}

/*
 * The repo card actually spans two concerns — which repo, and which environment in
 * it — so unlike the other cards its content is two Detail components, not one.
 */
function Action({ repoFullName }: { repoFullName: string | null }) {
  if (!repoFullName) return null;
  return <ViewLink href={getRepoUrl(repoFullName)} label="Open GitHub repository" />;
}

export function CardContentMain({ privateContext: { repo, env } }: UseRepoV2) {
  return (
    <>
      <Intro />
      <RepoDetail
        accounts={repo.accountList}
        selectedAccount={repo.selectedAccount}
        onAccountChange={repo.setSelectedAccount}
        repos={repo.repoList}
        selectedRepo={repo.selectedRepo}
        onRepoChange={repo.setSelectedRepo}
        templateStatus={repo.templateStatus}
        templateName={repo.templateName}
        defaultTemplateRepo={TEMPLATE_REPO}
        isPrivate={repo.isPrivate}
        onIsPrivateChange={repo.setIsPrivate}
        includeAllBranch={repo.includeAllBranch}
        onIncludeAllBranchChange={repo.setIncludeAllBranch}
        cloning={repo.cloning}
        cloneError={repo.cloneError}
        cloneValidationWarning={repo.cloneValidationWarning}
        onClone={repo.onClone}
        createEnvs={repo.createEnvs}
        onCreateEnvsChange={repo.setCreateEnvs}
        cloneEnvWarning={repo.cloneEnvWarning}
        repoError={repo.repoError}
      />
      {repo.status === "complete" && repo.templateStatus === "ready" && (
        <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
          <EnvDetail
            envList={env.envList}
            validEnvs={VALID_ENVS}
            selectedEnv={env.selectedEnv}
            onEnvChange={env.setSelectedEnv}
            lockedByPR={false}
            branchMatchWarning={env.branchMatchWarning}
            branchMatchError={env.branchMatchError}
            loading={env.envLoading}
            refreshFailed={env.envRefreshFailed}
            repoFullName={repo.repoFullName}
            branches={repo.branchList}
            sourceBranch={repo.sourceBranch}
            onSourceBranchChange={repo.setSourceBranch}
            creatingBranch={repo.creatingBranch}
            createBranchError={repo.createBranchError}
            onCreateBranch={repo.onCreateBranch}
          />
        </Box>
      )}
    </>
  );
}


function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const card = useRepoV2(appCtx);
  const { baseCardContext, privateContext } = card;
  const { repo, env } = privateContext;
  const canRefreshEnvironment = repo.status === "complete"
    && repo.templateStatus === "ready"
    && !!repo.selectedAccount
    && !!repo.selectedRepo
    && !repo.selectedRepo.isNew;
  const refreshing = repo.repoLoading || (canRefreshEnvironment && env.envLoading);
  const { refreshResult, markClicked } = useRefreshIndicator(
    refreshing,
    repo.repoRefreshFailed || (canRefreshEnvironment && env.envRefreshFailed),
  );
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<Intro />}
      ribbonButtonsPanel={<>
        <RefreshButton
          busy={refreshing}
          result={refreshResult}
          label="Refresh GitHub Data"
          disabled={refreshing || (baseCardContext.lifecycle === "blocked" && !baseCardContext.forceUnlocked)
            || (privateContext.appContext.monitoring === false && !baseCardContext.forceUnlocked)}
          onClick={() => {
            markClicked();
            repo.onRefresh();
            if (canRefreshEnvironment) env.onRefresh();
          }}
        />
        <Action repoFullName={repo.repoFullName} />
      </>}
    >
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
