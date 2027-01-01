# BaseGithubActions Quality Review

Reviewed against the [card design rules](../../cards/card_design_rules.md) and [state and error handling guide](../../cards/STATE_AND_ERROR_HANDLING_GUIDE.md). The shared workflow is used by [GaCloudFront](../../cards/GaCloudFront/gacloudfront-quality-review.md) and [GaSubscriptionBudget](../../cards/GaSubscriptionBudget/gasubscriptionbudget-quality-review.md).

## Gaps and roadmap

- **Deploy access can invalidate completion:** [createGaCardModel.ts](./createGaCardModel.ts) gives deploy-access errors priority over recorded completion and describes them as insufficient permissions. Distinguish failed checks from confirmed denials, and preserve verified completion when only change access is unavailable. The [general read/change rule](../../cards/card_design_rules.md) conflicts with the GA-specific instruction that a management-access error puts the card in error; propose an aligned design change for approval before implementation. Note: GA design should be revised (after human review) so that card completion is based on: 1. Deploy success or 2. Plan that indicates the environment does not need a change. This should first be investigated for technically feasability and recorded as planned design.
  - **Feasibility:** [getEffectiveStatus](../../logic/stage.ts) already recognises a successful deploy associated with the current plan and a successfully read no-change plan summary; [remote-login](../../../../../.github/actions/remote-login/action.yml) records the deployment's plan run ID. Completion independent of deploy access is feasible, but requires preserving essential report and plan-read failures and reviewing how the no-change summary is obtained when sections are not rendered. Approve the revised component design before implementing it.
- **Missing correlation:** Action paths do not create or propagate correlation IDs. Plan-read failures and the GA workflow's caught errors now use friendly messages and sanitised diagnostics, but need correlation IDs propagated through actions, API calls and telemetry.
- **Section isolation and error ownership:** [BaseGithubActions.tsx](./BaseGithubActions.tsx) renders its intro, prerequisites, plan and deployment content without individual error boundaries, and its hook has no surrounding card-level boundary. Apply the section and card-level isolation and safe recovery described by the error guide. Open the section owning an error and apply the completion and results-panel rules to any persistent results the card presents.
- **Shared ownership:** The [component design](./README.md) documents the specialised GA card design, but explicit sharing approval and clearly defined test cases still need confirmation. Its dependencies on shared hooks, logic and RemoteTerminal also need clearly defined owners and approved contracts.

## Verification

- Test recorded completion with a deploy-access warning or check failure, while ensuring essential read failures cannot establish completion.
- Test correlated diagnostics, isolated section and hook render failures, and error-owned panel expansion.
- The targeted BaseGithubActions and GA card suites do not establish all the failure and recovery cases above.
