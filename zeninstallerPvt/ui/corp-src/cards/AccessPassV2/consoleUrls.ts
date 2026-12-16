/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

const ENTRA = "https://entra.microsoft.com";

export function getEntraGroupIdUrl(groupId: string): string {
  return `${ENTRA}/#view/Microsoft_AAD_IAM/GroupDetailsMenuBlade/~/Overview/groupId/${groupId}/menuId/`;
}
