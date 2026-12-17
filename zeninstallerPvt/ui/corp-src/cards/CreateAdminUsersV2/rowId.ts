/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { createRandomUuid } from "../../logic/randomUuid";

/**
 * Branded type for row identifiers in CreateAdminUsersV2.
 * Prevents accidental use of arbitrary strings as row keys.
 * Row IDs are universally unique within a session.
 */
export type RowId = string & { readonly __brand: "RowId" };

/**
 * Create a new, unique row ID.
 */
export function createRowId(): RowId {
  return createRandomUuid() as RowId;
}

/**
 * Type guard to narrow a string to RowId (use sparingly; prefer creating IDs with createRowId).
 */
export function isRowId(value: string): value is RowId {
  return value.length > 0; // Any non-empty string is accepted (the type system enforces the brand)
}
