# AvdGalleryV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** The card imports `PrivAvdDeployContent` and `usePrivAvdDeployV2` from outside its folder; establish their approved shared boundaries and contracts.
- **Implementation unverified:** `useAvdGalleryV2.ts` separates `deployAllowed` from `deployment.done`; verify existing deployments complete without deployment write access and failed essential reads cannot complete.
- **Partially implemented:** Local API, location and hook tests exist; verify the required unit, integration and UI cases. Earlier findings below were not revalidated; tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered through `SharedCardDataById`; `BaseCard` with `blockedIntro={<Intro />}` and `CardEntrypointProps`.
- Component shape `Intro`, `Action`, `CardContentMain`, `CardEntrypoint`; default export only.
- Exact hook shape test (`test/useAvdGalleryV2.test.tsx:151`); `CollapsiblePanel` used; no hex/`fontWeight` in `sx`.
- Publishes `permissions` (status `partial`).

## Gaps and required changes

1. **No correlation ID** anywhere in the card. Create one in the action click handler and pass it through state events, `api.ts`, token requests and HTTP calls; log it with every console event.
2. **Hook return type** `UseAvdGalleryV2` lives in `useAvdGalleryV2.ts`; move it to a `types.ts` and add per-property JSDoc (0 JSDoc blocks today) with `@see` on callbacks.
3. **Title constant** is `AVD_GALLERY_V2_TITLE` in `config.ts`; rules ask for `cardId` and `cardTitle` constants in `stateMachine.ts`.
4. **Shared `PrivAvdDeployContent`** (`../../components/PrivAvdDeployCard`) and `usePrivAvdDeployV2` carry deployment behaviour shared with PawImageV2/PawDeployV2. Confirm explicit approval or localise card-specific behaviour.
5. **Legacy shared hooks** (`useAzureTokenV2`, `useGithubVariablesV2`, `useAzureCardAccessV2`) sit outside the card boundary; confirm approval.
6. **Error handling**: only two console error sites; add contextual operation names and a dedicated user-message formatter (verify no raw messages reach the UI).
7. **Panels**: no `PrerequisitesPanel`/`ResultsPanel` (optional); confirm the Results-on-complete behaviour is provided by the shared component.
