# Summary: Card Quality Review

## 2026-12-18 boundary and access review

The per-card records now include a focused static review of the new ownership, testing and read/change-access rules. The original scorecard and findings below are historical: they have not been revalidated and must not be used as evidence that a finding remains open or has been fixed. Tests were not run.

- **Not implemented — access separation:** [Azure app registration](./AzureAppRegistrationV2/azureappregistrationv2-quality-review.md) ties verification to management access. [Conditional Access](./ConditionalAccessV2/conditionalaccessv2-quality-review.md) uses write scopes for reads and treats failed group-member reads as empty. [BaseGithubActions](../components/baseGithubActions/basegithubactions-quality-review.md) gives deploy-access errors priority over recorded completion.
- **Partially implemented — access separation:** [Core Infra](./CoreInfraV2/coreinfrav2-quality-review.md) and [Create admin users](./CreateAdminUsersV2/createadminusersv2-quality-review.md) allow some write-access warnings while completing, but access-check errors still take precedence. Other cards have targeted verification tasks in their own records.
- **Not implemented — UI boundary:** [StepRow](./StepRow/steprow-quality-review.md) is a shared UI component under `cards`; `CloudVariableDetail.tsx`, `CloudVariableDetailV2.tsx` and `EnvSecretsDetail.tsx` are loose files under `cards`. Determine their owners before restructuring.
- **Partially implemented — tests:** Local test files exist for the reviewed cards, but required unit, integration and UI coverage was not established for each. Owner-specific tests also remain in central folders.
- **Internal and UI shared components:** See [components](../components/components-quality-review.md), [api](../api/api-quality-review.md), [auth](../auth/auth-quality-review.md), [config](../config/config-quality-review.md), [hooks](../hooks/hooks-quality-review.md), [logic](../logic/logic-quality-review.md) and [monitor](../monitor/monitor-quality-review.md). Explicit sharing approval and component-wide design documents were not established by this static review.

Review of every folder under `zeninstallerPvt/ui/corp-src/cards` against:

- [card_design_rules.md](./card_design_rules.md) and [STATE_AND_ERROR_HANDLING_GUIDE.md](./STATE_AND_ERROR_HANDLING_GUIDE.md)
- [Correlation ID per User Action](../../../../Documentation/Decisions/correlation-id.md)
- UI design decisions in [ui/README.md](../../README.md) (theme-only styling, one visualisation per page, minimalist design)
- Project decisions: shared code only when explicitly approved; guide users to gain access via Entra/PIM, never "ask an administrator"; consent requests must be preceded by an authority check (Azure Login V2 is the documented exception).

**Method and limits.** Static review of source and test files (grep and file reading). Lint, type-check and tests were **not** run (`node_modules` is not installed in this worktree), so findings flagged "verify" need confirming when the code is next touched. Per-card technical detail is in `<CardName>/<cardname>-quality-review.md`.

## Cross-cutting findings

| # | Rule | Status | Cards affected |
|---|------|--------|----------------|
| C1 | Correlation ID created per user action and passed through all layers | **Largest gap.** Only AccessPassV2 (partial: refresh/create paths) and AzureLoginV2 (partial: tenant listing) use it. | All other cards |
| C2 | Never display raw exception messages | Several hooks forward `error.message` into card state shown in the UI | AccessPassV2, AwsSsoV2, AwsSsoStackV2, AzureAppRegistrationV2, DnsVerifyV2, PawImageV2, PrivateZeninstallerV2, RepoV2 |
| C3 | Theme-only styling (no `fontWeight`/`fontFamily`/`fontSize`/hex in `sx`) | `fontWeight` in `sx` | ConditionalAccessV2, CreateAdminUsersV2, DnsVerifyV2, GithubLoginV2, PrivateZeninstallerV2, RepoV2 (plus non-card `EnvSecretsDetail.tsx`) |
| C4 | Implementation module exposes only the default export | Named `CardContentMain` export | AzureLoginV2, GithubLoginV2, RepoV2 |
| C5 | Hook return type defined in `types.ts`, with per-property JSDoc | Only AccessPassV2 uses `types.ts`; JSDoc is sparse or absent in most hooks | All except AccessPassV2 (types.ts); JSDoc present partly in AccessPassV2, AzureAppRegistrationV2, CoreInfraV2, CreateAdminUsersV2, PrivateZeninstallerV2, RepoV2 |
| C6 | No shared code unless explicitly approved; cards communicate only via AppContext | `StepRow` is a shared folder imported by five cards; AccessPassV2 imports `CreateAdminUsersV2/config`; Avd/PawImage/PawDeploy use shared `PrivAvdDeployCard` and `usePrivAvdDeployV2` | See per-card files |
| C7 | Consent authority confirmed before prompting | No authority check found in the codebase for cards that prompt or redirect for consent | AwsSsoV2, AzureAppRegistrationV2 (verify others that call `isConsentError`) |
| C8 | Permission guidance via Entra/PIM, never "ask an administrator" | Missing PIM/Entra guidance or wording that implies asking an administrator | AwsSsoV2, AzureAppRegistrationV2, CoreInfraV2, CreateAdminUsersV2, AccessPassV2 (partial) |
| C9 | `cardId` and `cardTitle` constants in `stateMachine.ts` | `cardId` everywhere; in these cards the title constant lives in `config.ts` under a different name (e.g. `PRIVAVD_IMAGE_TITLE`) instead of `cardTitle` in `stateMachine.ts` | AvdGalleryV2, AwsSsoV2, AwsSsoStackV2, PawDeployV2, PawImageV2 |
| C10 | Exact top-level hook shape test | Present in all hook cards except GithubLoginV2 | GithubLoginV2 |
| C11 | Legacy hooks (`useGithubVariablesV2`, `useAzureTokenV2`, `useAzureCardAccessV2`) | Used by most cards; acceptable for now, but are shared code outside the card boundary | 13 cards |
| C12 | Non-card files in `cards/` | `CloudVariableDetail.tsx`, `CloudVariableDetailV2.tsx` and `EnvSecretsDetail.tsx` sit loose in the folder, outside the folder-per-card structure | n/a |

