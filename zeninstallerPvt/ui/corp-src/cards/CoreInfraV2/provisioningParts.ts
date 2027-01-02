/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  appInsightsScope,
  ensureAppInsights,
  ensureAuditLogs,
  ensureBlobDiagnostics,
  ensureBlobServiceProperties,
  ensureDeleteLock,
  ensureDnsTxtRecord,
  ensureDnsZone,
  ensureFlexFunctionApp,
  ensureFlexServicePlan,
  ensureLogAnalyticsWorkspace,
  ensureRbacRoleAtScope,
  ensureResourceGroup,
  ensureStorageAccount,
  ensureStorageContainer,
  ensureStorageTable,
  ensureSubscriptionDiagnostics,
  ensureWebPubSub,
  ensureWebPubSubHub,
  findFunctionAppGroup,
  findStorageAccountGroup,
  findWebPubSubGroup,
  functionAppNameAvailable,
  getAppInsightsConnectionString,
  getStaticWebsiteUrl,
  resourceGroupScope,
  sendsAuditLogs,
  servicePlanId,
  storageAccountNameAvailable,
  storageAccountScope,
  webPubSubNameAvailable,
  webPubSubScope,
} from "./azureArm";
import {
  createAppRegistration,
  createEntraDomain,
  createServicePrincipal,
  createSpaAppRegistration,
  ensureFederatedCredential,
  getDomainVerificationTxt,
  getEntraDomain,
  getExistingApp,
  getExistingSP,
} from "../../api/azureGraph";
import { PRIVATE_INSTALLER_DELEGATED } from "./azureConfig";
import { AUDIT_LOGS_SETTING } from "./config";
import {
  DIAGNOSTIC_SETTING_NAME,
  getFederatedCredential,
  getPrivateInstallerAppName,
  TERMINAL_DEPLOY_CONTAINER,
  TERMINAL_HUB,
  TERMINAL_SESSION_TABLE,
  TFSTATE_CONTAINER,
  TFSTATE_LOCK_NAME,
} from "../../logic/naming";
import { ResourceNameError, type ProvisionTaskDef, type TaskContext, type TaskOutcome } from "./provisioning";
import type { Account, AzureAccount } from "../../types";
import { coreInfraVerification, installerRedirectUris, siteStorageOrigins } from "./verification";
import { getOperatorToGrant, updateInstallerRedirects } from "./api";
import { errorStatus } from "./accessErrors";

// Ids for tasks several hosting parts do on the same target, so a combined run does each once.
const coreTaskIds = {
  resourceGroup: (subscriptionId: string, resourceGroup: string) => `arm:${subscriptionId}/resourceGroups/${resourceGroup}`,
  workspace: (subscriptionId: string, resourceGroup: string, workspace: string) => `arm:${subscriptionId}/resourceGroups/${resourceGroup}/workspaces/${workspace}`,
  subscriptionDiagnostics: (subscriptionId: string, setting: string) => `arm:${subscriptionId}/diagnosticSettings/${setting}`,
  blobService: (storageAccount: string) => `arm:storage/${storageAccount}/blobServices/default`,
};

type Target = { azureAccount: AzureAccount | null; subscriptionId: string; tenantId?: string; location: string; resourceGroupName?: string };

const sameGroup = (group: string, expected: string) => group.toLowerCase() === expected.toLowerCase();

// ─── Resource names ───────────────────────────────────────────────────────────

type NameRule = {
  kind: "storage-account" | "web-pubsub" | "function-app"; // Which Azure namespace the name is global in.
  maxLength: number;
  charset: RegExp; // What may be typed; checked on every keystroke.
  pattern: RegExp; // The whole name Azure accepts; checked on confirm.
  // True when the name can be reused at the target or is still free in Azure.
  usable: (target: Target & { azureAccount: AzureAccount }, name: string) => Promise<boolean>;
};

export const STORAGE_NAME: NameRule = {
  kind: "storage-account",
  maxLength: 24,
  charset: /^[a-z0-9]*$/,
  pattern: /^[a-z0-9]{3,24}$/,
  usable: async ({ azureAccount, subscriptionId, tenantId, resourceGroupName }, name) => {
    const group = await findStorageAccountGroup(azureAccount, subscriptionId, name, tenantId);
    return group ? !resourceGroupName || sameGroup(group, resourceGroupName) : storageAccountNameAvailable(azureAccount, subscriptionId, name, tenantId);
  },
};

export const WEB_PUBSUB_NAME: NameRule = {
  kind: "web-pubsub",
  maxLength: 63,
  charset: /^[a-z0-9-]*$/,
  pattern: /^[a-z][a-z0-9-]{1,61}[a-z0-9]$/,
  usable: async ({ azureAccount, subscriptionId, tenantId, location, resourceGroupName }, name) => {
    const group = await findWebPubSubGroup(azureAccount, subscriptionId, name, tenantId);
    return group ? !resourceGroupName || sameGroup(group, resourceGroupName) : webPubSubNameAvailable(azureAccount, subscriptionId, location, name, tenantId);
  },
};

