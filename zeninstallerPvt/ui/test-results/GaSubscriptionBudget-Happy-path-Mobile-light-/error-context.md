# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: GaSubscriptionBudget.spec.mts >> Happy path [Mobile-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GaSubscriptionBudget.spec.mts-snapshots\snapshots\GaSubscriptionBudget\Mobile-light\Happy-path-start-win32.png, writing actual.
```

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "new@example.com"
Received: "old@example.com"

Call Log:
- Timeout 5000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=f1e4]:
  - link "Skip to main content" [ref=f1e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f1e6]:
    - generic [aria-hidden] [ref=f1e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=f1e8]
    - 'generic "Color scheme: Light. Switch to dark mode." [ref=f1e10]':
      - 'button "Color scheme: Light. Switch to dark mode." [ref=f1e11] [cursor=pointer]'
  - main [ref=f1e14]:
    - generic [ref=f1e15]:
      - paragraph [ref=f1e16]: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
      - list [ref=f1e17]:
        - listitem [ref=f1e18]: A personal email address.
        - listitem [ref=f1e19]: A GitHub account with permission to create a repository in the account or organisation that will own it.
        - listitem [ref=f1e20]:
          - text: An organisation name and domain. You can register the domain with
          - link "GoDaddy (opens in new tab)" [ref=f1e21] [cursor=pointer]:
            - /url: https://www.godaddy.com/
            - text: GoDaddy
          - text: or another provider.
      - paragraph [ref=f1e22]: Complete the cards below in any order; each shows what it needs before it can run.
    - region "Deployment setup progress" [ref=f1e24]:
      - generic [ref=f1e25]:
        - generic [ref=f1e26]:
          - heading "Deployment setup progress" [level=2] [ref=f1e27]
          - 'button "Next step: Private Zeninstaller 2" [ref=f1e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=f1e29]
      - generic [ref=f1e32] [cursor=pointer]:
        - heading [level=3] [ref=f1e33]:
          - button "GitHub Login Signed in as mock-user Complete" [ref=f1e34]:
            - generic [ref=f1e37]:
              - generic "GitHub Login" [ref=f1e38]
              - generic "Signed in as mock-user" [ref=f1e39]
              - generic [ref=f1e40]: Complete
        - button "Expand GitHub Login" [ref=f1e42]
      - generic [ref=f1e46] [cursor=pointer]:
        - heading [level=3] [ref=f1e47]:
          - button "Repository & environment mock-user/mock-installer-cards · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-installer-cards · PROD" [ref=f1e53]
              - generic [ref=f1e54]: Complete
        - button "Expand Repository & environment" [ref=f1e56]
      - generic [ref=f1e60] [cursor=pointer]:
        - heading [level=3] [ref=f1e61]:
          - button "Azure Login mock-user@example.com · Mock tenant Complete" [ref=f1e62]:
            - generic [ref=f1e65]:
              - generic "Azure Login" [ref=f1e66]
              - generic "mock-user@example.com · Mock tenant" [ref=f1e67]
              - generic [ref=f1e68]: Complete
        - button "Expand Azure Login" [ref=f1e70]
      - generic [ref=f1e74] [cursor=pointer]:
        - heading [level=3] [ref=f1e75]:
          - button "Azure subscription Mock subscription Complete" [ref=f1e76]:
            - generic [ref=f1e79]:
              - generic "Azure subscription" [ref=f1e80]
              - generic "Mock subscription" [ref=f1e81]
              - generic [ref=f1e82]: Complete
        - button "Expand Azure subscription" [ref=f1e84]
      - generic [ref=f1e88] [cursor=pointer]:
        - heading [level=3] [ref=f1e89]:
          - button "GitHub Azure App Registration App registration ready Complete" [ref=f1e90]:
            - generic [ref=f1e93]:
              - generic "GitHub Azure App Registration" [ref=f1e94]
              - generic "App registration ready" [ref=f1e95]
              - generic [ref=f1e96]: Complete
        - button "Expand GitHub Azure App Registration" [ref=f1e98]
      - generic [ref=f1e102] [cursor=pointer]:
        - heading [level=3] [ref=f1e103]:
          - button "Private Zeninstaller environment Complete Complete" [ref=f1e104]:
            - generic [ref=f1e107]:
              - generic "Private Zeninstaller environment" [ref=f1e108]
              - generic "Complete" [ref=f1e109]
              - generic [ref=f1e110]: Complete
        - button "Expand Private Zeninstaller environment" [ref=f1e112]
      - generic [ref=f1e116] [cursor=pointer]:
        - heading [level=3] [ref=f1e117]:
          - button "Verify DNS domain Verified · pwtests.example.com Complete" [ref=f1e118]:
            - generic [ref=f1e121]:
              - generic "Verify DNS domain" [ref=f1e122]
              - generic "Verified · pwtests.example.com" [ref=f1e123]
              - generic [ref=f1e124]: Complete
        - button "Expand Verify DNS domain" [ref=f1e126]
      - generic [ref=f1e129]:
        - generic [ref=f1e130] [cursor=pointer]:
          - heading [level=3] [ref=f1e131]:
            - button "Create admin users Admin groups are in Entra Complete" [ref=f1e132]:
              - generic [ref=f1e135]:
                - generic "Create admin users" [ref=f1e136]
                - generic "Admin groups are in Entra" [ref=f1e137]
                - generic [ref=f1e138]: Complete
          - button "Expand Create admin users" [ref=f1e140]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e144] [cursor=pointer]:
        - heading [level=3] [ref=f1e145]:
          - button "Access pass 2 PrivilegedAccounts membership required Error" [ref=f1e146]:
            - generic [ref=f1e149]:
              - generic "Access pass 2" [ref=f1e150]
              - generic "PrivilegedAccounts membership required" [ref=f1e151]
              - generic [ref=f1e152]: Error
        - button "Expand Access pass 2" [ref=f1e154]
      - generic [ref=f1e158] [cursor=pointer]:
        - heading [level=3] [ref=f1e159]:
          - button "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [ref=f1e160]:
            - generic [ref=f1e163]:
              - generic "Private Zeninstaller GA" [ref=f1e164]
              - generic "VITE_GITHUB_CLIENT_ID not set" [ref=f1e165]
              - generic [ref=f1e166]: Ready
        - button "Expand Private Zeninstaller GA" [ref=f1e168]
      - generic [ref=f1e172] [cursor=pointer]:
        - heading [level=3] [ref=f1e173]:
          - button "PAW Image Gallery Not deployed Ready" [ref=f1e174]:
            - generic [ref=f1e177]:
              - generic "PAW Image Gallery" [ref=f1e178]
              - generic "Not deployed" [ref=f1e179]
              - generic [ref=f1e180]: Ready
        - button "Expand PAW Image Gallery" [ref=f1e182]
      - generic [ref=f1e186] [cursor=pointer]:
        - heading [level=3] [ref=f1e187]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e188]:
            - generic [ref=f1e191]:
              - generic "PAW Golden Image" [ref=f1e192]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e193]
              - generic [ref=f1e194]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e196]
      - generic [ref=f1e200] [cursor=pointer]:
        - heading [level=3] [ref=f1e201]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e202]:
            - generic [ref=f1e205]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e206]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e207]
              - generic [ref=f1e208]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e210]
      - generic [ref=f1e214] [cursor=pointer]:
        - heading [level=3] [ref=f1e215]:
          - button "AWS App Registration Create the AWS console sign-in app Ready" [ref=f1e216]:
            - generic [ref=f1e219]:
              - generic "AWS App Registration" [ref=f1e220]
              - generic "Create the AWS console sign-in app" [ref=f1e221]
              - generic [ref=f1e222]: Ready
        - button "Expand AWS App Registration" [ref=f1e224]
      - generic [ref=f1e228] [cursor=pointer]:
        - heading [level=3] [ref=f1e229]:
          - button "AWS Single Sign-on Stack AWS App Registration (aws_sso_v2) Blocked" [ref=f1e230]:
            - generic [ref=f1e233]:
              - generic "AWS Single Sign-on Stack" [ref=f1e234]
              - generic "AWS App Registration (aws_sso_v2)" [ref=f1e235]
              - generic [ref=f1e236]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e238]
      - generic [ref=f1e241]:
        - generic [ref=f1e242] [cursor=pointer]:
          - heading [level=3] [ref=f1e243]:
            - button "Azure Subscription Budget GA Get updated plan Ready" [expanded] [ref=f1e244]:
              - generic [ref=f1e247]:
                - generic "Azure Subscription Budget GA" [ref=f1e248]
                - generic "Get updated plan" [ref=f1e249]
                - generic [ref=f1e250]: Ready
          - button "Collapse Azure Subscription Budget GA" [expanded] [ref=f1e252]
        - region "Azure Subscription Budget GA Get updated plan Ready" [ref=f1e258]:
          - generic [ref=f1e259]:
            - paragraph [ref=f1e261]: Sets a spending budget on the Azure subscription and emails the contacts you list when costs approach it.
            - generic [ref=f1e262]:
              - generic [ref=f1e263]:
                - generic [ref=f1e264]: Requires
                - paragraph [ref=f1e268]: Repository & environment
                - paragraph [ref=f1e272]: Private Zeninstaller environment
                - paragraph [ref=f1e276]: Azure subscription
                - paragraph [ref=f1e280]: GitHub Azure App Registration
              - generic [ref=f1e281]:
                - button "collapse" [expanded] [ref=f1e282] [cursor=pointer]:
                  - paragraph [ref=f1e284]: hide prerequisites
                - region "Prerequisites" [ref=f1e291]:
                  - generic [ref=f1e292]:
                    - paragraph [ref=f1e296]: "AZURE_CLIENT_ID: 00000000-0000-0000-0000-000000000002"
                    - paragraph [ref=f1e300]: "AZURE_PLAN_CLIENT_ID: 00000000-0000-0000-0000-000000000002"
                    - paragraph [ref=f1e304]: "AZURE_SUBSCRIPTION_ID: mock-subscription"
                    - paragraph [ref=f1e308]: "AZURE_TENANT_ID: 00000000-0000-0000-0000-000000000001"
                    - generic [ref=f1e309]:
                      - generic [ref=f1e312]: "CONTACT_EMAILS:"
                      - generic [ref=f1e314]:
                        - textbox "CONTACT_EMAILS:" [ref=f1e315]:
                          - /placeholder: not set
                          - text: new@example.com
                        - generic [ref=f1e316]:
                          - button "Clear CONTACT_EMAILS" [ref=f1e317] [cursor=pointer]
                          - button "Revert CONTACT_EMAILS to saved value" [ref=f1e320] [cursor=pointer]
                        - group [aria-hidden]
                      - generic [ref=f1e323]: Multiple emails — separate with a comma, e.g. alice@example.com,bob@example.com
                      - img "CONTACT_EMAILS information" [ref=f1e324]
                    - button "Update 1 variable" [active] [ref=f1e328] [cursor=pointer]
            - region "Plan" [ref=f1e329]:
              - button [ref=f1e331] [cursor=pointer]
      - generic [ref=f1e336] [cursor=pointer]:
        - heading [level=3] [ref=f1e337]:
          - button "AWS CloudFront GA AWS App Registration (aws_sso_v2) Blocked" [ref=f1e338]:
            - generic [ref=f1e341]:
              - generic "AWS CloudFront GA" [ref=f1e342]
              - generic "AWS App Registration (aws_sso_v2)" [ref=f1e343]
              - generic [ref=f1e344]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e346]
  - contentinfo [ref=f1e349]:
    - generic [ref=f1e351]:
      - button "View keyboard shortcuts" [ref=f1e353] [cursor=pointer]
      - paragraph [ref=f1e355]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e357] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e359] [cursor=pointer]:
        - /url: http://localhost:5173/
```

