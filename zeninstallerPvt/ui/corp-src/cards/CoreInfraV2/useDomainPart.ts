/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { findDnsZone } from "./azureArm";
import { getEntraDomain, getDomainVerificationTxt } from "../../api/azureGraph";
import { isConsentError } from "../../logic/consent";
import { getCoreResourceGroupName, getCoreLogAnalyticsName } from "../../logic/naming";
import { createResultStorage } from "../../logic/resultStorage";
import { isDomainName } from "../../logic/variables";
import type { ProvisionModule } from "./provisioning";
import { domainPart } from "./provisioningParts";
import type { ResettableHook, AzureTarget, CardHook } from "../../types";
import { logAccessFailure } from "./accessErrors";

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
  checkStatusError: { kind: "domain_check_failed" } | null;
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
  const statusQuery = useQuery({
    queryKey: ["core_infra_v2", "domain-status", azureAccount?.homeAccountId, subscriptionId, tenantId, dnsName],
    // A value that can't be a domain is a typo to fix, not a domain to look up in Graph and DNS.
    enabled: !!azureAccount && !!subscriptionId && !!corpName && isDomainName(dnsName),
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const domain = await getEntraDomain(azureAccount!, dnsName, tenantId);
      if (!domain) return false;
      if (domain.isVerified) return true;
      // Added but unverified: the resources are in place once the zone holds Microsoft's TXT value.
      const [expected, zone] = await Promise.all([
        getDomainVerificationTxt(azureAccount!, dnsName, tenantId),
        findDnsZone(azureAccount!, subscriptionId, dnsName, tenantId),
      ]);
      return !!expected && !!zone?.txtValues.includes(expected);
    },
  });
  const checkingStatus = statusQuery.isFetching;
  const statusError = statusQuery.error?.message ?? null;
  // Expected before Domain.ReadWrite.All is granted; the access check asks for that consent.
  const checkStatusError: UseDomainPart["checkStatusError"] =
    statusQuery.isError && !isConsentError(statusError ?? "") ? { kind: "domain_check_failed" } : null;
  useEffect(() => {
    if (statusQuery.error) logAccessFailure(statusQuery.error, "check", crypto.randomUUID().replaceAll("-", ""));
  }, [statusQuery.error]);
  // A result from this browser counts only for the current NAME/DNS/subscription; Graph's answer counts either way.
  const hasLocalResult = !!result && result.corpName === corpName && result.dnsName === dnsName && result.subscriptionId === subscriptionId;
  const done = !statusQuery.isError && (hasLocalResult || statusQuery.data === true);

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