export const FUNCTION_APP_NAME: NameRule = {
  kind: "function-app",
  maxLength: 60,
  charset: /^[a-z0-9-]*$/,
  pattern: /^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$/,
  usable: async ({ azureAccount, subscriptionId, tenantId, resourceGroupName }, name) => {
    const group = await findFunctionAppGroup(azureAccount, subscriptionId, name, tenantId);
    return group ? !resourceGroupName || sameGroup(group, resourceGroupName) : functionAppNameAvailable(azureAccount, subscriptionId, name, tenantId);
  },
};

// An editable resource name, in the shape the resource row's name editor takes.
export type NameIssue =
  | { kind: "too_long"; length: number; maxLength: number }
  | { kind: "invalid_characters" | "invalid_format"; resourceKind: NameRule["kind"] }
  | { kind: "taken" | "check_failed" };

export type ResourceName = {
  name: string;
  apply: (name: string) => void;
  check: (name?: string) => Promise<boolean>;
  checking: boolean;
  error: NameIssue | null;
  taken: boolean; // Azure says someone else holds the name in use now, so the run would fail creating it.
};

// The fallback is the name until one is typed; too long or bad characters show as you type, too short or taken on confirm.
// The name in use is also checked on its own whenever it changes, e.g. one built from a new company code.
export function useResourceName(target: Target, rule: NameRule, fallback: string): ResourceName {
  const { azureAccount, subscriptionId, tenantId, location, resourceGroupName } = target;
  const [override, setOverride] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<NameIssue | null>(null);
  const name = override || fallback;

  const apply = useCallback((next: string) => {
    setOverride(next);
    setError(next.length > rule.maxLength ? { kind: "too_long", length: next.length, maxLength: rule.maxLength }
      : rule.charset.test(next) ? null : { kind: "invalid_characters", resourceKind: rule.kind });
  }, [rule]);

  const check = useCallback(async (candidate = name): Promise<boolean> => {
    if (!rule.pattern.test(candidate)) {
      setError({ kind: "invalid_format", resourceKind: rule.kind });
      return false;
    }
    if (!azureAccount || !subscriptionId) return true;
    setChecking(true);
    setError(null);
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    try {
      if (await rule.usable({ azureAccount, subscriptionId, tenantId, location, resourceGroupName }, candidate)) return true;
      setError({ kind: "taken" });
      return false;
    } catch (error) {
      console.error("[core_infra_v2] Resource name check failed", { correlationId, resourceKind: rule.kind, status: errorStatus(error) });
      setError({ kind: "check_failed" });
      return false;
    } finally {
      setChecking(false);
    }
  }, [azureAccount, subscriptionId, tenantId, location, resourceGroupName, name, rule]);

  const usableQuery = useQuery({
    queryKey: ["resource-name-usable", rule.kind, azureAccount?.homeAccountId, subscriptionId, tenantId, location, resourceGroupName, name],
    enabled: !!azureAccount && !!subscriptionId && rule.pattern.test(name),
    staleTime: Infinity,
    retry: false,
    queryFn: () => rule.usable({ azureAccount: azureAccount!, subscriptionId, tenantId, location, resourceGroupName }, name),
  });
  // A lookup that failed doesn't hold the run back; the run reports a name Azure refuses.
  return { name, apply, check, checking: checking || usableQuery.isFetching, error, taken: usableQuery.data === false };
}

// The signed-in account, or the part's own message when its inputs aren't set yet.
const accountOrThrow = (azureAccount: AzureAccount | null, ready: boolean, message: string) => () => {
  if (!ready || !azureAccount) throw new Error(message);
  return azureAccount;
};

const exists = (result: "created" | "exists", already = "Already exists", created?: string): TaskOutcome =>
  result === "exists" ? { status: "skipped", detail: already } : { status: "completed", detail: created };

const groupOf = (output: TaskContext["output"], key: string) => output<{ group: string }>(key).group;

function groupFromResult(outcome: TaskOutcome): string {
  const result = outcome.output;
  if (!result || typeof result !== "object" || !("group" in result) || typeof result.group !== "string") throw new Error("Missing resource group output");
  return result.group;
}

function clientIdFromResult(outcome: TaskOutcome): string {
  const result = outcome.output;
  if (!result || typeof result !== "object") throw new Error("Missing app registration output");
  if ("clientId" in result && typeof result.clientId === "string") return result.clientId;
  if ("appId" in result && typeof result.appId === "string") return result.appId;
  throw new Error("Missing app registration client ID");
}

type Need = () => AzureAccount;

// A 403 on a subscription path goes to the part's access check.
export const onForbidden = (report: (error: unknown, correlationId?: string) => void) => (error: unknown, correlationId?: string) => {
  if (errorStatus(error) === 403) report(error, correlationId);
};

