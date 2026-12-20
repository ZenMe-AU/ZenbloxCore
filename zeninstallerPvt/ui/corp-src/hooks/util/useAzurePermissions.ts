/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { getExistingSP, grantAdminConsent, listAppRoleAssignments } from "../../api/azureGraph";
import type { AzureAccount } from "../../types";

export type UseAzurePermissionsParams = {
  azureAccount: AzureAccount | null;
  spClientId: string; // The app registration's client id — its service principal is what the pipeline runs as.
  tenantId?: string;
  permissions?: readonly string[]; // Microsoft Graph application permission ids this caller needs.
};

export type UseAzurePermissions = {
  ready: boolean; // Nothing left to grant: none needed, or the last check found every one assigned.
  missing: readonly string[] | null; // What the last check found missing; null until one has finished.
  error: string | null; // Why the permissions can't be confirmed — not signed in, or a failed check or grant.
  grant: () => Promise<void>;
  granting: boolean;
};

// A stable default, so a caller that needs nothing does not hand `grant` a fresh array each render.
const NONE: readonly string[] = [];

async function findMissing(azureAccount: AzureAccount, spClientId: string, tenantId: string | undefined, permissions: readonly string[]) {
  const sp = await getExistingSP(azureAccount, spClientId, tenantId);
  if (!sp) throw new Error(`Service principal for app ${spClientId} not found — run the Azure card first`);
  const assigned = new Set(await listAppRoleAssignments(azureAccount, sp.id, tenantId));
  return { spId: sp.id, missing: permissions.filter((id) => !assigned.has(id)) };
}

// The service principal object id behind an app registration's client id, e.g. to check that app's Azure role assignments.
export function useServicePrincipalId(azureAccount: AzureAccount | null, clientId: string, tenantId?: string): { id?: string; error?: string } {
  const key = `${azureAccount?.homeAccountId}|${clientId}|${tenantId}`;
  const [result, setResult] = useState<{ key: string; id?: string; error?: string }>();
  useEffect(() => {
    if (!azureAccount || !clientId) return;
    let cancelled = false;
    getExistingSP(azureAccount, clientId, tenantId).then(
      (sp) => !cancelled && setResult(sp ? { key, id: sp.id } : { key, error: `App ${clientId} has no service principal in this tenant. Run the Azure app registration card first.` }),
      (e) => !cancelled && setResult({ key, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      cancelled = true;
    };
  }, [azureAccount, clientId, tenantId, key]);
  return result?.key === key ? result : {};
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Failed to check the pipeline's Graph permissions");

export function useAzurePermissions({ azureAccount, spClientId, tenantId, permissions = NONE }: UseAzurePermissionsParams): UseAzurePermissions {
  const [result, setResult] = useState<{ key: string; missing: readonly string[] | null; error: string | null } | null>(null);
  const [grantingKey, setGrantingKey] = useState<string | null>(null);
  const needed = permissions.length > 0;
  const key = JSON.stringify([azureAccount?.homeAccountId, azureAccount?.localAccountId, azureAccount?.tenantId, azureAccount?.environment, spClientId, tenantId, permissions]);
  const currentKey = useRef(key);
  currentKey.current = key;
  const current = result?.key === key ? result : null;

  useEffect(() => {
    if (!needed || !azureAccount || !spClientId) return;
    let cancelled = false;
    findMissing(azureAccount, spClientId, tenantId, permissions).then(
      (r) => {
        if (cancelled) return;
        setResult({ key, missing: r.missing, error: null });
      },
      (e) => {
        if (cancelled) return;
        setResult({ key, missing: null, error: messageOf(e) });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [needed, azureAccount, spClientId, tenantId, permissions, key]);

  const grant = useCallback(async () => {
    if (!needed || !azureAccount || !spClientId) return;
    setGrantingKey(key);
    setResult((previous) => previous?.key === key ? { ...previous, error: null } : null);
    try {
      const r = await findMissing(azureAccount, spClientId, tenantId, permissions);
      if (r.missing.length > 0) await grantAdminConsent(azureAccount, r.spId, r.missing, tenantId);
      if (currentKey.current === key) setResult({ key, missing: [], error: null });
    } catch (e) {
      if (currentKey.current === key) {
        setResult((previous) => ({ key, missing: previous?.key === key ? previous.missing : null, error: messageOf(e) }));
      }
    } finally {
      setGrantingKey((previous) => previous === key ? null : previous);
    }
  }, [needed, azureAccount, spClientId, tenantId, permissions, key]);

  // Derived rather than stored, so signing out takes effect at once instead of leaving the last result standing.
  const blocker = !azureAccount
    ? "Sign in to Azure so the pipeline's permissions can be checked."
    : !spClientId
      ? "Save AZURE_CLIENT_ID first, so the pipeline's permissions can be checked."
      : null;

  return {
    ready: !needed || (!blocker && !current?.error && current?.missing?.length === 0),
    missing: needed && !blocker ? current?.missing ?? null : null,
    error: needed ? (blocker ?? current?.error ?? null) : null,
    grant,
    granting: grantingKey === key,
  };
}
