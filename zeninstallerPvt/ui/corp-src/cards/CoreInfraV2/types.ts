/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContext } from "../../appContext";
import type { BaseCardContext } from "../../components/baseCard/useBaseCard";
import type { UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import type { AzureAccount } from "../../types";
import type { ResourceGroupData } from "./ResourceProvisioning";
import type { AzureLocation } from "./azureArm";
import type { CardResourceAccessV2 } from "./useAzureCardAccessV2";
import type { UseProvisioning } from "./useProvisioning";
import type { UseTerraformStatePart } from "./useTerraformStatePart";
import type { UseDomainPart } from "./useDomainPart";
import type { UseFrontendPart } from "./useFrontendPart";
import type { UseBackendPart } from "./useBackendPart";
import type { Lifecycle } from "./stateMachine";

/** Private runtime model returned by {@link useCoreInfraV2}. */
export type CoreInfraPrivateContext = {
  /** BaseCard projection derived from the current Core Infra lifecycle. */
  baseCardContext: BaseCardContext<Lifecycle>;
  /** Current AppContext snapshot, subscribed to by `useCoreInfraV2`. */
  appContext: ReturnType<AppContext["getSnapshot"]>;
  /** Azure account selected by Azure Login, read from `cardPrereqData` in `useCoreInfraV2`. */
  azureAccount: AzureAccount | null;
  /** Azure subscription selected by Azure Subscription, read from `cardPrereqData` in `useCoreInfraV2`. */
  subscriptionId: string;
  /** Tenant selected by Azure Login, read from `cardPrereqData` in `useCoreInfraV2`. */
  tenantId: string;
  /** Company code from the saved GitHub environment variable `NAME`. */
  corpName: string;
  /** Custom domain from the saved GitHub environment variable `DNS`. */
  dnsName: string;
  /** Terraform-state resource names, persisted result and provisioning tasks from `useTerraformStatePart`. */
  infra: UseTerraformStatePart;
  /** DNS and custom-domain status, persisted result and provisioning tasks from `useDomainPart`. */
  createDomain: UseDomainPart;
  /** Private frontend status, site URL, resource checks and provisioning tasks from `useFrontendPart`. */
  frontend: UseFrontendPart;
  /** Private backend status, resource names and provisioning tasks from `useBackendPart`. */
  backend: UseBackendPart;
  /** Change-access requirements and current check state, computed by `useCardResourceAccessV2`. */
  creationAccess: CardResourceAccessV2;
  /** Saved-setup role grants, checked only after Azure confirms the resources and identities. */
  grantedAccess: CardResourceAccessV2;
  /** One or more essential Azure inventory reads failed; resource existence is not inferred from saved results. */
  inventoryError: boolean;
  /** An identity or app-registration lookup failed, distinct from a confirmed missing identity. */
  identityCheckError: boolean;
  /** Location used by the current run or selected from saved settings and region suggestions. */
  location: string;
  /** Suggested region to populate in settings; null when saved or while region queries are loading. */
  suggestedLocation: string | null;
  /** Resource row currently being edited; updated by `setEditingName`. */
  editingName: string | null;
  /** Updates the resource row currently being edited. @see useCoreInfraV2 */
  setEditingName: (rowKey: string | null) => void;
  /** Existing resource-group regions that differ from `location`. */
  otherRegions: string[];
  /** Subscription regions loaded by the location query. */
  locations: AzureLocation[];
  /** Whether the subscription region query is loading. */
  locationsLoading: boolean;
  /** Whether the subscription region query failed. */
  locationsError: boolean;
  /** Combined task graph for the four Core Infra provisioning parts. */
  provisioning: UseProvisioning;
  /** Resource rows grouped by Azure resource group or service. */
  groups: ResourceGroupData[];
  /** Required GitHub settings that are currently absent or invalid. */
  missing: string[];
  /** Current resource-name issue, if a name cannot be used. */
  nameProblem: string | null;
  /** Whether the lifecycle and current checks allow a provisioning run. */
  runAllowed: boolean;
  /** Reason the run button is disabled, if any. */
  buttonMessage: string | null;
  /** Whether the run-button reason represents an active check or write. */
  buttonBusy: boolean;
  /** Button label for create or rerun, derived from the card lifecycle. */
  runLabel: string;
  /** Records the result of saving provisioning outputs to GitHub. @see useCoreInfraV2 */
  reportAutoSave: (result: "saved" | "no-changes" | "error") => void;
  /** Runs or resumes provisioning after validating current prerequisites. @see useCoreInfraV2 */
  run: () => Promise<void>;
  /** Resets the current run and refreshes saved-resource checks. @see useCoreInfraV2 */
  reset: () => void;
  /** Refreshes GitHub prerequisites, cached Azure reads and read-only verification. @see useCoreInfraV2 */
  refresh: () => Promise<void>;
  /** Whether refresh, access checks or verification rechecks are active. */
  refreshing: boolean;
  /** Safe refresh error state; recovery guidance is rendered by the owning UI. */
  refreshError: { kind: "refresh_failed" } | null;
  /** Saved GitHub environment variables, target and refresh controls. */
  variables: UseGithubVariablesV2;
};

/** Canonical hook/private-context contract for the Core Infra card. */
export type UseCoreInfraV2 = CoreInfraPrivateContext;