// The group and its workspace; parts on the same group share both tasks through their ids.
function groupAndWorkspace({ subscriptionId, tenantId, location }: Target, need: Need, resourceGroupName: string, lawName: string): ProvisionTaskDef[] {
  const verify = coreInfraVerification({ subscriptionId, tenantId, location }, need);
  return [
    {
      key: "rg",
      id: coreTaskIds.resourceGroup(subscriptionId, resourceGroupName),
      label: `Create resource group ${resourceGroupName}`,
      run: async () => exists(await ensureResourceGroup(need(), subscriptionId, resourceGroupName, location, tenantId)),
      verify: (context) => verify.resourceGroup(context, resourceGroupName),
    },
    {
      key: "law",
      id: coreTaskIds.workspace(subscriptionId, resourceGroupName, lawName),
      label: `Create Log Analytics workspace ${lawName}`,
      dependsOn: ["rg"],
      run: async () => {
        const law = await ensureLogAnalyticsWorkspace(need(), subscriptionId, resourceGroupName, lawName, location, tenantId);
        return { ...exists(law.result), output: law.id };
      },
      verify: (context) => verify.workspace(context, resourceGroupName, lawName),
    },
  ];
}

// A storage account whose output is the group it lives in, which may not be the part's own.
function storageAccount({ subscriptionId, tenantId, location }: Target, need: Need, task: { key: string; resourceKey: string; name: string; resourceGroupName: string; requireGroup?: boolean }): ProvisionTaskDef {
  const { key, resourceKey, name, resourceGroupName } = task;
  return {
    key,
    label: `Create storage account ${name}`,
    dependsOn: ["rg"],
    resourceKey,
    run: async () => {
      if (!STORAGE_NAME.pattern.test(name)) throw new ResourceNameError(`"${name}" can't be a storage account name (3-24 lowercase letters and digits) — edit it above`);
      // Storage account names are global, so an existing account must be found before creation.
      const group = (await findStorageAccountGroup(need(), subscriptionId, name, tenantId)) ?? resourceGroupName;
      if (task.requireGroup && !sameGroup(group, resourceGroupName)) throw new ResourceNameError(`"${name}" is taken somewhere in Azure — choose a different one`);
      return { ...exists(await ensureStorageAccount(need(), subscriptionId, group, name, location, tenantId)), output: { group } };
    },
    verify: (context, outcome) => {
      return coreInfraVerification({ subscriptionId, tenantId, location }, need).storageAccount(context, groupFromResult(outcome), name);
    },
  };
}

type RoleTask = Pick<ProvisionTaskDef, "key" | "label" | "dependsOn"> & {
  scope: (context: TaskContext) => string;
  principal: (context: TaskContext) => string;
  role: string;
};

function roleAssignment(input: Target, need: Need, task: RoleTask): ProvisionTaskDef {
  const verify = coreInfraVerification(input, need);
  return {
    key: task.key,
    label: task.label,
    dependsOn: task.dependsOn,
    run: async (context) => exists(await ensureRbacRoleAtScope(need(), task.scope(context), task.principal(context), task.role, input.tenantId), "Already assigned", task.role),
    verify: (context) => verify.role(context, task.scope(context), task.principal(context), task.role),
  };
}

// ─── Terraform state ─────────────────────────────────────────────────────────

type TerraformStateInput = Target & { corpName: string; spClientId: string; resourceGroupName: string; lawName: string; storageAccountName: string };

