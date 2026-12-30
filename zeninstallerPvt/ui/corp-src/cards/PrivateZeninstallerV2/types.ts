/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContext } from "../../appContext";
import type { DeployedBackend } from "./azureArm";
import type { DeployedSite } from "./azureBlob";
import type { BaseCardContext } from "../../components/baseCard/useBaseCard";
import type { UseGithubVariablesV2 } from "./useGithubVariablesV2";
import type { CardResourceAccessV2 } from "./useAzureCardAccessV2";
import type { DeployCardPresentation } from "./buildStatus";
import type { SetupStep } from "../../types";
import type { Lifecycle, PartError, PartStatus } from "./stateMachine";
import type { Build, GithubTarget } from "./useLatestBuild";

export type Part<Built extends Build, Deployed> = PartStatus & Omit<DeployCardPresentation, "status" | "summary"> & {
  latest: Built | null;
  deployed: Deployed | null;
  loadingLatest: boolean;
  loadingDeployed: boolean;
  updateAvailable: boolean;
  /** @see useLatestBuild */
  build: (correlationId: string) => Promise<void>;
  canBuild: boolean;
  /** @see useBackendPart @see useWebPart */
  deploy: (correlationId: string) => Promise<void>;
  canDeploy: boolean;
  steps: SetupStep[];
  error: string | null;
  buildError: PartError | null;
  deployError: PartError | null;
  readError: PartError | null;
  failedBuildRunId: string | null; // The failed workflow run, not necessarily the latest successful build.
};

export type BackendBuild = Build & { artifactUrl?: string };
export type BackendPart = Part<BackendBuild, DeployedBackend> & { deployedUnavailable: boolean };
export type WebBuild = Build & { vars?: Record<string, string> };
export type WebPart = Part<WebBuild, DeployedSite> & {
  missingGithubClientId: boolean; // A build without this setting ships a broken sign-in.
  staleVariables: string[]; // Values changed since the latest build.
};

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  githubRepository: GithubTarget | null;
  variables: UseGithubVariablesV2;
  appName: string;
  storageAccountName: string;
  siteBaseUrl: string | undefined; // Only published when it points to the selected storage account.
  onPrivateSite: boolean; // The current app's origin and base path match the selected private site.
  backendAccess: CardResourceAccessV2;
  webAccess: CardResourceAccessV2;
  backend: BackendPart;
  web: WebPart;
};

export interface UsePrivateZeninstallerV2 {
  baseCardContext: BaseCardContext<Lifecycle> & { done: boolean };
  privateContext: PrivateContext & { baseCardContext: UsePrivateZeninstallerV2["baseCardContext"] };
}
