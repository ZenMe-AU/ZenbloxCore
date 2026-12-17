/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { CardResourceAccessRequest } from "../../appContext";

export const SIGNED_IN_USER_SCOPES = ["https://graph.microsoft.com/User.Read"];

export const ACCESS_PASS_SCOPES = [
  "https://graph.microsoft.com/User.ReadWrite.All",
  "https://graph.microsoft.com/User-PasswordProfile.ReadWrite.All",
  "https://graph.microsoft.com/UserAuthenticationMethod.ReadWrite.All",
  "https://graph.microsoft.com/Policy.ReadWrite.AuthenticationMethod",
  "https://graph.microsoft.com/GroupMember.Read.All",
];

// Enabling the TAP policy has no action.
export const cardAccess: CardResourceAccessRequest = {
  resourceProviders: [],
  appConsent: [...SIGNED_IN_USER_SCOPES, ...ACCESS_PASS_SCOPES],
  armRoles: [],
  entraRoles: [
    "microsoft.directory/users/authenticationMethods/create",
    "microsoft.directory/users/authenticationMethods/delete",
    "microsoft.directory/users/password/update",
  ],
};