// The group and workspace share ids with the domain part, so a combined run creates them once.
export function terraformStatePart(input: TerraformStateInput): ProvisionTaskDef[] {
  const { azureAccount, subscriptionId, tenantId, corpName, spClientId, resourceGroupName, lawName, storageAccountName } = input;
  const ready = !!subscriptionId && !!corpName && !!spClientId;
  const need = accountOrThrow(azureAccount, ready, "Sign in to Azure and set the subscription, company code and app registration first");
  const verify = coreInfraVerification(input, need);
  return [
    ...groupAndWorkspace(input, need, resourceGroupName, lawName),
    {
      key: "rg-rbac",
      label: "Grant GitHub Actions access to the resource group",
      dependsOn: ["rg"],
      run: async () => {
        const sp = await getExistingSP(need(), spClientId, tenantId);
        if (!sp) throw new Error(`Service principal for app ${spClientId} not found — run the Azure card first`);
        const rgRbac = await ensureRbacRoleAtScope(need(), resourceGroupScope(subscriptionId, resourceGroupName), sp.id, "Reader", tenantId);
        return { ...exists(rgRbac, "Already assigned", "Reader"), output: sp.id };
      },
      verify: (context, outcome) => {
        if (typeof outcome.output !== "string") throw new Error("Missing GitHub Actions principal ID");
        return verify.role(context, resourceGroupScope(subscriptionId, resourceGroupName), outcome.output, "Reader");
      },
    },
    {
      key: "diag",
      id: coreTaskIds.subscriptionDiagnostics(subscriptionId, DIAGNOSTIC_SETTING_NAME),
      label: "Configure subscription activity-log diagnostics",
      dependsOn: ["law"],
      run: async ({ output }) => exists(await ensureSubscriptionDiagnostics(need(), subscriptionId, DIAGNOSTIC_SETTING_NAME, output<string>("law"), tenantId), "Already configured"),
      verify: (context) => verify.diagnostics(context, `/subscriptions/${subscriptionId}/providers/Microsoft.Insights/diagnosticSettings/${DIAGNOSTIC_SETTING_NAME}`, context.output<string>("law"), ["Administrative", "Security"]),
    },
    {
      key: "auditlogs",
      label: "Send Entra audit logs to the workspace",
      dependsOn: ["law"],
      run: async ({ output }) => {
        try {
          return exists(await ensureAuditLogs(need(), AUDIT_LOGS_SETTING, output<string>("law"), tenantId), "Already sent", "AuditLogs");
        } catch (error) {
          // Nothing else here depends on the logs.
          if (errorStatus(error) === 403) return { status: "skipped", detail: "No access. Needs Security Administrator in Entra." };
          throw error;
        }
      },
      verify: (context) => sendsAuditLogs(need(), context.output<string>("law"), tenantId),
    },
    storageAccount(input, need, { key: "storage", resourceKey: "stateStorage", name: storageAccountName, resourceGroupName }),
    {
      key: "container",
      label: `Create ${TFSTATE_CONTAINER} container`,
      dependsOn: ["storage"],
      run: async ({ output }) => exists(await ensureStorageContainer(need(), subscriptionId, groupOf(output, "storage"), storageAccountName, TFSTATE_CONTAINER, tenantId)),
      verify: (context) => verify.container(context, groupOf(context.output, "storage"), storageAccountName, TFSTATE_CONTAINER),
    },
    // CanNotDelete stops deletes only, so the container, diagnostics and role below can still be written after it.
    {
      key: "lock",
      label: "Lock the storage account against deletion",
      dependsOn: ["storage"],
      run: async ({ output }) => {
        const scope = storageAccountScope(subscriptionId, groupOf(output, "storage"), storageAccountName);
        return exists(await ensureDeleteLock(need(), scope, TFSTATE_LOCK_NAME, "Holds Terraform state for every stage.", tenantId), "Already locked", "CanNotDelete");
      },
      verify: (context) => verify.deleteLock(context, storageAccountScope(subscriptionId, groupOf(context.output, "storage"), storageAccountName), TFSTATE_LOCK_NAME),
    },
    // The lock stops neither a write nor a delete of the state itself, so the log is how either is found out.
    {
      key: "blobdiag",
      label: "Send state writes and deletes to the workspace",
      dependsOn: ["storage", "law"],
      lockKeys: [coreTaskIds.blobService(storageAccountName)],
      run: async ({ output }) =>
        exists(
          await ensureBlobDiagnostics(need(), subscriptionId, groupOf(output, "storage"), storageAccountName, DIAGNOSTIC_SETTING_NAME, output<string>("law"), tenantId),
          "Already configured",
          "StorageWrite, StorageDelete"
        ),
      verify: (context) => verify.diagnostics(context, `${storageAccountScope(subscriptionId, groupOf(context.output, "storage"), storageAccountName)}/blobServices/default/providers/Microsoft.Insights/diagnosticSettings/${DIAGNOSTIC_SETTING_NAME}`, context.output<string>("law"), ["StorageWrite", "StorageDelete"]),
    },
    {
      key: "rbac",
      label: "Grant GitHub Actions access to Terraform state",
      dependsOn: ["storage", "rg-rbac"],
      run: async ({ output }) => {
        const scope = storageAccountScope(subscriptionId, groupOf(output, "storage"), storageAccountName);
        return exists(await ensureRbacRoleAtScope(need(), scope, output<string>("rg-rbac"), "Storage Blob Data Contributor", tenantId), "Already assigned", "Storage Blob Data Contributor");
      },
      verify: (context) => verify.role(context, storageAccountScope(subscriptionId, groupOf(context.output, "storage"), storageAccountName), context.output<string>("rg-rbac"), "Storage Blob Data Contributor"),
    },
    {
      key: "operator-rbac",
      label: "Grant you access to Terraform state",
      dependsOn: ["storage"],
      run: async ({ output }) => {
        const operator = await getOperatorToGrant(need(), tenantId);
        if (!operator) return { status: "skipped", detail: "You're in PrivilegedAccounts, which Create admin users grants" };
        const scope = storageAccountScope(subscriptionId, groupOf(output, "storage"), storageAccountName);
        return { ...exists(await ensureRbacRoleAtScope(need(), scope, operator, "Storage Blob Data Contributor", tenantId, "User"), "Already assigned", "Storage Blob Data Contributor"), output: operator };
      },
      verify: async (context, { output: operator }) => typeof operator !== "string"
        || verify.role(context, storageAccountScope(subscriptionId, groupOf(context.output, "storage"), storageAccountName), operator, "Storage Blob Data Contributor"),
    },
  ];
}

// ─── Domain ───────────────────────────────────────────────────────────────────

type DomainInput = Target & {
  corpName: string;
  dnsName: string;
  resourceGroupName: string;
  lawName: string;
};

