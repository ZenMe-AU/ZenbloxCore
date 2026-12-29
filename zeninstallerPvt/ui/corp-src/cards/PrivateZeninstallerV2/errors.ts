/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { AzureHttpError } from "../../api/azureFetch";
import { getAzureAccessFailureKind } from "../../logic/azureAccessFailure";
import { cardId } from "./stateMachine";

export class DeploymentError extends Error {}

export function reportError(operation: string, error: unknown, correlationId: string, systemInitiated = false): void {
  console.error(`[${cardId}] Operation failed`, {
    operation, correlationId, systemInitiated, failureKind: getAzureAccessFailureKind(error),
    ...(error instanceof AzureHttpError ? { status: error.status } : {}),
  });
}

export function accessErrorMessage(error: unknown): string {
  const kind = getAzureAccessFailureKind(error);
  return kind === "authentication" ? "Sign in again and recheck Azure resource access."
    : kind === "permission" ? "The Azure access check was denied. Check your resource permissions or activate access in PIM, then recheck."
    : "The Azure access check could not run. Recheck resource access or sign in again.";
}
