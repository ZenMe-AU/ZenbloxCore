/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

export const entraOverviewUrl = "https://entra.microsoft.com/#view/Microsoft_AAD_IAM/TenantOverview.ReactView";
export const entraPimUrl = "https://portal.azure.com/#view/Microsoft_Azure_PIMCommon/ActivationMenuBlade/~/azureroles";
export const azurePimUrl = "https://portal.azure.com/#view/Microsoft_Azure_PIMCommon/ActivationMenuBlade/~/azurerbac";
export const azureAccessUrl = (scope: string, tenantId?: string) =>
  `https://portal.azure.com/#${tenantId ? `@${tenantId}/` : ""}resource${scope}/users`;
