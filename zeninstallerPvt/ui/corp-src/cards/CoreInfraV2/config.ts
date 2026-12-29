/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { CardResourceAccessRequest } from "../../types";
import { APP_SCOPES, DOMAIN_SCOPES, readWrite } from "./azureConfig";
import { TERMINAL_DEPLOY_CONTAINER, TERMINAL_HUB, TERMINAL_SESSION_TABLE, TFSTATE_CONTAINER } from "../../logic/naming";

const GROUP_READ = "Microsoft.Resources/subscriptions/resourceGroups/read" as const;
const ROLE_ASSIGNMENTS = [...readWrite("Microsoft.Authorization/roleAssignments"), "Microsoft.Authorization/roleDefinitions/read"] as const;
const DIAGNOSTICS = readWrite("Microsoft.Insights/diagnosticSettings");
const STORAGE = [...readWrite("Microsoft.Storage/storageAccounts"), ...ROLE_ASSIGNMENTS];
const STORAGE_NAME_CHECK = ["Microsoft.Storage/checkNameAvailability/read"] as const;
const BLOB_SERVICE = [...readWrite("Microsoft.Storage/storageAccounts/blobServices"), ...DIAGNOSTICS];
const CONTAINERS = readWrite("Microsoft.Storage/storageAccounts/blobServices/containers");
const WORKSPACES = readWrite("Microsoft.OperationalInsights/workspaces");

// The core group holds the Terraform state and the DNS zone.
type CoreNames = { resourceGroup: string; workspace: string; storageAccount: string; dnsZone: string };

// The private group holds the site storage and the backend.
type PrivateNames = { resourceGroup: string; workspace: string; siteStorage: string; apiStorage: string; appInsights: string; webPubSub: string; functionApp: string; servicePlan: string };

export const AUDIT_LOGS_SETTING = "zeninstaller-audit-logs";
export const USER_READ_SCOPES = ["https://graph.microsoft.com/User.Read"]; // Reading the signed-in user's own profile.
export const LOCATION_KEY = "AZURE_LOCATION";
// Flex Consumption regions are listed by SKU.
export type LocationService = { resourceType: `${string}/${string}` } | { appServiceSku: string };
// Listed regions must offer all of these.
export const LOCATION_SERVICES: readonly LocationService[] = [{ resourceType: "Microsoft.SignalRService/webPubSub" }, { appServiceSku: "FlexConsumption" }];

// ─── To run the card ─────────────────────────────────────────────────────────

const RESOURCE_PROVIDERS = ["Microsoft.OperationalInsights", "Microsoft.Insights", "Microsoft.Storage", "Microsoft.Network", "Microsoft.SignalRService", "Microsoft.Web"] as const;
const APP_CONSENT = [...APP_SCOPES, ...DOMAIN_SCOPES];
// The installer and pipeline apps: create them and their service principals, add a redirect uri and the GitHub OIDC credential.
const ENTRA_ROLES = [
  "microsoft.directory/applications/create",
  "microsoft.directory/servicePrincipals/create",
  "microsoft.directory/applications/authentication/update",
  "microsoft.directory/applications/credentials/update",
] as const;
// Adding the custom domain and reading its verification record.
const DOMAIN_ENTRA_ROLES = ["microsoft.directory/domains/allProperties/allTasks"] as const;