# Test source

```ts
  1   | /**
  2   |  * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
  3   |  * @license SPDX-License-Identifier: MIT
  4   |  */
  5   | 
  6   | // UI component: ../../../corp-src/cards/GaSubscriptionBudget/GaSubscriptionBudget.tsx
  7   | import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
  8   | import JSZip from "jszip";
  9   | import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
  10  | import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
  11  | import { GITHUB_API_URL } from "../../testInit";
  12  | import { expandCard } from "../util/cardHelperV2.mts";
  13  | import { prepareInstallerCards } from "./InstallerCardsV2.mock.mts";
  14  | 
  15  | test("Happy path", async ({ page, context }, testInfo) => {
  16  |   await runHappyPath(page, context, testInfo);
  17  | });
  18  | 
  19  | test("Shows a missing contact in prerequisites", async ({ page, context }, testInfo) => {
  20  |   const { card, unexpected } = await prepare(page, context, "");
  21  |   const prerequisites = card.locator('button[aria-controls="stage_GA_SubscriptionBudget-action-prerequisites"]');
  22  |   await expect(prerequisites).toHaveAttribute("aria-expanded", "true");
  23  |   await expect(card.getByRole("textbox", { name: "CONTACT_EMAILS:" })).toHaveValue("");
  24  |   await expect(card.getByRole("region", { name: "Plan", exact: true })).toBeVisible();
  25  |   expect(unexpected).toEqual([]);
  26  |   await expectSnapshot(page, card, testInfo, "missing-contact", getViewportName(testInfo));
  27  | });
  28  | 
  29  | async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  30  |   const { card, github, unexpected, dispatches } = await prepare(page, context, "old@example.com");
  31  |   const viewport = getViewportName(testInfo);
  32  |   const plan = card.getByRole("button", { name: "Get Updated Plan", exact: true });
  33  |   await expect(plan).toBeEnabled();
  34  |   await expectSnapshot(page, card, testInfo, "start", viewport);
  35  | 
  36  |   await test.step("Update the budget contact", async () => {
  37  |     await card.locator('button[aria-controls="stage_GA_SubscriptionBudget-action-prerequisites"]').click();
  38  |     const contact = card.getByRole("textbox", { name: "CONTACT_EMAILS:" });
  39  |     await expect(contact).toHaveValue("old@example.com");
  40  |     await contact.fill("new@example.com");
  41  |     await card.getByRole("button", { name: "Update 1 variable", exact: true }).click();
> 42  |     await expect.poll(() => github.variables.CONTACT_EMAILS).toBe("new@example.com");
      |                                                              ^ Error: expect(received).toBe(expected) // Object.is equality
  43  |     await expect(card.getByRole("button", { name: "Update variables", exact: true })).toBeDisabled();
  44  |     await expect(card.getByRole("region", { name: "Plan", exact: true })).toBeVisible();
  45  |     await expect(plan).toBeEnabled();
  46  |     await expectSnapshot(page, card, testInfo, "contact-updated", viewport);
  47  |   });
  48  | 
  49  |   await test.step("Request and review the budget plan", async () => {
  50  |     await plan.click();
  51  |     await expect.poll(() => dispatches.length).toBe(1);
  52  |     expect(dispatches[0]).toEqual({ ref: "PROD", inputs: { github_env_name: "PROD", dir: "SubscriptionBudget" } });
  53  |     await expect(card.getByRole("button", { name: /Running\.\.\. 3m/ })).toBeVisible();
  54  |     await page.clock.fastForward(150_001);
  55  |     await expect(plan).toBeEnabled();
  56  |     await expect(card.getByText("azurerm_consumption_budget_subscription.budget", { exact: true })).toBeVisible();
  57  |     expect(unexpected).toEqual([]);
  58  |     await expectSnapshot(page, card, testInfo, "end", viewport);
  59  |   });
  60  | }
  61  | 
  62  | async function prepare(page: Page, context: BrowserContext, contact: string) {
  63  |   await page.clock.install();
  64  |   const prepared = await prepareInstallerCards(page, context);
  65  |   const { github, unexpected } = prepared;
  66  |   github.variables.CONTACT_EMAILS = contact;
  67  |   const repo = "mock-installer-cards";
  68  |   const dispatches: unknown[] = [];
  69  |   const zip = await new JSZip()
  70  |     .file(
  71  |       "plan.json",
  72  |       JSON.stringify({
  73  |         resource_changes: [{ address: "azurerm_consumption_budget_subscription.budget", change: { actions: ["create"] } }],
  74  |       })
  75  |     )
  76  |     .generateAsync({ type: "nodebuffer" });
  77  |   await page.route(`${GITHUB_API_URL}/**`, async (route) => {
  78  |     const request = route.request();
  79  |     const url = new URL(request.url());
  80  |     const path = url.pathname;
  81  |     if (request.method() === "GET" && path.endsWith("/deployments")) {
  82  |       if (url.searchParams.get("task") !== "plan:SubscriptionBudget") return route.fallback();
  83  |       const planned = dispatches.length > 0;
  84  |       return route.fulfill({
  85  |         json: planned
  86  |           ? [
  87  |               {
  88  |                 created_at: "2099-01-01T00:00:00Z",
  89  |                 sha: "prod-mock-sha",
  90  |                 payload: { stage: "SubscriptionBudget", status: "success", runId: "101", planJsonId: "2001", planJsonUrl: "mock" },
  91  |               },
  92  |             ]
  93  |           : [],
  94  |       });
  95  |     }
  96  |     if (request.method() === "POST" && path === `/repos/mock-user/${repo}/actions/workflows/plan.yml/dispatches`) {
  97  |       dispatches.push(request.postDataJSON());
  98  |       return route.fulfill({ status: 204 });
  99  |     }
  100 |     if (request.method() === "GET" && path === `/repos/mock-user/${repo}/actions/artifacts/2001/zip`) {
  101 |       return route.fulfill({ contentType: "application/zip", body: zip });
  102 |     }
  103 |     if (
  104 |       request.method() === "GET" &&
  105 |       (path === "/user" ||
  106 |         path === "/user/orgs" ||
  107 |         path === "/user/repos" ||
  108 |         path === `/repos/mock-user/${repo}` ||
  109 |         path === `/repos/mock-user/${repo}/branches` ||
  110 |         path.startsWith(`/repos/mock-user/${repo}/environments`) ||
  111 |         path.startsWith(`/repos/mock-user/${repo}/git/ref/`))
  112 |     )
  113 |       return route.fallback();
  114 |     if (request.method() === "PATCH" && path.endsWith("/variables/CONTACT_EMAILS")) {
  115 |       const body = request.postDataJSON() as { name: string; value: string };
  116 |       expect(body).toMatchObject({ name: "CONTACT_EMAILS", value: "new@example.com" });
  117 |       github.variables.CONTACT_EMAILS = body.value;
  118 |       return route.fulfill({ json: {} });
  119 |     }
  120 |     return route.fallback();
  121 |   });
  122 |   await page.reload();
  123 |   for (const id of ["repo_v2", "azure_subscription_v2", "azure_app_registration_v2", "core_infra_v2"]) {
  124 |     await expect(page.locator(`#card-title-${id} .visually-hidden`)).toHaveText("Complete", { timeout: 60_000 });
  125 |   }
  126 |   const card = page.locator("#card-stage_GA_SubscriptionBudget");
  127 |   await expandCard(card);
  128 |   await expect(card.locator('button[aria-controls="stage_GA_SubscriptionBudget-action-prerequisites"]')).toBeVisible();
  129 |   return { card, github, unexpected, dispatches };
  130 | }
  131 | 
```