// The group and workspace are shared with the Terraform state part, the TXT record waits for zone and domain.
export function domainPart(input: DomainInput): ProvisionTaskDef[] {
  const { azureAccount, subscriptionId, tenantId, corpName, dnsName, resourceGroupName, lawName } = input;
  const need = accountOrThrow(azureAccount, !!subscriptionId && !!corpName && !!dnsName, "Sign in to Azure and set the subscription, company code and domain first");
  const verify = coreInfraVerification(input, need);
  return [
    ...groupAndWorkspace(input, need, resourceGroupName, lawName),
    {
      key: "dns",
      label: `Create DNS zone ${dnsName}`,
      dependsOn: ["rg"],
      run: async () => {
        const zone = await ensureDnsZone(need(), subscriptionId, resourceGroupName, dnsName, tenantId);
        return { status: zone.result === "exists" ? "skipped" : "completed", detail: zone.nameServers.join(", ") };
      },
      verify: (context) => verify.dnsZone(context, resourceGroupName, dnsName),
    },
    {
      key: "domain",
      label: "Add custom domain to Entra ID",
      run: async () => {
        const domain = await getEntraDomain(need(), dnsName, tenantId);
        if (domain) return { status: "skipped", detail: domain.isVerified ? "Already added and verified" : "Already added — not yet verified", output: domain.isVerified };
        const created = await createEntraDomain(need(), dnsName, tenantId);
        return { status: "completed", output: created.isVerified };
      },
      verify: (context) => verify.domain(context, dnsName),
    },
    {
      key: "txt",
      label: "Create domain-verification TXT record",
      dependsOn: ["dns", "domain"],
      run: async ({ output }: TaskContext) => {
        if (output<boolean>("domain")) return { status: "skipped", detail: "Domain already verified" };
        const txtToken = await getDomainVerificationTxt(need(), dnsName, tenantId);
        if (!txtToken) throw new Error("No TXT verification record returned by Microsoft Graph");
        const txt = await ensureDnsTxtRecord(need(), subscriptionId, resourceGroupName, dnsName, txtToken, tenantId);
        return { status: txt === "exists" ? "skipped" : "completed", detail: txtToken };
      },
      verify: (context, outcome) => context.output<boolean>("domain")
        ? verify.domain(context, dnsName, true)
        : verify.dnsTxt(context, resourceGroupName, dnsName, outcome.detail ?? ""),
    },
  ];
}

// ─── Frontend ─────────────────────────────────────────────────────────────────

type FrontendInput = Target & { resourceGroupName: string; lawName: string; webStorageAccountName: string };

export type InstallerAppOutput = { clientId: string; siteBaseUrl: string };

