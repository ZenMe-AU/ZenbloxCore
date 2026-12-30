# Data Classification Annotations

## Decision

Identify sensitive data using classification annotations so developers and AI agents can recognise it, trace its use and apply the relevant handling rules. Classifications can overlap:

- `@sensitive`: data requiring controlled handling.
- `@pii`: personally identifiable information.
- `@secret`: credentials or other secret values.

Use `@sensitive` together with `@pii`, `@secret`, or both when those classifications apply. Copies and derived values retain applicable classifications; trace them through transformations, storage and system boundaries. Do not assume a transformation removes sensitivity without assessing the resulting data.

## JSDoc

For JavaScript and TypeScript, place JSDoc tags on declarations or fields holding classified data:

```ts
/**
 * @sensitive
 * @secret
 */
const token = obtainToken();

/**
 * @sensitive
 * @pii
 */
const username = account.username;
```

These are custom tags: they document classification but do not by themselves enforce handling, provide runtime protection or guarantee complete tracking. Apply the handling rules for the owning domain as well.

## Other formats

Other annotation schemes may be defined for formats where JSDoc cannot be used, such as Markdown, JSON and database schemas. Such schemes must preserve the classification meanings above and be appropriate to the format; no scheme is prescribed for them yet.

## Implementation status

Annotation coverage in existing code is unverified.
