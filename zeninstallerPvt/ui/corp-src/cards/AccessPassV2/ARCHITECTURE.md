# Access Pass V2 architecture

This document explains how Access Pass V2 turns Microsoft Graph checks into one card lifecycle and at most one prerequisite issue. The pattern is local to this card. It will be extracted to shared BaseCard code only after it has proven itself here.

## Files

| File | Role | Pure? |
|------|------|-------|
| [useAccessPassV2.ts](useAccessPassV2.ts) | React hook. Runs queries, builds facts, dispatches, publishes. | No |
| [status.ts](status.ts) | Accumulator helpers, decision tables and resolver. | Yes |
| [stateMachine.ts](stateMachine.ts) | Reducer and lifecycle graph. Guards transitions. | Yes |
| [types.ts](types.ts) | All card types, including `Fact`, `Issue` and `Resolution`. | Types |
| [AccessPassV2.tsx](AccessPassV2.tsx) | Renders the lifecycle, the issue and the user list. | No |
| [SetAccessPass.tsx](SetAccessPass.tsx) | One state machine per user for the pass workflow. | No |

## The four patterns

1. **Accumulator.** Each check becomes a `Fact` with one coarse status: `checking`, `ok`, `negative` or `failed`. A failed fact also has a `cause`: `consent`, `role` or `other`. Facts are rebuilt every render from query results, so they cannot go stale and need no reducer of their own.
2. **Decision tables.** `lifecycleRules` and `issueRules` in [status.ts](status.ts) are ordered lists of `[result, predicate]` rows. Order is priority. Adding a rule means adding a row.
3. **Pure resolver.** `resolve(facts)` picks the first matching row from each table and returns `{ lifecycle, issue }`. The issue is plain data: `kind`, `severity`, the affected `sources` and a `guidance` string for developers and logs. It has no React, no I/O and no clock, so it is tested with plain tables. `AccessPassV2.tsx` maps `issue.kind` to its display content, including links, through `ISSUE_VIEW`. TypeScript requires an entry for every kind.
4. **State machine.** The reducer stores only the lifecycle the resolver chose. `canTransition` checks the graph and prerequisites; it does not decide which lifecycle is right.

## Data flow

```mermaid
flowchart LR
  Q1[internal member query] --> M[membership]
  Q2[PrivilegedAccounts query] --> M
  M --> F[facts]
  Q3[users query] -->|toFact| F
  Q4[policy query] -->|toFact| F
  F --> R[resolve]
  R -->|lifecycle| D{differs from state<br/>and canTransition?}
  D -->|yes| S[reducer: resolved]
  R -->|issue| UI[Prerequisites panel]
  S --> E[effect]
  E --> A[AppContext publish]
  S --> UI2[Card header and Results]
```

Per-user workflow errors are not facts. `SetAccessPass` shows them in its own table row and never changes the card lifecycle.

## React lifecycle

```mermaid
sequenceDiagram
  participant Q as TanStack Query
  participant H as useAccessPassV2 (render)
  participant Res as status.resolve
  participant SM as reducer
  participant C as commit + effects
  participant App as AppContext

  Q->>H: query results change
  H->>H: build facts
  H->>Res: resolve(facts)
  Res-->>H: lifecycle, issue
  alt lifecycle differs and canTransition
    H->>SM: dispatch resolved (during render)
    SM-->>H: React re-renders immediately
  end
  H->>C: commit UI with lifecycle and issue
  C->>App: publish lifecycle (useEffect)
```

Dispatching during render is the React pattern for adjusting state from props. Two guards stop loops:

- The hook dispatches either `sync-prerequisites` or `resolved` in one render, never both.
- It dispatches `resolved` only if the lifecycle differs and the graph allows it. The next render then matches and does nothing.

## Decision tables

Lifecycle, first match wins:

| Priority | Lifecycle | When |
|----------|-----------|------|
| 1 | blocked | Not signed in with Azure login 2 |
| 2 | complete | Internal PrivilegedAccounts membership verified |
| 3 | loading | Any check still running |
| 4 | error | Any check failed |
| 5 | ready | Otherwise |

Completion depends on membership only. A failed users or policy check shows an issue but does not remove completion.

Issue, first match wins. No issue is shown while signed out.

| Priority | Issue | Severity | When |
|----------|-------|----------|------|
| 1 | consent | error | Any check failed for missing consent |
| 2 | role | error | Any check was denied (403); lists every denied check |
| 3 | failed | error | Any other check failure; details are in the console |
| 4 | tapDisabled | warning | Temporary Access Pass policy is disabled |
| 5 | notMember | warning | Not an internal PrivilegedAccounts member |

## Lifecycle graph

```mermaid
stateDiagram-v2
  [*] --> blocked
  [*] --> loading
  blocked --> loading
  loading --> blocked
  loading --> ready
  loading --> complete
  loading --> error
  ready --> complete
  ready --> error
  ready --> loading
  ready --> blocked
  complete --> ready
  complete --> error
  complete --> loading
  complete --> blocked
  error --> ready
  error --> complete
  error --> loading
  error --> blocked
```

Refresh moves a complete card back to `loading` while membership is checked again.

## Per-user machines

```mermaid
flowchart TB
  Card[Card lifecycle: one per card] -->|canSetAccessPass| Row1[SetAccessPass user A]
  Card -->|canSetAccessPass| Row2[SetAccessPass user B]
  Row1 -.->|errors stay in the row| Row1
  Row2 -.->|errors stay in the row| Row2
```

The card passes `canSetAccessPass` down. That flag is true when users loaded and the policy check finished. Rows never report back to the card.

## Correlation ID

```mermaid
sequenceDiagram
  participant U as User
  participant B as Refresh button
  participant H as hook
  participant Q as query function
  participant L as console

  U->>B: click
  B->>H: refresh(newCorrelationId())
  H->>H: store ID in ref
  H->>Q: refetch
  Q-->>L: on failure, log event with correlationId and error
```

Before the first click, the hook uses a system-generated ID. The ref is read only inside query functions, never during render. See the [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md).

## Simplifications and dropped conditions

These were dropped to keep states coarse. Add them back when there is a real need.

- Error causes are only `consent`, `role` and `other`. `notFound`, `throttled` and `network` were dropped; they show as `failed`.
- Only one issue is shown, even when several checks fail. The `role` issue names every denied check.
- The "Checking access-pass prerequisites..." line was removed. The Refresh spinner covers it.
- `canTransition` no longer blocks `complete` for non-members; the resolver decides completion.
- The card stays `loading` until membership resolves, so the user list does not appear early.
- `InsufficientAccess` is no longer used by this card. The component remains for other cards.
- Correlation ID is not stored in facts, shown in the UI, sent to Graph or MSAL, or renewed when the identity changes.

## Extracting to BaseCard later

Once this card has been stable for a while:

1. Move `Fact`, `Cause`, `Rule`, `toFact`, `classify` and `firstMatch` to a shared module.
2. Keep each card's `lifecycleRules`, `issueRules`, log guidance and `ISSUE_VIEW` display content in the card.
3. Let BaseCard render the single issue, so cards stop rendering their own.
4. Add a card design rule only after a second card adopts the pattern.
