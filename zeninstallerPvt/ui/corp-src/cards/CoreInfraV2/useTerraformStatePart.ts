/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo, useState } from "react";
import {
  getCoreResourceGroupName,
  getCoreLogAnalyticsName,
  TFSTATE_CONTAINER,
  getCoreStorageAccountName,
} from "../../logic/naming";
import { createResultStorage } from "../../logic/resultStorage";
import type { ProvisionModule } from "../../logic/provisioning";
import { STORAGE_NAME, terraformStatePart, useResourceName, type ResourceName } from "./provisioningParts";
import type { ResettableHook, AzureSpTarget, CardHook } from "../../types";

export type CoreInfraResult = {
  corpName: string;
  subscriptionId: string;
  storageAccountName: string;
  stateResourceGroup: string; // Where the account actually lives, which is not always this card's own group.
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UseTerraformStatePartParams extends AzureSpTarget {
  location: string; // The card's region, shared by every part.
  corpName: string;
  variableValues: Record<string, string>;
}

export interface UseTerraformStatePart extends Pick<CardHook, "done">, ResettableHook {
  provisioning: ProvisionModule; // This part's tasks, for a card that runs several parts as one graph.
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
  const [runNonce, setRunNonce] = useState(0);

  const resultMatches = !!result && result.corpName === corpName && result.subscriptionId === subscriptionId;
  // Whether GitHub Actions still holds its roles is the card's coreInfraGrants check.
  const done = !!variableValues.TF_STATE_STORAGE_ACCOUNT;

  const resourceGroupName = getCoreResourceGroupName(corpName);
  const lawName = getCoreLogAnalyticsName(corpName);
  const storage = useResourceName({ azureAccount, subscriptionId, tenantId, location }, STORAGE_NAME, variableValues.TF_STATE_STORAGE_ACCOUNT || getCoreStorageAccountName(corpName));
  const storageAccountName = storage.name;

  const provisioning = useMemo<ProvisionModule>(() => ({
    id: "core_infra",
    label: "Core infrastructure",
    onComplete: (output) => {
      const r: CoreInfraResult = { corpName, subscriptionId, storageAccountName, stateResourceGroup: output<{ group: string }>("storage").group };
      setResult(r);
      saveResult(r);
      setRunNonce((n) => n + 1);
    },
    tasks: terraformStatePart({ azureAccount, subscriptionId, tenantId, location, corpName, spClientId, resourceGroupName, lawName, storageAccountName }),
  }), [azureAccount, subscriptionId, corpName, spClientId, location, tenantId, resourceGroupName, lawName, storageAccountName]);

  const reset = useCallback(() => {
    setResult(null);
    saveResult(null);
  }, []);

  return {
    provisioning,
    done,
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
