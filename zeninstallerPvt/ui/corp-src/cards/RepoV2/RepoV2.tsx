/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box } from "@mui/material";
import type { AppContext } from "../../appContext";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ViewLink from "../../components/ViewLink";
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
  const canRefreshEnvironment = repo.status === "complete"
    && repo.templateStatus === "ready"
    && !!repo.selectedAccount
    && !!repo.selectedRepo
    && !repo.selectedRepo.isNew;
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
        repoLoading={repo.repoLoading || (canRefreshEnvironment && env.envLoading)}
        repoRefreshFailed={repo.repoRefreshFailed || (canRefreshEnvironment && env.envRefreshFailed)}
        repoError={repo.repoError}
        onRefresh={() => {
          repo.onRefresh();
          if (canRefreshEnvironment) env.onRefresh();
        }}
      />
      {repo.status === "complete" && repo.templateStatus === "ready" && (
        <Box sx={{ mt: 2.5, pt: 2.5, borderTop: "1px solid", borderColor: "divider" }}>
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
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<Intro />}
      ribbonButtonsPanel={<Action repoFullName={privateContext.repo.repoFullName} />}
    >
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
