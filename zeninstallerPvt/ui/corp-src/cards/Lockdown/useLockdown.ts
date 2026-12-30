/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppContext, AppContextCardId, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { useGithubTargetV2, useGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, useRetryWhenAccessPasses, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { isConsentError } from "../../logic/consent";
import { functionAppFromApiUrl, getCoreResourceGroupName, getFunctionAppName, getPrivateResourceGroupName, getWebStorageAccountName } from "../../logic/naming";
import type { Lifecycle as CoreInfraLifecycle } from "../CoreInfraV2/stateMachine";
import type { BreakGlassAccount } from "./api";
import { HOST_POOL_DEFAULT, cardAccess, type Names } from "./config";
import { defaultRecipients, lockGroups, newCorrelationId, onlyBreakGlassRecipients, type LockGroup, type Tenant, type Waits } from "./logic";
import { catchUpWith, lockInBatch, newBatch, readTenant } from "./steps";
import {
  FINISH_FIRST,
  azureLoginCardId,
  canLifecycleTransition,
  cardId,
  conditionalAccessCardId,
  coreInfraCardId,
  deriveStatus,
  getBaseCardContext,
  githubLoginCardId,
  initialCardContext,
  initialState,
  pawDeployCardId,
  reducer,
  repoCardId,
  subscriptionCardId,
  type Lifecycle,
} from "./stateMachine";

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  groups: LockGroup[] | null; // The checklist, in order; null until read.
  breakGlass: BreakGlassAccount[] | null; // Enabled accounts in the group; null until read.
  finishFirst: string[]; // Cards better completed before the lock, and why.
  checking: boolean; // The settings are being read again.
  recheck: () => void;
  access: CardResourceAccessV2;
  recipients: { emails: string[]; onlyBreakGlass: boolean; set: (emails: string[]) => void }; // Who the sign-in alert emails.
  runningKeys: string[]; // The items being done.
  failures: Record<string, string>; // Why an item failed the last time, by its key.
  canRun: boolean;
  run: (itemKey: string) => void; // Does one item.
  error: string | null; // Reading the settings failed.
};

export interface UseLockdown {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: PrivateContext & { baseCardContext: UseLockdown["baseCardContext"] };
}

function waitFor({ cards }: PrivateContext["appContext"], ids: readonly AppContextCardId[]): string | null {
  const unfinished = ids.flatMap((id) => {
    const card = cards[id];
    if (!card?.initialised) return [id];
    return card.currentBaseCardStatus === "complete" ? [] : [card.title];
  });
  return unfinished.length ? `Needs these cards complete first: ${unfinished.join(", ")}.` : null;
}

// Blocked counts while what blocks it is being read.
function stillReading(cards: PrivateContext["appContext"]["cards"], id: AppContextCardId): boolean {
  const card = cards[id];
  if (!card?.initialised) return false;
  if (card.currentBaseCardStatus === "loading") return true;
  // It is ready, not loading, while checking a saved setup.
  if (id === coreInfraCardId && card.currentStatus === ("verifying" satisfies CoreInfraLifecycle)) return true;
  return card.currentBaseCardStatus === "blocked" && !!card.prerequisiteIds?.every((prerequisiteId) => {
    if (!prerequisiteId || stillReading(cards, prerequisiteId)) return true;
    const prerequisite = cards[prerequisiteId];
    // A null value keeps the next card blocked.
    return prerequisite?.initialised && prerequisite.currentBaseCardStatus === "complete" && !Object.values(prerequisite).includes(null);
  });
}

