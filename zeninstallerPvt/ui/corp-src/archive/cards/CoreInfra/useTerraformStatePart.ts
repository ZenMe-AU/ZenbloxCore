/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo, useState } from "react";
// Replaced by the card's coreInfraGrants check; kept commented out for now.
// import { resourceGroupExists, hasRbacRoleAtScope, resourceGroupScope } from "../../../api/azureArm";
// import { getExistingSP } from "../../../api/azureGraph";
import {
  getCoreResourceGroupName,
  getCoreLogAnalyticsName,
  TFSTATE_CONTAINER,
  getCoreStorageAccountName,
} from "../../../logic/naming";
import { createResultStorage } from "../../../logic/resultStorage";
import type { ProvisionModule } from "../../../logic/provisioning";
import { STORAGE_NAME, terraformStatePart, useResourceName, type ResourceName } from "./provisioningParts";
import type { ResettableHook, AzureSpTarget, CardHook } from "../../../types";

export type CoreInfraResult = {
  corpName: string;
  subscriptionId: string;
  storageAccountName: string;
  stateResourceGroup: string; // Where the account actually lives, which is not always this card's own group.
};

// Replaced by the card's coreInfraGrants check; kept commented out for now.
// export type CoreInfraRbacStatus = "unknown" | "rg-not-found" | "missing-role" | "ready";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UseTerraformStatePartParams extends AzureSpTarget {
  location: string; // The card's region, shared by every part.
  corpName: string;
  variableValues: Record<string, string>;
}

export interface UseTerraformStatePart extends Pick<CardHook, "done">, ResettableHook {
  provisioning: ProvisionModule; // This part's tasks, for a card that runs several parts as one graph.
  // infraRbacStatus: CoreInfraRbacStatus; // Replaced by the card's coreInfraGrants check.
  resultMatches: boolean;
  resourceGroupName: string;
  lawName: string;
  storage: ResourceName; // The Terraform state account.
  containerName: string;
  result: CoreInfraResult | null;
  runNonce: number;
}

const RESULT_KEY = "zeninstaller_infra_result";

const { save: saveResult, load: loadResult } = createResultStorage<CoreInfraResult>(RESULT_KEY);

export function useTerraformStatePart({
  azureAccount,
  subscriptionId,
  location,
  corpName,
  spClientId,
  tenantId,
  variableValues,
}: UseTerraformStatePartParams): UseTerraformStatePart {
  const [result, setResult] = useState<CoreInfraResult | null>(loadResult);
  // Replaced by the card's coreInfraGrants check; kept commented out for now.
  // const [infraRbacStatus, setInfraRbacStatus] = useState<CoreInfraRbacStatus>("unknown");
  // const [provisionedFor, setProvisionedFor] = useState<string | null>(null); // "corpName|subscriptionId"
  const [runNonce, setRunNonce] = useState(0);

  const resultMatches = !!result && result.corpName === corpName && result.subscriptionId === subscriptionId;
  // Replaced by the card's coreInfraGrants check; kept commented out for now.
  // // Checked live: the group or the SP's access may be gone since the last run, or the run happened on another device.
  // const infraTrusted = !!corpName && !!subscriptionId && provisionedFor === `${corpName}|${subscriptionId}`;
  // const done = (infraTrusted || infraRbacStatus === "ready") && !!variableValues.TF_STATE_STORAGE_ACCOUNT;
  // Whether GitHub Actions still holds its roles is the card's coreInfraGrants check.
  const done = !!variableValues.TF_STATE_STORAGE_ACCOUNT;

  const resourceGroupName = getCoreResourceGroupName(corpName);
  const lawName = getCoreLogAnalyticsName(corpName);
  const storage = useResourceName({ azureAccount, subscriptionId, tenantId, location }, STORAGE_NAME, variableValues.TF_STATE_STORAGE_ACCOUNT || getCoreStorageAccountName(corpName));
  const storageAccountName = storage.name;

  // Replaced by the card's coreInfraGrants check; kept commented out for now.
  // // Does the group exist, and does the SP hold Reader on it (directly or from the subscription)?
  // useEffect(() => {
  //   let cancelled = false;
  //   (async () => {
  //     if (!azureAccount || !subscriptionId || !spClientId || !resourceGroupName) {
  //       if (!cancelled) setInfraRbacStatus("unknown");
  //       return;
  //     }
  //     if (!cancelled) setInfraRbacStatus("unknown");
  //     try {
  //       const exists = await resourceGroupExists(azureAccount, subscriptionId, resourceGroupName, tenantId);
  //       if (cancelled) return;
  //       if (!exists) {
  //         setInfraRbacStatus("rg-not-found");
  //         return;
  //       }
  //       const sp = await getExistingSP(azureAccount, spClientId, tenantId);
  //       if (cancelled) return;
  //       if (!sp) {
  //         setInfraRbacStatus("missing-role");
  //         return;
  //       }
  //       const hasRole = await hasRbacRoleAtScope(azureAccount, resourceGroupScope(subscriptionId, resourceGroupName), sp.id, "Reader", tenantId);
  //       if (!cancelled) setInfraRbacStatus(hasRole ? "ready" : "missing-role");
  //     } catch {
  //       // Consent/token errors — leave unknown rather than flag broken.
  //       if (!cancelled) setInfraRbacStatus("unknown");
  //     }
  //   })();
  //   return () => {
  //     cancelled = true;
  //   };
  // }, [azureAccount, subscriptionId, spClientId, resourceGroupName, tenantId]);

  const provisioning = useMemo<ProvisionModule>(() => ({
    id: "core_infra",
    label: "Core infrastructure",
    onComplete: (output) => {
      const r: CoreInfraResult = { corpName, subscriptionId, storageAccountName, stateResourceGroup: output<{ group: string }>("storage").group };
      setResult(r);
      saveResult(r);
      // setProvisionedFor(`${corpName}|${subscriptionId}`);
      setRunNonce((n) => n + 1);
    },
    tasks: terraformStatePart({ azureAccount, subscriptionId, tenantId, location, corpName, spClientId, resourceGroupName, lawName, storageAccountName }),
  }), [azureAccount, subscriptionId, corpName, spClientId, location, tenantId, resourceGroupName, lawName, storageAccountName]);

  const reset = useCallback(() => {
    setResult(null);
    saveResult(null);
    // setProvisionedFor(null);
  }, []);

  return {
    provisioning,
    done,
    // infraRbacStatus,
    resultMatches,
    reset,
    resourceGroupName,
    lawName,
    storage,
    containerName: TFSTATE_CONTAINER,
    result,
    runNonce,
  };
}
