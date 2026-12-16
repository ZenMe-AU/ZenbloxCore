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
 * Hook context JSON type.
 * Represents the shape of data returned by getHookContextJson accessor.
 * Must be JSON-serializable (no functions, symbols, undefined, etc.).
 * Automatically redacted of sensitive fields by serializeContext.
 *
 * @see serializeContext - function that processes this type
 * @see GetHookContextJson - accessor that returns this type
 */
export type contextJson = JsonObject;

/**
 * Result of serializing context.
 * Either a successfully serialized object, or an error message.
 * Discriminated union allows type-safe narrowing in consumers.
 *
 * @example
 * ```ts
 * const result = serializeContext(contextJson);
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
 * Accessor that returns hook context.
 * Returns HookContextJson (must be JSON-serializable).
 * Will be passed through serializeContext for redaction.
 *
 * Card defines this to expose only the state relevant for debugging.
 *
 * @see contextJson - return type constraint
 * @see serializeContext - how the return value is processed
 */
export type GetHookContextJson = () => contextJson;

/**
 * Serializes context to JSON, automatically redacting sensitive fields.
 *
 * Redacts any field matching: token, secret, password, credential,
 * authorization, access pass value, temporary access pass.
 *
 * Type guarantees:
 * - Input: any object (readonly/deeply nested structures accepted)
 * - Output: SerializedContext (discriminated union for type safety)
 *
 * @param value - Object to serialize (hook context fields, appContext, baseCardContext, etc.)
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
export function serializeContext(value: object): SerializedContext {
  try {
    const json = JSON.stringify(value, (key, entry: unknown) => {
      if (/(?:token|secret|password|credential|authorization|access.?pass.?value|temporary.?access.?pass)/i.test(key)) {
        return "[REDACTED]";
      }
      return entry;
    });
    return { value: JSON.parse(json) as JsonObject };
  } catch {
    console.error("Context serialization failed.");
    return { error: "This context cannot be displayed." };
  }
}