// What the signed-in user needs to create everything; the core roles wait for the company code and domain their names come from.
// A storage account, Web PubSub or Function App name is global to Azure, so locate finds the group it may already sit in.
export const coreInfraAccess = (core: CoreNames | null, names: PrivateNames | null): CardResourceAccessRequest => ({
  resourceProviders: RESOURCE_PROVIDERS,
  appConsent: APP_CONSENT,
  armRoles: [
    { scope: "subscription", actions: DIAGNOSTICS },
    ...(core
      ? [
          { scope: { resourceGroup: core.resourceGroup }, actions: [GROUP_READ, ...ROLE_ASSIGNMENTS] },
          { scope: { resourceGroup: core.resourceGroup, resource: `Microsoft.OperationalInsights/workspaces/${core.workspace}` }, actions: WORKSPACES },
          {
            scope: { resourceGroup: core.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${core.storageAccount}`, locate: true },
            createActions: STORAGE_NAME_CHECK,
            actions: [...STORAGE, ...readWrite("Microsoft.Authorization/locks")],
            children: [{ path: "blobServices/default", actions: BLOB_SERVICE, children: [{ path: `containers/${TFSTATE_CONTAINER}`, actions: CONTAINERS }] }],
          },
          {
            scope: { resourceGroup: core.resourceGroup, resource: `Microsoft.Network/dnsZones/${core.dnsZone}` },
            actions: readWrite("Microsoft.Network/dnsZones"),
            children: [{ path: "TXT/@", actions: readWrite("Microsoft.Network/dnsZones/TXT") }],
          },
        ]
      : []),
    ...(names
      ? [
          { scope: { resourceGroup: names.resourceGroup }, actions: [GROUP_READ] },
          { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.OperationalInsights/workspaces/${names.workspace}` }, actions: WORKSPACES },
          {
            scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${names.siteStorage}`, locate: true },
            createActions: STORAGE_NAME_CHECK,
            actions: STORAGE,
            children: [{ path: "blobServices/default", actions: BLOB_SERVICE }],
          },
          {
            scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${names.apiStorage}`, locate: true },
            createActions: STORAGE_NAME_CHECK,
            actions: STORAGE,
            children: [
              { path: `blobServices/default/containers/${TERMINAL_DEPLOY_CONTAINER}`, actions: CONTAINERS },
              { path: `tableServices/default/tables/${TERMINAL_SESSION_TABLE}`, actions: readWrite("Microsoft.Storage/storageAccounts/tableServices/tables") },
            ],
          },
          { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Insights/components/${names.appInsights}` }, actions: [...readWrite("Microsoft.Insights/components"), ...ROLE_ASSIGNMENTS] },
          {
            scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.SignalRService/webPubSub/${names.webPubSub}`, locate: true },
            createActions: ["Microsoft.SignalRService/locations/checkNameAvailability/action"],
            actions: [...readWrite("Microsoft.SignalRService/webPubSub"), ...ROLE_ASSIGNMENTS],
            children: [{ path: `hubs/${TERMINAL_HUB}`, actions: readWrite("Microsoft.SignalRService/webPubSub/hubs") }],
          },
          {
            scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Web/sites/${names.functionApp}`, locate: true },
            createActions: ["Microsoft.Web/checkNameAvailability/read"],
            actions: readWrite("Microsoft.Web/sites"),
          },
          // The card puts the plan in the Function App's group.
          { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Web/serverfarms/${names.servicePlan}`, locate: `Microsoft.Web/sites/${names.functionApp}` }, actions: readWrite("Microsoft.Web/serverfarms") },
        ]
      : []),
  ],
  entraRoles: [...ENTRA_ROLES, ...(core ? DOMAIN_ENTRA_ROLES : [])],
});

// ─── What the run grants ─────────────────────────────────────────────────────

const BLOB_DATA = ["Microsoft.Storage/storageAccounts/blobServices/containers/blobs/read", "Microsoft.Storage/storageAccounts/blobServices/containers/blobs/write", "Microsoft.Storage/storageAccounts/blobServices/containers/blobs/delete"] as const;
const QUEUE_DATA = ["Microsoft.Storage/storageAccounts/queueServices/queues/messages/read", "Microsoft.Storage/storageAccounts/queueServices/queues/messages/write", "Microsoft.Storage/storageAccounts/queueServices/queues/messages/delete"] as const;
const TABLE_DATA = ["Microsoft.Storage/storageAccounts/tableServices/tables/entities/read", "Microsoft.Storage/storageAccounts/tableServices/tables/entities/write", "Microsoft.Storage/storageAccounts/tableServices/tables/entities/delete"] as const;
const WEB_PUBSUB_DATA = ["Microsoft.SignalRService/WebPubSub/*"] as const;

// Who the run grants roles to: the GitHub Actions app, the terminal pipeline app and the Function App's identity.
type Principals = { githubActions: string; pipeline: string; functionApp: string };

// The roles the run grants, checked afterwards to tell whether the setup is complete; a role without objectId is the signed-in user's.
export const coreInfraGrants = (core: Pick<CoreNames, "resourceGroup" | "storageAccount">, names: Pick<PrivateNames, "resourceGroup" | "siteStorage" | "apiStorage" | "appInsights" | "webPubSub">, principals: Principals): CardResourceAccessRequest => ({
  resourceProviders: [],
  appConsent: [],
  armRoles: [
    { scope: { resourceGroup: core.resourceGroup, mustExist: true }, objectId: principals.githubActions, actions: ["*/read"] },
    { scope: { resourceGroup: core.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${core.storageAccount}`, locate: true, mustExist: true }, objectId: principals.githubActions, actions: [], dataActions: BLOB_DATA },
    { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${names.siteStorage}`, locate: true, mustExist: true }, actions: [], dataActions: BLOB_DATA },
    {
      scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Storage/storageAccounts/${names.apiStorage}`, locate: true, mustExist: true },
      objectId: principals.functionApp,
      actions: [],
      dataActions: [...BLOB_DATA, ...QUEUE_DATA, ...TABLE_DATA],
    },
    { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.SignalRService/webPubSub/${names.webPubSub}`, locate: true, mustExist: true }, objectId: principals.functionApp, actions: [], dataActions: WEB_PUBSUB_DATA },
    { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.Insights/components/${names.appInsights}`, mustExist: true }, objectId: principals.functionApp, actions: [], dataActions: ["Microsoft.Insights/Metrics/Write"] },
    { scope: { resourceGroup: names.resourceGroup, resource: `Microsoft.SignalRService/webPubSub/${names.webPubSub}`, locate: true, mustExist: true }, objectId: principals.pipeline, actions: [], dataActions: WEB_PUBSUB_DATA },
  ],
  entraRoles: [],
});