// The private group and workspace are shared with the backend, the app registration waits for static hosting.
export function frontendPart(input: FrontendInput): ProvisionTaskDef[] {
  const { azureAccount, subscriptionId, tenantId, resourceGroupName, lawName, webStorageAccountName } = input;
  const need = accountOrThrow(azureAccount, !!subscriptionId, "Sign in to Azure and select a subscription first");
  const verify = coreInfraVerification(input, need);
  return [
    ...groupAndWorkspace(input, need, resourceGroupName, lawName),
    storageAccount(input, need, { key: "webStorage", resourceKey: "siteStorage", name: webStorageAccountName, resourceGroupName, requireGroup: true }),
    {
      key: "webBlob",
      label: "Enable static website hosting and reach the blob service",
      dependsOn: ["webStorage"],
      lockKeys: [coreTaskIds.blobService(webStorageAccountName)],
      run: async ({ output }) => {
        let siteUrl = await getStaticWebsiteUrl(need(), subscriptionId, webStorageAccountName, tenantId);
        if (!siteUrl) {
          // A new account may expose its web endpoint only after static hosting is enabled.
          await ensureBlobServiceProperties(need(), subscriptionId, groupOf(output, "webStorage"), webStorageAccountName, [window.location.origin], tenantId);
          siteUrl = await getStaticWebsiteUrl(need(), subscriptionId, webStorageAccountName, tenantId);
        }
        if (!siteUrl) throw new Error("The site's web endpoint is not available yet");
        const origins = siteStorageOrigins(siteUrl);
        await ensureBlobServiceProperties(need(), subscriptionId, groupOf(output, "webStorage"), webStorageAccountName, origins, tenantId);
        return { status: "completed", detail: origins.join(", ") };
      },
      verify: async (context) => {
        const siteUrl = await getStaticWebsiteUrl(need(), subscriptionId, webStorageAccountName, tenantId);
        if (!siteUrl) throw new Error("The site's web endpoint is not available yet");
        return verify.staticWebsite(context, groupOf(context.output, "webStorage"), webStorageAccountName, siteStorageOrigins(siteUrl));
      },
    },
    // One setting per subscription, shared with the core part, so a combined run writes it once to the core workspace.
    {
      key: "activityLog",
      id: coreTaskIds.subscriptionDiagnostics(subscriptionId, DIAGNOSTIC_SETTING_NAME),
      label: "Send subscription activity to the workspace",
      dependsOn: ["law"],
      run: async ({ output }) => exists(await ensureSubscriptionDiagnostics(need(), subscriptionId, DIAGNOSTIC_SETTING_NAME, output<string>("law"), tenantId)),
      verify: (context) => verify.diagnostics(context, `/subscriptions/${subscriptionId}/providers/Microsoft.Insights/diagnosticSettings/${DIAGNOSTIC_SETTING_NAME}`, context.output<string>("law"), ["Administrative", "Security"]),
    },
    {
      key: "diagnostics",
      label: "Send blob writes to the workspace",
      dependsOn: ["law", "webStorage"],
      lockKeys: [coreTaskIds.blobService(webStorageAccountName)],
      run: async ({ output }) =>
        exists(await ensureBlobDiagnostics(need(), subscriptionId, groupOf(output, "webStorage"), webStorageAccountName, DIAGNOSTIC_SETTING_NAME, output<string>("law"), tenantId)),
      verify: (context) => verify.diagnostics(context, `${storageAccountScope(subscriptionId, groupOf(context.output, "webStorage"), webStorageAccountName)}/blobServices/default/providers/Microsoft.Insights/diagnosticSettings/${DIAGNOSTIC_SETTING_NAME}`, context.output<string>("law"), ["StorageWrite", "StorageDelete"]),
    },
    // The redirect uri is the site this card just created, so the app is registered after it.
    {
      key: "installerApp",
      label: `Create app registration ${getPrivateInstallerAppName()}`,
      dependsOn: ["webBlob"],
      run: async (context) => {
        const siteUrl = await getStaticWebsiteUrl(need(), subscriptionId, webStorageAccountName, tenantId);
        if (!siteUrl) throw new Error("The site's web endpoint is not available yet");
        // TODO: Decide whether the custom domain should be the entry point, currently using the hosting static website URL.
        const redirectUris = installerRedirectUris(siteUrl);
        const existingInstaller = await getExistingApp(need(), getPrivateInstallerAppName(), tenantId);
        const installerApp =
          existingInstaller ?? (await createSpaAppRegistration(need(), getPrivateInstallerAppName(), redirectUris, PRIVATE_INSTALLER_DELEGATED, tenantId));
        // An app created just now already carries the uris; an older one predates this storage account.
        const addedUris = existingInstaller ? await updateInstallerRedirects(need(), existingInstaller.id, redirectUris, tenantId, context.correlationId) : [];
        const outcome: TaskOutcome = addedUris.length ? { status: "completed", detail: `Added redirect URI ${addedUris.join(", ")}` } : exists(existingInstaller ? "exists" : "created");
        return { ...outcome, output: { clientId: installerApp.appId, siteBaseUrl: new URL(import.meta.env.BASE_URL, siteUrl).href } satisfies InstallerAppOutput };
      },
      verify: (context, outcome) => verify.installerApplication(context, groupOf(context.output, "webStorage"), webStorageAccountName, clientIdFromResult(outcome), getPrivateInstallerAppName()),
    },
    // Without a service principal there is no enterprise application to consent to or hold a grant.
    {
      key: "installerSp",
      label: `List ${getPrivateInstallerAppName()} under enterprise applications`,
      dependsOn: ["installerApp"],
      run: async ({ output }) => {
        const appId = output<InstallerAppOutput>("installerApp").clientId;
        const existingInstallerSp = await getExistingSP(need(), appId, tenantId);
        if (!existingInstallerSp) await createServicePrincipal(need(), appId, tenantId);
        return exists(existingInstallerSp ? "exists" : "created");
      },
      verify: (context) => verify.servicePrincipal(context, context.output<InstallerAppOutput>("installerApp").clientId),
    },
  ];
}

// ─── Backend ──────────────────────────────────────────────────────────────────

type BackendInput = Target & {
  resourceGroupName: string;
  lawName: string;
  appInsightsName: string;
  storageAccountName: string;
  webPubSubName: string;
  functionAppName: string;
  planName: string;
  pipelineAppName: string;
  siteStorageAccountName: string;
  siteStorageTaskId: string; // Another part's task, so the caller supplies it.
  allowedOrigins: string[]; // The private site's own origin is added once its storage exists.
  githubAccount: Account | null;
  githubRepo: string;
  githubRepoId: number | null;
  githubEnvName: string | null;
};

function terminalAppSettings(storageAccountName: string, webPubSubName: string, allowedOrigins: string[]): Record<string, string> {
  return {
    APPLICATIONINSIGHTS_AUTHENTICATION_STRING: "Authorization=AAD",
    AzureWebJobsStorage__accountName: storageAccountName,
    AzureWebJobsStorage__credential: "managedidentity",
    AzureWebJobsStorage__blobServiceUri: `https://${storageAccountName}.blob.core.windows.net/`,
    AzureWebJobsStorage__tableServiceUri: `https://${storageAccountName}.table.core.windows.net/`,
    AzureWebJobsStorage__queueServiceUri: `https://${storageAccountName}.queue.core.windows.net/`,
    ALLOWED_ORIGINS: allowedOrigins.join(","),
    WEBPUBSUB_ENDPOINT: `${webPubSubName}.webpubsub.azure.com`,
    HUB_NAME: TERMINAL_HUB,
    SESSION_TABLE_ACCOUNT_NAME: storageAccountName,
    SESSION_TABLE_NAME: TERMINAL_SESSION_TABLE,
  };
}

