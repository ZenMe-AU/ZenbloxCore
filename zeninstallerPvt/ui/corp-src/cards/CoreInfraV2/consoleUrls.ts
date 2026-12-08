/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

/*
 * Deep links into the providers' own consoles, for each card's "view" action.
 * Azure resource links follow the documented portal form: #@{tenant}/resource{resourceId}/overview.
 */

const AZURE_PORTAL = "https://portal.azure.com";

// The @tenant segment is optional; without it the portal uses whichever tenant the session is on.
// blade picks the resource's sub-page, e.g. "containersList" for a storage account's containers.
export function getAzureResourceUrl(tenantId: string | undefined, resourceId: string, blade = "overview"): string {
  // resourceId already starts with "/", so the tenant segment carries the separator, not the literal.
  return `${AZURE_PORTAL}/#${tenantId ? `@${tenantId}/` : ""}resource${resourceId}/${blade}`;
}

// Blade form documented for app registrations; the section segment picks the sub-page.
export function getAppRegistrationUrl(appId: string): string {
  return `${AZURE_PORTAL}/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/${appId}`;
}

export const ENTRA_CUSTOM_DOMAINS_URL = `${AZURE_PORTAL}/#view/Microsoft_AAD_IAM/DomainsManagementMenuBlade/~/CustomDomainNames`;
