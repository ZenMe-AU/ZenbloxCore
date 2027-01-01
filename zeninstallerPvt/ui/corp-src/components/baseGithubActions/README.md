# BaseGithubActions: GitHub Actions Cards

[BaseGithubActions](./BaseGithubActions.tsx) is the specialized base for GitHub Actions cards (e.g., GaSubscriptionBudget, GaCloudFront). Each card runs the same plan + deploy flow; cards differ in their definition: card ID, prerequisite cards, variables, Azure access, the Terraform folder to plan, and the intro text. Each card owns a `config.ts` and a small entrypoint; BaseGithubActions owns the shared hook, state machine and UI.

See the [card design rules](../../cards/card_design_rules.md) for the general card architecture and standards.

## Entry Pattern

A GA card's entrypoint follows the same shape as every other card: `CardEntrypoint` receives `appCtx` through the shared `CardEntrypointProps`, which BaseGithubActions re-exports:

```tsx
// GaCardName.tsx
import type { ReactElement } from "react";
import BaseGithubActions, { type CardEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";
import { GA_CARD_NAME_DEFINITION } from "./config";

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  return <BaseGithubActions appCtx={appCtx} cardDef={GA_CARD_NAME_DEFINITION} />;
}

export default CardEntrypoint;
```

App renders it like any other card: `<GaCardName appCtx={appCtxStore} />`. Pass props explicitly; do not spread a props object into BaseGithubActions.

## Card Definition

Each GA card's differences live in its `config.ts`, which also registers the card ID in AppContext the way other cards do in their state machine file:

```ts
// config.ts
export const GA_CARD_NAME_CARD_ID = "GA_CardName" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [GA_CARD_NAME_CARD_ID]: Record<never, never>;
  }
}

export const GA_CARD_NAME_DEFINITION = {
  cardId: GA_CARD_NAME_CARD_ID,
  prerequisiteIds: ["repo_v2", "core_infra_v2"],
  dir: "CardName",
  label: "GA card title",
  description: "What this card deploys.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  planAccess: { resourceProviders: [], graphPermissions: [] },
  deployAccess: (variables) => ({ resourceProviders: [], appConsent: [], armRoles: [], entraRoles: [] }),
  prerequisites: [
    { type: "varGroup", keys: AZURE_VARIABLE_KEYS, label: "Azure variables configured" },
  ],
} as const satisfies GaCardDefinition;
```

| Field | Meaning |
|---|---|
| `cardId` | The card's AppContext ID, `GA_<CardName>`. |
| `prerequisiteIds` | **Card-level prerequisites.** Cards that must be complete before this card unblocks; evaluated by the shared `checkPrerequisites` and shown by BaseCard while blocked. Include `repo_v2`: every GA card plans in the selected repository and environment. |
| `prerequisites` | **Action-level prerequisites.** GitHub environment variables a plan needs. `var` and `varGroup` show values another card owns; `cardVar` adds an editor for values this card owns. Missing variables disable planning and deployment; changed variables disable deployment until replanned. Neither blocks the card. |
| `dir` | The Terraform folder the workflows plan and deploy; workflow reports are keyed by it. Existing workflow report payloads call this field `stage`. |
| `label` | The card title. |
| `description` | The card's intro. BaseGithubActions renders it as the card's `Intro`, including as `blockedIntro`, so GA cards do not define an `Intro` component. |
| `planAccess` | What planning needs; plans run in GitHub Actions as the plan app (`AZURE_PLAN_CLIENT_ID`). `resourceProviders` must be registered before planning, because the plan app cannot register them. `graphPermissions` are the Microsoft Graph application permission IDs the plan app needs, for example to read an app registration Terraform manages. Read access to the subscription and the Terraform state is shared by every GA card and is not repeated here. |
| `deployAccess` | What deploying needs; deploys run in the remote terminal as the signed-in user. A function of the GitHub variables, so access can be scoped to resources another card named (for example the DNS zone in `CORE_RESOURCE_GROUP`). Return an empty list while a variable it needs is missing. Returns a `CardResourceAccessRequest`: ARM roles, Entra roles and app consent. |

**Plan action:** Show one action in the Plan section: **Create plan** when none exists and **Update plan** when one exists. Explain that it runs GitHub Actions to generate a plan, not deploy. Keep changed-variable warnings in Prerequisites and direct users to the plan action. Enforce the same required permission, provider and prerequisite checks in the action handler and button.