// The private group and workspace are shared with the frontend, the Function App waits for storage and Web PubSub.
export function backendPart(input: BackendInput): ProvisionTaskDef[] {
  const { azureAccount, subscriptionId, tenantId, location, resourceGroupName, lawName, appInsightsName, storageAccountName, webPubSubName, functionAppName, planName, pipelineAppName, siteStorageAccountName, siteStorageTaskId } = input;
  const { githubAccount, githubRepo, githubRepoId, githubEnvName } = input;
  const need = accountOrThrow(azureAccount, !!subscriptionId, "Sign in to Azure and select a subscription first");
  const verify = coreInfraVerification(input, need);
  const readAllowedOrigins = async () => {
    const siteUrl = await getStaticWebsiteUrl(need(), subscriptionId, siteStorageAccountName, tenantId);
    if (!siteUrl) throw new Error("The site's web endpoint is not available yet");
    return [...new Set([...input.allowedOrigins, new URL(siteUrl).origin])];
  };
  const deploymentUrl = `https://${storageAccountName}.blob.core.windows.net/${TERMINAL_DEPLOY_CONTAINER}`;
  const storageScope = (context: TaskContext) => storageAccountScope(subscriptionId, groupOf(context.output, "storage"), storageAccountName);
  const pubSubScope = (context: TaskContext) => webPubSubScope(subscriptionId, groupOf(context.output, "wps"), webPubSubName);
  const appPrincipal = (context: TaskContext) => context.output<string>("app");
  return [
    ...groupAndWorkspace(input, need, resourceGroupName, lawName),
    {
      key: "appins",
      label: `Create Application Insights ${appInsightsName}`,
      dependsOn: ["law"],
      run: async ({ output }) => {
        // App Insights wants the workspace's resource id, not its name.
        const created = await ensureAppInsights(need(), subscriptionId, resourceGroupName, appInsightsName, location, output<string>("law"), tenantId);
        const connection = await getAppInsightsConnectionString(need(), subscriptionId, resourceGroupName, appInsightsName, tenantId);
        return { ...exists(created), output: connection };
      },
      verify: (context) => verify.appInsights(context, resourceGroupName, appInsightsName, context.output<string>("law")),
    },
    storageAccount(input, need, { key: "storage", resourceKey: "storage", name: storageAccountName, resourceGroupName, requireGroup: true }),
    {
      key: "table",
      label: `Create ${TERMINAL_SESSION_TABLE} table`,
      dependsOn: ["storage"],
      run: async ({ output }) => exists(await ensureStorageTable(need(), subscriptionId, groupOf(output, "storage"), storageAccountName, TERMINAL_SESSION_TABLE, tenantId)),
      verify: (context) => verify.table(context, groupOf(context.output, "storage"), storageAccountName, TERMINAL_SESSION_TABLE),
    },
    {
      key: "container",
      label: `Create ${TERMINAL_DEPLOY_CONTAINER} container`,
      dependsOn: ["storage"],
      run: async ({ output }) => exists(await ensureStorageContainer(need(), subscriptionId, groupOf(output, "storage"), storageAccountName, TERMINAL_DEPLOY_CONTAINER, tenantId)),
      verify: (context) => verify.container(context, groupOf(context.output, "storage"), storageAccountName, TERMINAL_DEPLOY_CONTAINER),
    },
    {
      key: "wps",
      label: `Create Web PubSub ${webPubSubName}`,
      dependsOn: ["rg"],
      resourceKey: "webPubSub",
      run: async () => {
        // Its host is global, so an existing resource must be found before creation.
        const group = (await findWebPubSubGroup(need(), subscriptionId, webPubSubName, tenantId)) ?? resourceGroupName;
        if (!sameGroup(group, resourceGroupName)) throw new ResourceNameError(`"${webPubSubName}" is taken somewhere in Azure — choose a different one`);
        return { ...exists(await ensureWebPubSub(need(), subscriptionId, group, webPubSubName, location, "Free_F1", tenantId)), output: { group } };
      },
      verify: (context, outcome) => verify.webPubSub(context, groupFromResult(outcome), webPubSubName),
    },
    {
      key: "hub",
      label: `Configure hub ${TERMINAL_HUB}`,
      dependsOn: ["wps"],
      run: async ({ output }) => exists(await ensureWebPubSubHub(need(), subscriptionId, groupOf(output, "wps"), webPubSubName, TERMINAL_HUB, tenantId)),
      verify: (context) => verify.hub(context, groupOf(context.output, "wps"), webPubSubName, TERMINAL_HUB),
    },
    {
      key: "plan",
      label: "Create Flex Consumption plan",
      dependsOn: ["rg"],
      resourceKey: "functionApp",
      run: async () => {
        // Its host is global, so an existing resource must be found before creation.
        const group = (await findFunctionAppGroup(need(), subscriptionId, functionAppName, tenantId)) ?? resourceGroupName;
        if (!sameGroup(group, resourceGroupName)) throw new ResourceNameError(`"${functionAppName}" is taken somewhere in Azure — choose a different one`);
        return { ...exists(await ensureFlexServicePlan(need(), subscriptionId, group, planName, location, tenantId)), output: { group } };
      },
      verify: (context, outcome) => verify.plan(context, groupFromResult(outcome), planName),
    },
    {
      key: "app",
      label: `Create Function App ${functionAppName}`,
      dependsOn: ["plan", "storage", "container", "wps", siteStorageTaskId],
      resourceKey: "functionApp",
      run: async ({ output }) => {
        const appGroup = groupOf(output, "plan");
        const allowedOrigins = await readAllowedOrigins();
        const { result: appResult, principalId } = await ensureFlexFunctionApp(
          need(),
          subscriptionId,
          appGroup,
          functionAppName,
          location,
          servicePlanId(subscriptionId, appGroup, planName),
          deploymentUrl,
          terminalAppSettings(storageAccountName, webPubSubName, allowedOrigins),
          allowedOrigins,
          tenantId
        );
        return { ...exists(appResult), output: principalId };
      },
      verify: async (context) => {
        const group = groupOf(context.output, "plan");
        const allowedOrigins = await readAllowedOrigins();
        return verify.functionApp(context, group, functionAppName, servicePlanId(subscriptionId, group, planName), deploymentUrl, terminalAppSettings(storageAccountName, webPubSubName, allowedOrigins), allowedOrigins);
      },
    },
    roleAssignment(input, need, { key: "blobRbac", label: "Grant the Function App Storage Blob Data Contributor", dependsOn: ["app", "storage"], scope: storageScope, principal: appPrincipal, role: "Storage Blob Data Contributor" }),
    roleAssignment(input, need, { key: "queueRbac", label: "Grant the Function App Storage Queue Data Contributor", dependsOn: ["app", "storage"], scope: storageScope, principal: appPrincipal, role: "Storage Queue Data Contributor" }),
    roleAssignment(input, need, { key: "tableRbac", label: "Grant the Function App Storage Table Data Contributor", dependsOn: ["app", "storage"], scope: storageScope, principal: appPrincipal, role: "Storage Table Data Contributor" }),
    roleAssignment(input, need, { key: "pubSubRbac", label: "Grant the Function App Web PubSub Service Owner", dependsOn: ["app", "wps"], scope: pubSubScope, principal: appPrincipal, role: "Web PubSub Service Owner" }),
    roleAssignment(input, need, { key: "metricsRbac", label: "Grant the Function App Monitoring Metrics Publisher", dependsOn: ["app", "appins"], scope: () => appInsightsScope(subscriptionId, resourceGroupName, appInsightsName), principal: appPrincipal, role: "Monitoring Metrics Publisher" }),
    {
      key: "pipelineApp",
      label: `Create app registration ${pipelineAppName}`,
      run: async () => {
        const existingApp = await getExistingApp(need(), pipelineAppName, tenantId);
        const app = existingApp ?? (await createAppRegistration(need(), pipelineAppName, [], tenantId));
        return { ...exists(existingApp ? "exists" : "created"), output: { id: app.id, appId: app.appId } };
      },
      verify: (context, outcome) => verify.application(context, clientIdFromResult(outcome), pipelineAppName),
    },
    {
      key: "pipelineSp",
      label: `List ${pipelineAppName} under enterprise applications`,
      dependsOn: ["pipelineApp"],
      run: async ({ output }) => {
        const { appId } = output<{ appId: string }>("pipelineApp");
        const existingSp = await getExistingSP(need(), appId, tenantId);
        const sp = existingSp ?? (await createServicePrincipal(need(), appId, tenantId));
        return { ...exists(existingSp ? "exists" : "created"), output: sp.id };
      },
      verify: (context) => verify.servicePrincipal(context, context.output<{ appId: string }>("pipelineApp").appId),
    },
    {
      key: "pipelineCreds",
      label: `Add GitHub OIDC credential for ${githubEnvName}`,
      dependsOn: ["pipelineApp"],
      run: async ({ output }) => {
        if (!githubAccount || githubRepoId === null || !githubEnvName) throw new Error("Select the GitHub account, repository and environment first");
        const cred = getFederatedCredential(githubAccount.login, githubAccount.id, githubRepo, githubRepoId, githubEnvName);
        const addedCred = await ensureFederatedCredential(need(), output<{ id: string }>("pipelineApp").id, cred.name, cred.subject, tenantId);
        return exists(addedCred ? "created" : "exists");
      },
      verify: (context) => {
        if (!githubAccount || githubRepoId === null || !githubEnvName) throw new Error("Missing credential verification inputs");
        const credential = getFederatedCredential(githubAccount.login, githubAccount.id, githubRepo, githubRepoId, githubEnvName);
        return verify.credential(context, context.output<{ id: string }>("pipelineApp").id, credential.subject);
      },
    },
    // Service Owner, not Service Reader: issuing a client token is a POST on the data plane.
    {
      key: "pipelineRbac",
      label: "Grant it Web PubSub Service Owner",
      dependsOn: ["pipelineSp", "wps"],
      run: async ({ output }) =>
        exists(await ensureRbacRoleAtScope(need(), webPubSubScope(subscriptionId, groupOf(output, "wps"), webPubSubName), output<string>("pipelineSp"), "Web PubSub Service Owner", tenantId)),
      verify: (context) => verify.role(context, pubSubScope(context), context.output<string>("pipelineSp"), "Web PubSub Service Owner"),
    },
  ];
}
