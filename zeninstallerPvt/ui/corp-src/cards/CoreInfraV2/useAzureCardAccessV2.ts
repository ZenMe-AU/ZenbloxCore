/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ensureEntraActions } from "../../api/azureGraph";
import { ensureScopeConsent, hasScopeConsent } from "../../auth/msal";
import { scopeResource } from "../../logic/consent";
import { MissingAccessError } from "../../logic/azureAccess";
import { ROLE_READ_SCOPES } from "./azureConfig";
import { ensureCardResourceAccess, useAccessElevation, type CardAccessGaps } from "./useAzureAccessCheck";
import { useProviderRegistration } from "./useProviderRegistration";
import { classifyAccessFailure, logAccessFailure, type AccessFailure } from "./accessErrors";
import type { AzureTarget, CardResourceAccessRequest } from "../../types";

export type EntraAccessGap = { role?: string; permissions: readonly string[] };
type Gaps = CardAccessGaps & { missingEntra: EntraAccessGap | null };
const hasGaps = (gaps: Gaps) => !!(gaps.missingRoles.length || gaps.missingEntra || gaps.unregisteredProviders.length || gaps.missingConsent.length);

export class AccessCheckError extends Error {
  constructor(readonly gaps: Gaps) {
    super("Core Infra access prerequisites are not satisfied");
    this.name = "AccessCheckError";
  }
}

class AccessCheckFailedError extends Error {
  constructor(readonly failure: AccessFailure) {
    super("Core Infra access check failed");
    this.name = "AccessCheckFailedError";
  }
}

export function useCardResourceAccessV2(target: AzureTarget, request: CardResourceAccessRequest) {
  const { azureAccount, subscriptionId, tenantId } = target;
  const requestKey = JSON.stringify(request);
  const findGaps = useCallback(async (): Promise<Gaps> => {
    if (!azureAccount || !subscriptionId) throw new Error("An Azure account and subscription are required for access checks");
    const currentRequest: CardResourceAccessRequest = JSON.parse(requestKey);
    const rolesReadable = !currentRequest.entraRoles.length || await hasScopeConsent(azureAccount, ROLE_READ_SCOPES, tenantId);
    const [found, missingEntra] = await Promise.all([
      ensureCardResourceAccess(azureAccount, subscriptionId, currentRequest, tenantId),
      currentRequest.entraRoles.length && rolesReadable
        ? ensureEntraActions(azureAccount, currentRequest.entraRoles, tenantId).then(() => null, (error: unknown): EntraAccessGap => {
          if (!(error instanceof MissingAccessError)) throw error;
          return { ...(error.role ? { role: error.role } : {}), permissions: error.permissions };
        })
        : null,
    ]);
    return {
      ...found,
      missingEntra,
      missingConsent: [...found.missingConsent, ...(rolesReadable ? [] : ROLE_READ_SCOPES)],
    };
  }, [azureAccount, subscriptionId, tenantId, requestKey]);

  const enabled = !!azureAccount && !!subscriptionId;
  const client = useQueryClient();
  const queryKey = ["core_infra_v2", "access", azureAccount?.homeAccountId, azureAccount?.tenantId, tenantId, subscriptionId, requestKey] as const;
  const retryCorrelation = useRef<string | undefined>(undefined);
  const query = useQuery({
    queryKey,
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const correlationId = retryCorrelation.current ?? crypto.randomUUID().replaceAll("-", "");
      retryCorrelation.current = undefined;
      try {
        return await findGaps();
      } catch (error) {
        const failure = logAccessFailure(error, "check", correlationId);
        // Reject with safe structured data; raw exceptions must not enter card diagnostics.
        throw new AccessCheckFailedError(failure);
      }
    },
  });

  const [reported, setReported] = useState<{ findGaps: typeof findGaps; failure: AccessFailure } | null>(null);
  const reportFailure = useCallback((error: unknown, correlationId = crypto.randomUUID().replaceAll("-", ""), operation: AccessFailure["operation"] = "update") => {
    setReported({ findGaps, failure: logAccessFailure(error, operation, correlationId) });
  }, [findGaps]);
  const currentFailure = reported?.findGaps === findGaps ? reported.failure : null;
  const queryFailure = query.error ? query.error instanceof AccessCheckFailedError
    ? query.error.failure : classifyAccessFailure(query.error, "check") : null;
  const failure = currentFailure ?? queryFailure;
  const checking = enabled && (query.isFetching || query.isPending);
  const current = enabled && !checking && !failure ? query.data : undefined;

  const retry = (correlationId = crypto.randomUUID().replaceAll("-", "")) => {
    setReported(null);
    if (!enabled) return;
    retryCorrelation.current = correlationId;
    void query.refetch();
  };
  const check = async (correlationId = crypto.randomUUID().replaceAll("-", "")) => {
    let gaps: Gaps;
    try {
      gaps = await findGaps();
    } catch (error) {
      reportFailure(error, correlationId, "check");
      throw new Error("Core Infra access check failed");
    }
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData(queryKey, gaps);
    setReported(null);
    if (hasGaps(gaps)) throw new AccessCheckError(gaps);
  };

  const { elevated, elevating, elevateAccess } = useAccessElevation(target, retry, (error, correlationId) => reportFailure(error, correlationId, "elevate"));
  const { ensureRegistered } = useProviderRegistration(target);
  const [registeringProviders, setRegisteringProviders] = useState(false);
  const unregisteredProviders = current?.unregisteredProviders ?? [];
  const registerProviders = async () => {
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    setRegisteringProviders(true);
    try {
      await ensureRegistered(unregisteredProviders);
      retry(correlationId);
    } catch (error) {
      reportFailure(error, correlationId, "register");
    } finally {
      setRegisteringProviders(false);
    }
  };
  const missingConsent = current?.missingConsent ?? [];
  const grantConsent = () => {
    if (!azureAccount || !missingConsent.length) return;
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    const scopes = missingConsent.filter((scope) => scopeResource(scope) === scopeResource(missingConsent[0]));
    void ensureScopeConsent(azureAccount, scopes, tenantId)
      .then((redirecting) => { if (!redirecting) retry(correlationId); }, (error: unknown) => reportFailure(error, correlationId, "consent"));
  };

  const status: "idle" | "checking" | "ready" | "warning" | "error" =
    !enabled ? "idle" : checking ? "checking" : failure ? "error" : current && hasGaps(current) ? "warning" : "ready";
  return {
    status,
    failure,
    retry,
    check,
    reportFailure,
    missingRoles: current?.missingRoles ?? [],
    missingEntra: current?.missingEntra ?? null,
    unregisteredProviders,
    registeringProviders,
    registerProviders,
    missingConsent,
    grantConsent,
    needsElevation: current?.needsElevation ?? false,
    elevated,
    elevating,
    elevateAccess,
  };
}

export type CardResourceAccessV2 = ReturnType<typeof useCardResourceAccessV2>;
