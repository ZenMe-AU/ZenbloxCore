/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { findDnsZone } from "../../../api/azureArm";
import { getEntraDomain, getDomainVerificationTxt } from "../../../api/azureGraph";
import { isConsentError } from "../../../logic/consent";
import { getCoreResourceGroupName, getCoreLogAnalyticsName } from "../../../logic/naming";
import { createResultStorage } from "../../../logic/resultStorage";
import { isDomainName } from "../../../logic/variables";
import type { ProvisionModule } from "../../../logic/provisioning";
import { domainPart } from "./provisioningParts";
import type { ResettableHook, AzureTarget, CardHook } from "../../../types";

export type CreateDomainResult = {
  corpName: string;
  dnsName: string;
  subscriptionId: string;
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UseDomainPartParams extends AzureTarget {
  location: string; // The card's region, shared by every part.
  corpName: string;
  dnsName: string;
}

export interface UseDomainPart extends Pick<CardHook, "done">, ResettableHook {
  provisioning: ProvisionModule; // This part's tasks, for a card that runs several parts as one graph.
  checkingStatus: boolean;
  checkStatusError: string | null;
  resourceGroupName: string;
  runNonce: number;
}

const RESULT_KEY = "zeninstaller_create_domain_result";

const { save: saveResult, load: loadResult } = createResultStorage<CreateDomainResult>(RESULT_KEY);

// Creates the DNS zone, adds the domain to Entra and writes its TXT record; verifying it is the dns_verify card's job.
export function useDomainPart({ azureAccount, subscriptionId, location, corpName, dnsName, tenantId }: UseDomainPartParams): UseDomainPart {
  const [result, setResult] = useState<CreateDomainResult | null>(loadResult);
  const [runNonce, setRunNonce] = useState(0);

  const resourceGroupName = getCoreResourceGroupName(corpName);
  const lawName = getCoreLogAnalyticsName(corpName);

  // Ask Graph whether the domain is already set up, since localStorage misses setup done elsewhere or by hand.
  // Keyed, so an answer for another domain never shows, and changing the domain mid-check never leaves it checking.
  // A value that can't be a domain is a typo to fix, not a domain to look up in Graph and DNS.
  const statusKey = azureAccount && subscriptionId && corpName && isDomainName(dnsName) ? [azureAccount.homeAccountId, subscriptionId, tenantId, dnsName].join("|") : null;
  const [status, setStatus] = useState<{ key: string; setUp: boolean; error: string | null }>();
  useEffect(() => {
    if (!statusKey || !azureAccount) return;
    let cancelled = false;
    const settle = (setUp: boolean, error: string | null) => {
      if (!cancelled) setStatus({ key: statusKey, setUp, error });
    };
    const setUp = async () => {
      const domain = await getEntraDomain(azureAccount, dnsName, tenantId);
      if (!domain) return false;
      if (domain.isVerified) return true;
      // Added but unverified: the resources are in place once the zone holds Microsoft's TXT value.
      const [expected, zone] = await Promise.all([
        getDomainVerificationTxt(azureAccount, dnsName, tenantId),
        findDnsZone(azureAccount, subscriptionId, dnsName, tenantId),
      ]);
      return !!expected && !!zone?.txtValues.includes(expected);
    };
    setUp().then((found) => settle(found, null), (err: unknown) => {
      const message = err instanceof Error ? err.message : "";
      // Expected before Domain.ReadWrite.All is granted; the access check asks for that consent.
      settle(false, isConsentError(message) ? null : message || "Failed to check domain status");
    });
    return () => {
      cancelled = true;
    };
  }, [statusKey, azureAccount, subscriptionId, tenantId, dnsName]);
  const currentStatus = status?.key === statusKey ? status : undefined;
  const checkingStatus = !!statusKey && !currentStatus;
  const checkStatusError = currentStatus?.error ?? null;
  // A result from this browser counts only for the current NAME/DNS/subscription; Graph's answer counts either way.
  const done = !!result && result.corpName === corpName && result.dnsName === dnsName && result.subscriptionId === subscriptionId
    || currentStatus?.setUp === true;

  const provisioning = useMemo<ProvisionModule>(() => ({
    id: "create_domain",
    label: "DNS & custom domain",
    onComplete: () => {
      const r: CreateDomainResult = { corpName, dnsName, subscriptionId };
      setResult(r);
      saveResult(r);
      setRunNonce((n) => n + 1);
    },
    tasks: domainPart({ azureAccount, subscriptionId, tenantId, location, corpName, dnsName, resourceGroupName, lawName }),
  }), [azureAccount, subscriptionId, corpName, dnsName, tenantId, location, resourceGroupName, lawName]);

  const reset = useCallback(() => {
    setResult(null);
    saveResult(null);
  }, []);

  return {
    checkingStatus,
    checkStatusError,
    provisioning,
    resourceGroupName,
    runNonce,
    reset,
    done,
  };
}
