/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ActionType, CardResourceAccessRequest } from "./types";

export const AZURE_VARIABLE_KEYS = ["AZURE_CLIENT_ID", "AZURE_PLAN_CLIENT_ID", "AZURE_SUBSCRIPTION_ID", "AZURE_TENANT_ID"] as const;
export const readWrite = (...resources: string[]) => resources.flatMap((resource) => [`${resource}/read`, `${resource}/write`]);
// import { PRIVATE_RESOURCE_GROUP } from "../../logic/naming"; // Deprecated: the terminal backend now only needs a sign-in to its tenant; kept for reference.

// // The remote terminal's storage account (session table) and Web PubSub, from the Remote terminal card.
// export type TerminalNames = { storageAccount: string; webPubSub: string }; // Deprecated: the terminal backend now only needs a sign-in to its tenant; kept for reference.

// // Every deploy runs in the remote terminal, whose backend requires these of the caller.
// const terminalArmRoles = (n: TerminalNames): readonly ArmRole[] => [ // Deprecated: the terminal backend now only needs a sign-in to its tenant; kept for reference.
//   {
//     scope: { resourceGroup: PRIVATE_RESOURCE_GROUP, resource: `Microsoft.Storage/storageAccounts/${n.storageAccount}`, locate: true, mustExist: true },
//     actions: [],
//     dataActions: [
//       ...readWrite("Microsoft.Storage/storageAccounts/tableServices/tables/entities"),
//       "Microsoft.Storage/storageAccounts/tableServices/tables/entities/delete",
//       "Microsoft.Storage/storageAccounts/tableServices/tables/entities/add/action",
//       "Microsoft.Storage/storageAccounts/tableServices/tables/entities/update/action",
//     ],
//   },
//   {
//     scope: { resourceGroup: PRIVATE_RESOURCE_GROUP, resource: `Microsoft.SignalRService/webPubSub/${n.webPubSub}`, locate: true, mustExist: true },
//     actions: [],
//     dataActions: ["Microsoft.SignalRService/WebPubSub/*"],
//   },
// ];

// Terraform state, from the Core infra card.
export type TfStateNames = { resourceGroup: string; storageAccount: string };

// What the plan app (AZURE_PLAN_CLIENT_ID) needs for a plan: read everything and read the Terraform state blobs.
export const planAppAccess = (objectId: string, tfState: TfStateNames): CardResourceAccessRequest => ({
  resourceProviders: [],
  appConsent: [],
  armRoles: [
    { scope: "subscription", objectId, actions: ["*/read"] },
    {
      scope: { resourceGroup: tfState.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${tfState.storageAccount}`, mustExist: true },
      objectId,
      actions: [],
      dataActions: ["Microsoft.Storage/storageAccounts/blobServices/containers/blobs/read"],
    },
  ],
  entraRoles: [],
});

export const ACTION_CONFIG: Record<ActionType, { symbol: string; color: string }> = {
  create: { symbol: "+", color: "success.main" },
  delete: { symbol: "-", color: "error.main" },
  update: { symbol: "~", color: "warning.main" },
  replace: { symbol: "+/-", color: "info.main" },
  noOp: { symbol: "=", color: "text.muted" },
  unknown: { symbol: "?", color: "text.muted" },
};