The common Azure variable names and ARM `readWrite` helper live in [gaConfig.ts](./gaConfig.ts). Card-specific variable names and permissions remain in the owning card. The Azure and AWS variable names must match the values written by their owning cards and read by the workflows.

## Hook and State

[useBaseGithubActionsMachine](./useBaseGithubActionsMachine.ts) is the shared card hook. It follows the standard hook pattern: it subscribes to AppContext through `useCardAppContext`, reads the GitHub session, repository and Azure account published by those cards, loads variables, branches and the card's plan and deploy reports, runs the access checks, publishes the card's title and lifecycle to AppContext, and returns exactly `{ baseCardContext, privateContext }`.

[createGaCardModel](./createGaCardModel.ts) holds the pure calculation: the card's report, action-level prerequisite assessment, run state, whether plan or deploy is disabled, the lifecycle and the summary. Test card behavior there without rendering.

The lifecycle is derived from the report on every render, then stored through the [state machine](./stateMachine.ts)'s `transition` event so BaseCard's card info panel can show the graph. Because the lifecycle is derived, any of blocked, loading, ready, action, complete and error can follow any other:

| Lifecycle | When |
|---|---|
| `blocked` | A card in `prerequisiteIds` is not complete. |
| `loading` | Variables, branches or reports are loading. |
| `error` | Access check, branch load or run failed, or the last plan failed. |
| `ready` | Plan inputs are missing, or no plan exists yet. |
| `action` | A plan or deploy is running, or a successful plan awaits deployment. |
| `complete` | The deployment is complete or skipped. |

## Access Checking Hook

[useBaseGithubActionsAccess](./useBaseGithubActionsAccess.ts), called by the card hook, runs the access checks from the card definition:

```ts
const access = useBaseGithubActionsAccess({ cardDef, variableValues, azureAccount });
// Returns: { managementAccess, planAccess, planAppError, providers }
```

- `managementAccess`: the signed-in user's access from `cardDef.deployAccess(variableValues)`; an error puts the card in `error` and Deploy re-checks it before starting.
- `planAccess` / `planAppError`: the plan app's read access to the subscription and the Terraform state, the same for every GA card.
- `providers`: `cardDef.planAccess.resourceProviders` that are not registered yet; planning waits for them.

BaseGithubActions checks `cardDef.planAccess.graphPermissions` on the plan app and offers to grant the missing ones; planning waits for them.

The shared layer holds no card-specific access rules: it must not branch on a card ID or `dir`.

## Error Handling

Remote terminals use the API URL published by Core Infra in AppContext, not `VITE_API_URL` or `VITE_TERMINAL_API_URL` from the UI build environment. Each session keeps its original endpoint for registration, reconnects and cleanup. If Core Infra has no current API URL, deployment reports an error before dispatching the workflow.

BaseGithubActions logs operation errors to the console with a `[BaseGithubActions <dir>]` prefix, so two GA cards running at once stay distinguishable, and shows user-friendly messages in the UI. Error formatters follow the same pattern as BaseCard cards: map exceptions to contextual, non-technical text.

## Differences from BaseCard

- **Scope:** BaseGithubActions manages a single plan + deploy cycle. Prerequisite checks, variable editing and the remote terminal are built in.
- **Ownership:** The card owns only its definition. Hook, state machine and UI are shared by every GA card, so the ProtoCard component order (`Intro`, panels, `CardContentMain`) lives in BaseGithubActions rather than in each card.
- **Shared Rules:** Like other cards, GA cards use the shared `checkPrerequisites`, render through BaseCard (which owns blocked content, force unlock and expansion) and publish their lifecycle to AppContext.

## Design Rule Summary

✅ GA card entrypoints **must** be `CardEntrypoint({ appCtx }: CardEntrypointProps)` rendering `<BaseGithubActions appCtx={appCtx} cardDef={...} />`, with `CardEntrypointProps` imported from BaseGithubActions.  
✅ Everything that differs between GA cards (card ID, prerequisites, variables, access, folder, intro) **must** be in the card's `config.ts` definition.  
✅ Shared BaseGithubActions code **must not** contain card-specific rules or branch on a card ID or `dir`.  
✅ GA card IDs **must** follow the pattern `GA_<CardName>` and be registered in `SharedCardDataById` from the card's `config.ts`.  
✅ Card-level prerequisites **must** go in `prerequisiteIds`; variables in `prerequisites`.  
✅ Permission and provider checks **must** use `useBaseGithubActionsAccess()` instead of calling access hooks directly.
