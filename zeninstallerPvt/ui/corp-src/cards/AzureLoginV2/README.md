# Azure Login V2

## Design decisions

1. **Identity and tenant.** The card owns sign-in and tenant selection. It publishes the selected tenant ID and account together after consent is granted or the user explicitly chooses to continue without consent. Until then both are `null`; the account projection itself contains a tenant ID. The cross-card contract provides the selected tenant ID, not a guarantee of tenant verification, consent or access.
2. **Consent scope.** Collect the delegated token scopes and `appConsent` scopes published by installer cards for the signed-in app, not the pipeline app's application permissions. User-specific consent is sufficient; do not require or inspect organisation-wide grants or request directory-read access solely to verify them. Microsoft enforces administrator approval where required. Permission listings can be partial and change as cards publish them.
3. **Consent request standard.** Unlike other cards, Azure Login V2 does not check the user's permissions or authority before requesting consent. Tell the user before tenant selection that selecting a tenant initiates a consent request and that sufficient permissions may be required. Handle failures with actionable guidance to obtain or activate the required access, without assuming every failure is a permissions problem. This card-specific approach does not establish authority; silent rechecks must not prompt.
4. **Consent failure and continuation.** After a consent request fails, the user can retry or choose **Continue without consent**. The choice completes the card with the selected tenant ID even when tenant verification fails; it does not grant permissions. Other cards remain responsible for their own access checks. The choice is retained for the same account and tenant and cleared on tenant change or sign-out.
5. **Implementation status.** The [technical design](./TECHNICAL_DESIGN.md) describes the implemented flows and identifies the remaining standards gaps.

After sign-in, the card opens when tenant selection needs user action. Users can still collapse it.

The [business context](./business-context.md) describes the card's actors and information flows. The [card design standards](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) apply to this card.
