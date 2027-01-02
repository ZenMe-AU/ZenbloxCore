/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useReducer, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { findDnsZone } from "../../api/azureArm";
import { getEntraDomain, listVerifiedDomains, setPrimaryEntraDomain, verifyEntraDomain, type VerifiedDomain } from "../../api/azureGraph";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { AZURE_CLIENT_ID } from "../../config/azureConfig";
import { useGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { isConsentError } from "../../logic/consent";
import { isDomainName } from "../../logic/variables";
import { cardAccess } from "./config";
import {
  azureLoginCardId,
  canLifecycleTransition,
  cardId,
  deriveStatus,
  getBaseCardContext,
  githubLoginCardId,
  initialCardContext,
  initialState,
  reducer,
  repoCardId,
  subscriptionCardId,
  type Lifecycle,
  type PrimaryState,
  type VerifyState,
} from "./stateMachine";

type DomainStatus = { isVerified: boolean; isDefault: boolean } | null;

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  dnsName: string;
  checkingStatus: boolean;
  checkStatusError: string | null;
  domainVerified: boolean;
  // The DNS zone's name servers, for the registrar while the domain is unverified.
  nameServers: string[];
  isPrimary: boolean;
  verifyState: VerifyState;
  verifyError: string | null;
  canVerify: boolean;
  verify: () => Promise<void>;
  primaryState: PrimaryState;
  primaryError: string | null;
  canSetPrimary: boolean;
  setPrimary: () => Promise<void>;
  // Domains this tenant has already proved it owns.
  verifiedDomains: VerifiedDomain[];
};

export interface UseDnsVerifyV2 {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: PrivateContext & { baseCardContext: UseDnsVerifyV2["baseCardContext"] };
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "");

