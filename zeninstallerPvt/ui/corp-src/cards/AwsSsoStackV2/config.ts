/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

export const AWS_SSO_STACK_V2_TITLE = "AWS Single Sign-on Stack" as const;
export const CREATE_STACK_URL = "https://console.aws.amazon.com/cloudformation/home#/stacks/create";
export const GITHUB_ROLE_NAME = "zeninstaller-github";
export const GITHUB_ROLE_OUTPUT = "GitHubRoleArn";

export const samlStackName = (tenantId: string) => `zeninstaller-entra-sso-${tenantId}`;
