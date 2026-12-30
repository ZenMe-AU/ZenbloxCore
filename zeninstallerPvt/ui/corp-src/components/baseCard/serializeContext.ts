/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

/**
 * Valid JSON value type (excluding undefined).
 * Ensures type safety when working with JSON-serializable data.
 */
export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

/**
 * JSON object type (not an array).
 * Used for context/state objects that should be JSON-serializable.
 */
export type JsonObject = { [key: string]: JsonValue };

/**
 * Result of serializing context.
 * Either a successfully serialized object, or an error message.
 * Discriminated union allows type-safe narrowing in consumers.
 *
 * @example
 * ```ts
 * const result = serializeContext({ currentPage: 1 });
 * if ("error" in result) {
 *   console.error(result.error);
 * } else {
 *   display(result.value);  // ← TypeScript knows this is JsonObject
 * }
 * ```
 */
export type SerializedContext =
  | { readonly value: JsonObject; readonly error?: never }
  | { readonly error: string; readonly value?: never };

/**
 * Serializes context to JSON.
 *
 * Type guarantees:
 * - Input: any object (readonly/deeply nested structures accepted)
 * - Output: SerializedContext (discriminated union for type safety)
 *
 * @param value - Object to serialize (hook context fields, appContext, baseCardContext, etc.)
 * @param omitPrivateReferences - Exclude separately displayed contexts and dispatch at the root.
 * @returns Either { value: JsonObject } or { error: string }
 *
 * @example
 * ```ts
 * const result = serializeContext({ identityKey: "...", currentPage: 1 });
 * if ("error" in result) {
 *   console.error(result.error);
 * } else {
 *   display(result.value);  // ← Type-safe: know it's JsonObject
 * }
 * ```
 */
export function serializeContext(value: object, omitPrivateReferences = false): SerializedContext {
  try {
    const context = omitPrivateReferences
      ? Object.fromEntries(
        Object.keys(value)
          .filter((key) => key !== "baseCardContext" && key !== "appContext" && key !== "dispatch")
          .map((key) => [key, Reflect.get(value, key)])
          .filter(([, entry]) => typeof entry !== "function"),
      )
      : value;
    const json = JSON.stringify(context);
    return { value: JSON.parse(json) as JsonObject };
  } catch {
    console.error("Context serialization failed.");
    return { error: "This context cannot be displayed." };
  }
}