// Both whether the domain is verified and whether it is primary are always read back from Graph, never saved here.
export function useDnsVerifyV2(appStore: AppContext): UseDnsVerifyV2 {
  const queryClient = useQueryClient();
  const { appContext, prerequisites, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureAccount = prerequisites?.[azureLoginCardId].azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId].azureTenantId ?? "";
  const subscriptionId = prerequisites?.[subscriptionCardId].azureSubscription?.id ?? "";
  // The domain is the GitHub environment's DNS variable, as on the hosting card; GitHub is called from the browser.
  const githubRepository = prerequisites?.[repoCardId].githubRepository ?? null;
  const githubLogin = appContext.cards[githubLoginCardId];
  const githubToken = prerequisites && githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const variables = useGithubVariablesV2({ target: githubRepository, api: githubApi });
  const dnsName = (variables.values.DNS ?? "").toLowerCase();
  const [state, dispatch] = useReducer(reducer, initialState);

  const domainKey = [cardId, "domain", azureAccount?.homeAccountId, tenantId, dnsName];
  const domainQuery = useQuery({
    queryKey: domainKey,
    enabled: !!azureAccount && isDomainName(dnsName),
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<DomainStatus> => {
      const domain = await getEntraDomain(azureAccount!, dnsName, tenantId);
      return domain && { isVerified: domain.isVerified, isDefault: domain.isDefault };
    },
  });
  const domainVerified = !!domainQuery.data?.isVerified;
  const isPrimary = !!domainQuery.data?.isDefault;
  // Read from the zone itself, so they show on any device and not only where the zone was created.
  const zoneQuery = useQuery({
    queryKey: [cardId, "name-servers", azureAccount?.homeAccountId, subscriptionId, tenantId, dnsName],
    enabled: !!azureAccount && !!subscriptionId && domainQuery.isSuccess && !domainVerified,
    staleTime: Infinity,
    retry: false,
    queryFn: () => findDnsZone(azureAccount!, subscriptionId, dnsName, tenantId).then((zone) => zone?.nameServers ?? []),
  });
  const verifiedDomainsKey = [cardId, "verified-domains", azureAccount?.homeAccountId, tenantId];
  const verifiedDomainsQuery = useQuery({
    queryKey: verifiedDomainsKey,
    enabled: !!azureAccount,
    staleTime: Infinity,
    retry: false,
    // Empty until the tenant id loads, and getToken's ?? treats "" as a real tenant.
    queryFn: () => listVerifiedDomains(azureAccount!, tenantId || undefined).catch((error: unknown) => {
      // Silently empty was indistinguishable from "the call never happened" — say which it is.
      console.warn("Could not list verified domains:", messageOf(error) || error);
      return [];
    }),
  });

  // Expected before Domain.ReadWrite.All is granted; the hosting card asks for it.
  const failedCheck = [domainQuery, zoneQuery].find((query) => query.isError && !isConsentError(messageOf(query.error)));
  const checkStatusError = failedCheck ? messageOf(failedCheck.error) || "Failed to check domain status" : null;
  const checkingStatus = domainQuery.isFetching || zoneQuery.isFetching;

  const prerequisitesMet = !!prerequisites;
  const status = deriveStatus(state, {
    prerequisitesMet,
    blockedSummary,
    configured: !!AZURE_CLIENT_ID,
    checking: variables.loading || domainQuery.isFetching,
    verified: domainVerified,
    isPrimary,
    dnsName,
  });
  const { lifecycle, verifyState, primaryState, firstCheckDone } = status;
  const baseCardContext = getBaseCardContext(status, unmet);
  useEffect(() => {
    // Blocked forgets the first check and what the actions reported, so the card checks again once its prerequisites are complete.
    if (!prerequisitesMet) dispatch({ type: "blocked" });
    else if (firstCheckDone) dispatch({ type: "first-check-finished" });
  }, [prerequisitesMet, firstCheckDone]);
  // The graph documents the derived moves; flag one it doesn't list so the diagram gets fixed, not the card blocked.
  const previousLifecycleRef = useRef(lifecycle);
  useEffect(() => {
    const previous = previousLifecycleRef.current;
    previousLifecycleRef.current = lifecycle;
    if (import.meta.env.DEV && previous !== lifecycle && !canLifecycleTransition(previous, lifecycle)) {
      console.warn(`${cardId}: ${previous} → ${lifecycle} is not in stateGraph`);
    }
  }, [lifecycle]);

  const canVerify = canLifecycleTransition(lifecycle, "verifying") && !!azureAccount && isDomainName(dnsName);
  const verify = async () => {
    if (!canVerify || !azureAccount) return;
    dispatch({ type: "verify-started" });
    try {
      const domain = await verifyEntraDomain(azureAccount, dnsName, tenantId);
      queryClient.setQueryData<DomainStatus>(domainKey, { isVerified: domain.isVerified, isDefault: domain.isDefault });
      dispatch({ type: "verify-finished", verified: domain.isVerified });
      void queryClient.invalidateQueries({ queryKey: verifiedDomainsKey });
    } catch (error) {
      const message = messageOf(error) || "Verification failed";
      if (!isConsentError(message)) console.warn("[dns-verify] verify failed:", message);
      dispatch({
        type: "verify-failed",
        error: isConsentError(message)
          ? "Additional consent required — run the private hosting environment setup once to grant it."
          : "Verification failed — make sure your registrar's NS records point to the Azure DNS name servers, then retry after DNS propagates.",
      });
    }
  };
  // Optional, and only once the domain is verified; its failure leaves the verification standing.
  const canSetPrimary = lifecycle === "complete" && (primaryState === "optional" || primaryState === "failed");
  const setPrimary = async () => {
    if (!canSetPrimary || !azureAccount) return;
    dispatch({ type: "primary-started" });
    try {
      await setPrimaryEntraDomain(azureAccount, dnsName, tenantId);
      // Shows what Graph now reports rather than assuming the change took.
      const domain = await getEntraDomain(azureAccount, dnsName, tenantId);
      queryClient.setQueryData<DomainStatus>(domainKey, domain && { isVerified: domain.isVerified, isDefault: domain.isDefault });
      dispatch({ type: "primary-finished" });
      void queryClient.invalidateQueries({ queryKey: verifiedDomainsKey });
    } catch (error) {
      dispatch({ type: "primary-failed", error: messageOf(error) || "Unknown error" });
    }
  };

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: cardAccess } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      dnsName,
      checkingStatus,
      checkStatusError,
      domainVerified,
      nameServers: domainVerified ? [] : zoneQuery.data ?? [],
      isPrimary,
      verifyState,
      verifyError: state.verifyError,
      canVerify,
      verify,
      primaryState,
      primaryError: state.primaryError,
      canSetPrimary,
      setPrimary,
      verifiedDomains: verifiedDomainsQuery.data ?? [],
    },
  };
}
