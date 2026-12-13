/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

export const AZURE_VARIABLE_KEYS = ["AZURE_CLIENT_ID", "AZURE_PLAN_CLIENT_ID", "AZURE_SUBSCRIPTION_ID", "AZURE_TENANT_ID"] as const;
// Tenant + subscription — saved by the Azure subscription card.
export const AZURE_TARGET_KEYS = ["AZURE_TENANT_ID", "AZURE_SUBSCRIPTION_ID", "VITE_AZURE_TENANT_ID"] as const;
// App-registration client ids — saved by the Azure app registration card.
export const AZURE_APP_KEYS = ["AZURE_CLIENT_ID", "AZURE_PLAN_CLIENT_ID"] as const;
// Relay connection details — saved by the Private Zeninstaller Backend Environment card.
export const DEPLOYMENT_TERMINAL_KEYS = [
  "WEBPUBSUB_ENDPOINT",
  "WEBPUBSUB_CLIENT_ID",
  "WEBPUBSUB_TENANT_ID",
  "VITE_API_URL",
  "VITE_APPINSIGHTS_CONNECTION_STRING",
  "API_STORAGE_ACCOUNT",
] as const;
// Private frontend — saved by the private frontend infra card.
export const PRIVATE_FRONTEND_KEYS = ["VITE_AZURE_CLIENT_ID", "SITE_STORAGE_ACCOUNT"] as const;
// Filled in by hand on the frontend card — the build bakes it in, so it cannot be derived.
export const FRONTEND_VARIABLE_KEYS = ["VITE_GITHUB_CLIENT_ID"] as const;
export const AWS_VARIABLE_KEYS = ["AWS_ROLE_ARN"] as const;
export const AWS_SSO_KEYS = ["AWS_ACCOUNT_ID"] as const;
export const CORP_NAME_KEYS = ["NAME"] as const;
export const TFSTATE_BACKEND_KEYS = ["TF_STATE_RESOURCE_GROUP", "TF_STATE_STORAGE_ACCOUNT", "TF_STATE_CONTAINER"] as const;
export const DNS_KEYS = ["DNS"] as const;
export const CORE_RESOURCE_GROUP_KEYS = ["CORE_RESOURCE_GROUP"] as const;
export const C01_KEYS = ["CONTACT_EMAILS"] as const;

export const AZURE_SECRET_KEYS = ["AZURE_CLIENT_SECRET"];
export const AWS_SECRET_KEYS = ["AWS_CLIENT_SECRET"];

const VARIABLE_DISPLAY_NAMES: Record<string, string> = {
  NAME: "COMPANY_SHORT_CODE",
  DNS: "DNS Domain",
  AZURE_LOCATION: "Location",
  VITE_GITHUB_CLIENT_ID: "OAuth App Client ID",
  VITE_AZURE_CLIENT_ID: "ZenInstaller Private App Client ID",
  SITE_STORAGE_ACCOUNT: "Site Storage Account",
  API_STORAGE_ACCOUNT: "Backend Storage Account",
  TF_STATE_RESOURCE_GROUP: "Terraform State Resource Group",
  TF_STATE_STORAGE_ACCOUNT: "Terraform State Storage Account",
  TF_STATE_CONTAINER: "Terraform State Container",
  CORE_RESOURCE_GROUP: "Core Resource Group",
  WEBPUBSUB_ENDPOINT: "Web PubSub Endpoint",
  WEBPUBSUB_CLIENT_ID: "Web PubSub Client ID",
  WEBPUBSUB_TENANT_ID: "Web PubSub Tenant ID",
  VITE_API_URL: "API URL",
  VITE_APPINSIGHTS_CONNECTION_STRING: "App Insights Connection String",
};

// Returns the UI label for a variable key, falling back to the key itself
export function getVariableDisplayName(key: string): string {
  return VARIABLE_DISPLAY_NAMES[key] ?? key;
}

// Format only: a check on save never looks the domain up. Whether it is delegated or verified is a deployment step.
export function isDomainName(value: string): boolean {
  return value.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value);
}