export function useLockdown(appStore: AppContext): UseLockdown {
  const queryClient = useQueryClient();
  const { appContext, prerequisites, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureAccount = prerequisites?.[azureLoginCardId].azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId].azureTenantId ?? "";
  const { [subscriptionCardId]: subscription, [coreInfraCardId]: coreInfra, [conditionalAccessCardId]: conditionalAccess } = appContext.cards;
  const subscriptionId = subscription?.initialised ? subscription.azureSubscription?.id ?? "" : "";
  const policies = conditionalAccess?.initialised ? conditionalAccess.conditionalAccessPolicies ?? [] : [];
  const allowedAdminDevices = conditionalAccess?.initialised ? conditionalAccess.allowedAdminDevices ?? 0 : 0;
  const corpName = coreInfra?.initialised ? coreInfra.corpName ?? "" : "";
  const homeAccountId = azureAccount?.homeAccountId;

  const { githubApi, target: githubTarget } = useGithubTargetV2(appContext, { githubLoginCardId, repoCardId }, !!prerequisites);
  const variables = useGithubVariablesV2({ target: githubTarget, api: githubApi });
  const { values } = variables;
  // Without the saved names it could lock the wrong things.
  const namesError = !githubApi || !githubTarget ? "Can't read the saved names without a GitHub connection. Sign in on the GitHub card."
    : variables.error ? "Couldn't load the saved names from GitHub. Reload them on the Repository & environment card."
    : null;
  const readFirst: AppContextCardId[] = [coreInfraCardId, pawDeployCardId, conditionalAccessCardId, ...FINISH_FIRST.map(({ id }) => id)];
  const cardsReading = readFirst.some((id) => stillReading(appContext.cards, id));
  const policiesWait = waitFor(appContext, [conditionalAccessCardId]);
  const waits: Waits = {
    hosts: waitFor(appContext, [coreInfraCardId, pawDeployCardId]) ?? namesError,
    policies: policiesWait,
    alert: policiesWait ?? namesError,
  };
  const names: Names | null = waits.hosts ? null : {
    hostPool: values.TF_VAR_HOST_POOL_NAME || HOST_POOL_DEFAULT,
    resourceGroup: corpName && getPrivateResourceGroupName(corpName),
    site: values.SITE_STORAGE_ACCOUNT || (corpName && getWebStorageAccountName(corpName)),
    api: functionAppFromApiUrl(values.VITE_API_URL) || (corpName && getFunctionAppName(corpName)),
  };
  const savedCorpName = values.NAME || corpName;
  const coreGroup = !namesError && subscriptionId && savedCorpName ? getCoreResourceGroupName(savedCorpName) : "";
  const target = azureAccount && tenantId && !variables.loading ? { account: azureAccount, tenantId, subscriptionId, coreGroup, names } : null;
  const [state, dispatch] = useReducer(reducer, initialState);
  const [pickedRecipients, setRecipients] = useState<string[] | null>(null);
  const batchRef = useRef(newBatch());

  const tenantKey = [cardId, "settings", homeAccountId, tenantId, subscriptionId, coreGroup, names] as const;
  const tenantQuery = useQuery({
    queryKey: tenantKey,
    enabled: !!target,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const read = await readTenant(target!);
      return catchUpWith(batchRef.current)(read);
    },
  });
  const tenant = tenantQuery.data ?? null;
  const recipients = pickedRecipients ?? (tenant ? defaultRecipients(tenant) : []);
  // A run keeps the recipients that were shown.
  const groupsOf = (read: Tenant) => lockGroups(read, policies, allowedAdminDevices, waits, recipients);
  const groups = tenant ? groupsOf(tenant) : null;
  const items = groups?.flatMap((group) => group.items) ?? [];
  const hasBreakGlass = !!tenant?.breakGlass.length;
  const readError = tenantQuery.error instanceof Error ? tenantQuery.error.message : null;
  // The access check reports missing consent.
  const error = readError && !isConsentError(readError) ? readError : null;

  // The check needs an id, though without names it asks Azure nothing.
  const access = useCardResourceAccessV2({ azureAccount, subscriptionId: target ? subscriptionId || "none" : "", tenantId: tenantId || undefined }, cardAccess(names));
  const { refetch: reread } = tenantQuery;
  const recheck = useCallback(() => void reread(), [reread]);
  useRetryWhenAccessPasses(access.status, tenantQuery.isError, recheck);

  const runningKeys = Object.keys(state.runs).filter((key) => state.runs[key].error === null);
  // Not when done since, by hand or after all.
  const failedItems = items.filter((item) => !item.locked && !!state.runs[item.key]?.error);

  const prerequisitesMet = !!prerequisites;
  const status = deriveStatus(state, {
    prerequisitesMet,
    blockedSummary,
    checking: cardsReading || variables.loading || (!!target && (tenantQuery.isPending || access.status === "checking" || access.status === "idle")),
    accessFailed: access.status === "error",
    accessGap: access.status === "warning",
    readError: !!error,
    done: groups ? items.filter((item) => item.locked).length : null,
    total: items.length,
    hasBreakGlass,
    runningItems: runningKeys.map((key) => items.find((item) => item.key === key)?.label ?? key),
    failedItems: failedItems.map((item) => item.label),
  });
  const { lifecycle, firstCheckDone } = status;
  const baseCardContext = getBaseCardContext(status, unmet);
  useEffect(() => {
    // Blocked forgets the first check and last run.
    if (!prerequisitesMet) {
      dispatch({ type: "blocked" });
      batchRef.current = newBatch();
    } else if (firstCheckDone) dispatch({ type: "first-check-finished" });
  }, [prerequisitesMet, firstCheckDone]);
  // Flags a move the state graph doesn't list.
  const previousLifecycleRef = useRef(lifecycle);
  useEffect(() => {
    const previous = previousLifecycleRef.current;
    previousLifecycleRef.current = lifecycle;
    if (import.meta.env.DEV && previous !== lifecycle && !canLifecycleTransition(previous, lifecycle)) {
      console.warn(`${cardId}: ${previous} → ${lifecycle} is not in stateGraph`);
    }
  }, [lifecycle]);

  const canRun = (lifecycle === "open" || lifecycle === "error") && access.status === "ready" && hasBreakGlass;
  const run = (itemKey: string) => {
    const item = items.find(({ key }) => key === itemKey);
    const batch = batchRef.current;
    if (!canRun || !target || !item || item.locked || item.waitsFor || batch.running.has(itemKey)) return;
    const id = newCorrelationId();
    dispatch({ type: "item-started", itemKey, id });
    lockInBatch(batch, item.action.type, {
      target,
      itemKey,
      itemsOf: (read) => groupsOf(read).flatMap((group) => group.items),
      onRead: (read) => queryClient.setQueryData<Tenant>(tenantKey, read),
    }).then((change) => {
      // Kept from the item's own answer: the lock may already refuse this account another read.
      queryClient.setQueryData<Tenant>(tenantKey, (current) => current && change(current));
      dispatch({ type: "item-finished", itemKey, id, error: null });
    }, (error: unknown) => dispatch({ type: "item-finished", itemKey, id, error: error instanceof Error ? error.message : String(error) }));
  };

  const finishFirst = FINISH_FIRST.flatMap(({ id, reason }) => {
    const card = appContext.cards[id];
    return card?.initialised && card.currentBaseCardStatus !== "complete" ? [`${card.title} isn't complete. ${reason}`] : [];
  });

  const accessKey = JSON.stringify(cardAccess(names));
  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: JSON.parse(accessKey) as ReturnType<typeof cardAccess> } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle, accessKey]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      groups,
      breakGlass: tenant?.breakGlass ?? null,
      finishFirst,
      checking: tenantQuery.isFetching,
      recheck,
      access,
      recipients: { emails: recipients, onlyBreakGlass: !!tenant && onlyBreakGlassRecipients(tenant, recipients), set: setRecipients },
      runningKeys,
      failures: Object.fromEntries(failedItems.map(({ key }) => [key, state.runs[key].error ?? ""])),
      canRun,
      run,
      error,
    },
  };
}
