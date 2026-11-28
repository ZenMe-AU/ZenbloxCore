/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { findDnsZone } from "../../api/azureArm";
import { useCardResourceAccess, type CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import { getEntraDomain, getDomainVerificationTxt } from "../../api/azureGraph";
import { isConsentError } from "../../logic/consent";
import { getCoreResourceGroupName, getCoreLogAnalyticsName } from "../../logic/naming";
import { createResultStorage } from "../../logic/resultStorage";
import { isDomainName } from "../../logic/variables";
import type { ProvisionModule } from "../../logic/provisioning";
import { createDomainAccess } from "./config";
import { domainPart, onForbidden } from "./provisioningParts";
import type { ResettableHook, AzureTarget, CardHook } from "../../types";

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
  creationAccess: CardResourceAccess;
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

  // A persisted result only counts if it matches the current NAME/DNS/subscription.
  const done = !!result && result.corpName === corpName && result.dnsName === dnsName && result.subscriptionId === subscriptionId;

  const resourceGroupName = getCoreResourceGroupName(corpName);
  const lawName = getCoreLogAnalyticsName(corpName);
  const creationAccess = useCardResourceAccess({ azureAccount, subscriptionId: corpName && dnsName ? subscriptionId : "", tenantId }, createDomainAccess(resourceGroupName, lawName, dnsName));
  const { reportFailure: reportAccessFailure } = creationAccess;

  // Ask Graph whether the domain is already set up, since localStorage misses setup done elsewhere or by hand.
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [checkStatusError, setCheckStatusError] = useState<string | null>(null);

  useEffect(() => {
    // A value that can't be a domain is a typo to fix, not a domain to look up in Graph and DNS.
    if (!azureAccount || !subscriptionId || !corpName || !isDomainName(dnsName)) return;
    let cancelled = false;
    setCheckingStatus(true);
    setCheckStatusError(null);
    getEntraDomain(azureAccount, dnsName, tenantId)
      .then(async (domain) => {
        if (cancelled || !domain) return;
        const save = () => {
          const r: CreateDomainResult = { corpName, dnsName, subscriptionId };
          setResult(r);
          saveResult(r);
        };
        if (domain.isVerified) return save();
        // Added but unverified: the resources are in place once the zone holds Microsoft's TXT value.
        const [expected, zone] = await Promise.all([
          getDomainVerificationTxt(azureAccount, dnsName, tenantId),
          findDnsZone(azureAccount, subscriptionId, dnsName, tenantId),
        ]);
        if (!cancelled && expected && zone?.txtValues.includes(expected)) save();
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "";
        // Expected before Domain.ReadWrite.All is granted; the access check asks for that consent.
        if (!isConsentError(msg)) setCheckStatusError(msg || "Failed to check domain status");
      })
      .finally(() => {
        if (!cancelled) setCheckingStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, [azureAccount, subscriptionId, corpName, dnsName, tenantId]);

  const provisioning = useMemo<ProvisionModule>(() => ({
    id: "create_domain",
    label: "DNS & custom domain",
    onTaskError: onForbidden(reportAccessFailure),
    onComplete: () => {
      const r: CreateDomainResult = { corpName, dnsName, subscriptionId };
      setResult(r);
      saveResult(r);
      setRunNonce((n) => n + 1);
    },
    tasks: domainPart({ azureAccount, subscriptionId, tenantId, location, corpName, dnsName, resourceGroupName, lawName }),
  }), [azureAccount, subscriptionId, corpName, dnsName, tenantId, location, resourceGroupName, lawName, reportAccessFailure]);

  const reset = useCallback(() => {
    setResult(null);
    saveResult(null);
  }, []);

  return {
    creationAccess,
    checkingStatus,
    checkStatusError,
    provisioning,
    resourceGroupName,
    runNonce,
    reset,
    done,
  };
}
