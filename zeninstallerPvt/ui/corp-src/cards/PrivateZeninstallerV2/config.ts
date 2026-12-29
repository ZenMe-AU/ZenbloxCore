/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ArmRole, CardResourceAccessRequest } from "../../types";
import { STORAGE_SCOPES } from "../../config/azureConfig";

const DOCS_BASE = import.meta.env.VITE_DOCS_URL ?? "";

export const GITHUB_OAUTH_DOC = `${DOCS_BASE}/Allow_access_to_GitHub`;
export const GITHUB_OAUTH_NEW_APP = "https://github.com/settings/applications/new";
export const FRONTEND_VARIABLE_KEYS = ["VITE_GITHUB_CLIENT_ID"] as const; // Also used by .github/workflows/buildFrontend.yml and corp-src/config/githubConfig.ts.

const RESOURCE_PROVIDERS = [] as const;
const ENTRA_ROLES = [] as const;

const backendArmRoles = (functionApp: string, resourceGroup: string): readonly ArmRole[] => [
  {
    scope: { resourceGroup, resource: `Microsoft.Web/sites/${functionApp}`, locate: true, mustExist: true },
    actions: ["Microsoft.Web/sites/read", "Microsoft.Web/sites/publish/action", "Microsoft.Web/sites/deployments/read"] as const,
    children: [
      {
        path: "config/appsettings" as const,
        actions: ["Microsoft.Web/sites/config/list/action", "Microsoft.Web/sites/config/write"] as const,
      },
    ],
  },
];

const webArmRoles = (storageAccount: string, resourceGroup: string): readonly ArmRole[] => [
  {
    scope: { resourceGroup, resource: `Microsoft.Storage/storageAccounts/${storageAccount}`, locate: true, mustExist: true },
    // Reading what is live and recording the new version use the $web container's metadata; uploading writes blobs.
    actions: [
      "Microsoft.Storage/storageAccounts/read",
      "Microsoft.Storage/storageAccounts/blobServices/containers/read",
      "Microsoft.Storage/storageAccounts/blobServices/containers/write",
    ] as const,
    dataActions: ["Microsoft.Storage/storageAccounts/blobServices/containers/blobs/write"] as const,
  },
];

// Azure permissions to deploy the site into its storage and the backend to its Function App, both created by the Private hosting environment card.
export const zeninstallerPvtAccess = (storageAccount: string, functionApp: string, resourceGroup: string): CardResourceAccessRequest => ({
  resourceProviders: RESOURCE_PROVIDERS,
  appConsent: STORAGE_SCOPES,
  armRoles: resourceGroup ? [...webArmRoles(storageAccount, resourceGroup), ...backendArmRoles(functionApp, resourceGroup)] : [],
  entraRoles: ENTRA_ROLES,
});

export const backendDeployAccess = (functionApp: string, resourceGroup: string): CardResourceAccessRequest => ({
  resourceProviders: RESOURCE_PROVIDERS,
  appConsent: [],
  armRoles: resourceGroup ? backendArmRoles(functionApp, resourceGroup) : [],
  entraRoles: ENTRA_ROLES,
});

export const webDeployAccess = (storageAccount: string, resourceGroup: string): CardResourceAccessRequest => ({
  resourceProviders: RESOURCE_PROVIDERS,
  appConsent: STORAGE_SCOPES,
  armRoles: resourceGroup ? webArmRoles(storageAccount, resourceGroup) : [],
  entraRoles: ENTRA_ROLES,
});

export const BACKEND_BUILD_WORKFLOW = "buildBackend.yml" as const;
export const WEB_BUILD_WORKFLOW = "buildFrontend.yml" as const;

// The build takes a couple of minutes; these are the gaps between checks for its report.
export const POLL_DELAYS_MS = [30_000, 30_000, 45_000, 60_000, 60_000, 90_000] as const;