Repository-wide alignment: all 16 BaseCard cards use `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`, `SharedCardDataById` module augmentation, `useSyncExternalStore`-based AppContext subscription (via `useBaseCard`/`useCardAppContext`, with shared `checkPrerequisites`), and publish a `permissions` declaration (status `partial`).

## Per-card scorecard

| Card | Alignment (highlights) | Main gaps |
|------|------------------------|-----------|
| [AccessPassV2](./AccessPassV2/accesspassv2-quality-review.md) | Reference implementation: Intro/Prerequisites/Results order, types.ts, state-machine split, partial correlation IDs, telemetry on explicit click | Correlation ID not end to end; raw `message` into UI error state; cross-card import of CreateAdminUsersV2 config; shared StepRow |
| [AvdGalleryV2](./AvdGalleryV2/avdgalleryv2-quality-review.md) | Standard shape, CollapsiblePanel, shape test | No correlation ID; no JSDoc; shared PrivAvdDeployCard; no `cardTitle` name |
| [AwsSsoStackV2](./AwsSsoStackV2/awsssostackv2-quality-review.md) | Standard shape and shape test | No correlation ID; raw error text; no panels; no `cardTitle` name |
| [AwsSsoV2](./AwsSsoV2/awsssov2-quality-review.md) | Standard shape; consent step modelled in state | No consent authority check; "administrator's permission" wording; raw error text; no correlation ID |
| [AzureAppRegistrationV2](./AzureAppRegistrationV2/azureappregistrationv2-quality-review.md) | Prerequisites/Results panels, Entra role guidance in warnings | Folder/file name mismatch (`AzureAppRegistrationCardV2`); consent redirect without authority check; raw `err.message`; no correlation ID |
| [AzureLoginV2](./AzureLoginV2/azureloginv2-quality-review.md) | Documented consent bootstrap exception; friendly tenant errors; correlation ID in tenant listing | Named export; correlation ID only partial; `export default function` plus separate entrypoint |
| [AzureSubscriptionV2](./AzureSubscriptionV2/azuresubscriptionv2-quality-review.md) | Panels in correct order; friendly error mapping | No correlation ID; no JSDoc |
| [ConditionalAccessV2](./ConditionalAccessV2/conditionalaccessv2-quality-review.md) | Good PIM guidance ("Activate or request it") | `fontWeight` in sx; no correlation ID; no JSDoc |
| [CoreInfraV2](./CoreInfraV2/coreinfrav2-quality-review.md) | Decomposed part hooks with JSDoc; panels | "Ensure you have Owner..." lacks PIM guidance; no correlation ID; part hooks add breadth |
| [CreateAdminUsersV2](./CreateAdminUsersV2/createadminusersv2-quality-review.md) | Branded row IDs; typed config | Many `fontWeight` sx values and `styles.ts`; no PIM guidance; no correlation ID; shared StepRow |
| [DnsVerifyV2](./DnsVerifyV2/dnsverifyv2-quality-review.md) | Standard shape | `fontWeight` sx; raw `messageOf` into status; no panels; no correlation ID |
| [GaCloudFront](./GaCloudFront/gacloudfront-quality-review.md) | Matches BaseGithubActions stage pattern exactly | None found |
| [GaSubscriptionBudget](./GaSubscriptionBudget/gasubscriptionbudget-quality-review.md) | Matches BaseGithubActions stage pattern exactly | None found |
| [GithubLoginV2](./GithubLoginV2/githubloginv2-quality-review.md) | Standard shape; RefreshButton | Named export; `fontWeight` sx; no shape test; no correlation ID; `const CardEntrypoint` style |
| [PawDeployV2](./PawDeployV2/pawdeployv2-quality-review.md) | Standard shape and test | Shared `PrivAvdDeployCard`; no correlation ID; no `cardTitle` name |
| [PawImageV2](./PawImageV2/pawimagev2-quality-review.md) | Standard shape and test | Shared `PrivAvdDeployCard`; raw `error.message`; no correlation ID |
| [PrivateZeninstallerV2](./PrivateZeninstallerV2/privatezeninstallerv2-quality-review.md) | Split part hooks with JSDoc | `fontWeight` sx; raw `error.message`; large component with several intros; no correlation ID |
| [ProtoCard](./ProtoCard/protocard-quality-review.md) | Template for all rules | Not yet demonstrating the stricter state-handling guide items; no permissions publication (by design) |
| [RepoV2](./RepoV2/repov2-quality-review.md) | Two sub-hooks, types.ts, RefreshButton beside labels | Named export; raw error text in clone/branch messages; `fontWeight` sx; no `permissions` declaration found; no correlation ID |
| [StepRow](./StepRow/steprow-quality-review.md) | Theme tokens used | Not a card; shared code used by five cards requires approval |

## Suggested order of work

1. **Correlation ID (C1)** across all cards, as part of each refactor per the decision record.
2. **Raw error messages (C2)** and **Entra/PIM guidance (C8)**: user-facing and low-risk to fix.
3. **Consent authority check (C7)**: AwsSsoV2 and AzureAppRegistrationV2 first.
4. **Styling (C3)** and **named exports (C4)**: mechanical fixes.
5. **Shared code (C6, C11)**: decide with the design owner which shared pieces (StepRow, PrivAvdDeployCard, legacy hooks) are approved, then localise the rest.
