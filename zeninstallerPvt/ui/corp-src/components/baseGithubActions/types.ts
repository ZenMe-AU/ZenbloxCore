/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AccountInfo } from "@azure/msal-browser";
import type { AppContextCardId } from "../../appContext";

export type AzureAccount = AccountInfo;

export type Account = {
  login: string;
  type: "User" | "Organization";
  id: number;
};

export type Branch = {
  name: string;
  commit: string;
  protected: boolean;
};

export type GhEnv = {
  name: string;
  id: number;
  url: string;
};

export type ActionPrereqVar = { type: "var"; key: string };
export type ActionPrereqVarGroup = { type: "varGroup"; keys: readonly string[]; label: string };
export type ActionPrereqCardVar = {
  type: "cardVar";
  keys: readonly string[];
  label: string;
  descriptions?: Partial<Record<string, string>>;
};
export type ActionPrereqDefinition = ActionPrereqVar | ActionPrereqVarGroup | ActionPrereqCardVar;

export type GaCardDefinition = {
  cardId: AppContextCardId;
  cardPrereqIds: readonly AppContextCardId[];
  dir: string;
  label: string;
  description?: string;
  workflowId: string;
  deployWorkflowId: string;
  actionPrereqDefs: readonly ActionPrereqDefinition[];
  optional?: boolean;
  planAccess: GaPlanAccess;
  deployAccess: (variables: Readonly<Record<string, string>>) => CardResourceAccessRequest;
};

export type GaPlanAccess = Readonly<{
  resourceProviders: readonly string[];
  graphPermissions: readonly string[];
  appConsent: readonly string[]; // Consent the plan checks need.
}>;

export type GaStatus = "deployed" | "success" | "failed" | "pending" | "skipped";
export type DeployStatus = "success" | "failed" | "cancelled";

export type GaReport = {
  // GitHub deployment reports retain this field for compatibility with existing runs.
  stage: string;
  status: GaStatus;
  planJsonId?: string;
  planJsonUrl?: string;
  planLogId?: number;
  planLogUrl?: string;
  envId?: number;
  envUrl?: string;
  runId?: string;
  planSha?: string;
  deployPlanRunId?: string;
  deployStatus?: DeployStatus;
  deployRunId?: string;
  deployedAt?: number;
  deployLogId?: number;
  deployLogUrl?: string;
};

export type GaResult = {
  stage: GaReport;
  createdAt: number;
  sha?: string;
};

export type PlanSummary = { create: number; update: number; delete: number; replace: number };
export type PlanItem = {
  address: string;
  change: { actions: string[] };
};
export type ActionType = "create" | "delete" | "update" | "replace" | "noOp" | "unknown";

export type ArmScope = "tenant" | "subscription" | Readonly<{
  resourceGroup: string;
  resource?: string;
  locate?: boolean | string;
  mustExist?: boolean;
}>;
export type ArmChild = Readonly<{
  path: string;
  actions: readonly string[];
  dataActions?: readonly string[];
  children?: readonly ArmChild[];
}>;
export type ArmRole = Readonly<{
  scope: ArmScope;
  objectId?: string;
  actions: readonly string[];
  dataActions?: readonly string[];
  createActions?: readonly string[];
  children?: readonly ArmChild[];
}>;
export type CardResourceAccessRequest = Readonly<{
  resourceProviders: readonly string[];
  appConsent: readonly string[];
  armRoles: readonly ArmRole[];
  entraRoles: readonly string[];
}>;
