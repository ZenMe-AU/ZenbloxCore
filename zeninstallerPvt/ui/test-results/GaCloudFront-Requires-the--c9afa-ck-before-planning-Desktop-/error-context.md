# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: GaCloudFront.spec.mts >> Requires the AWS SSO stack before planning [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#card-stage_GA_CloudFront').getByRole('button', { name: /AWS Single Sign-on Stack 2/ })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('#card-stage_GA_CloudFront').getByRole('button', { name: /AWS Single Sign-on Stack 2/ }) with timeout 5000ms
  - waiting for locator('#card-stage_GA_CloudFront').getByRole('button', { name: /AWS Single Sign-on Stack 2/ })

```

```yaml
- link "Skip to main content":
  - /url: "#main-content"
- banner:
  - heading "Zenblox Core Environment Installer" [level=1]
  - 'button "Color scheme: Dark. Switch to system mode."'
- main:
  - paragraph: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
  - list:
    - listitem: A personal email address.
    - listitem: A GitHub account with permission to create a repository in the account or organisation that will own it.
    - listitem:
      - text: An organisation name and domain. You can register the domain with
      - link "GoDaddy (opens in new tab)":
        - /url: https://www.godaddy.com/
        - text: GoDaddy
      - text: or another provider.
  - paragraph: Complete the cards below in any order; each shows what it needs before it can run.
  - region "Deployment setup progress":
    - heading "Deployment setup progress" [level=2]
    - 'button "Next step: Private Zeninstaller 2"'
    - progressbar "Deployment setup progress"
    - heading "GitHub Login Signed in as mock-user Complete" [level=3]:
      - button "GitHub Login Signed in as mock-user Complete"
    - button "Expand GitHub Login"
    - heading "Repository & environment mock-user/mock-installer-cards · PROD Complete" [level=3]:
      - button "Repository & environment mock-user/mock-installer-cards · PROD Complete"
    - button "Expand Repository & environment"
    - heading "Azure Login mock-user@example.com · Mock tenant Complete" [level=3]:
      - button "Azure Login mock-user@example.com · Mock tenant Complete"
    - button "Expand Azure Login"
    - heading "Azure subscription Mock subscription Complete" [level=3]:
      - button "Azure subscription Mock subscription Complete"
    - button "Expand Azure subscription"
    - heading "GitHub Azure App Registration App registration ready Complete" [level=3]:
      - button "GitHub Azure App Registration App registration ready Complete"
    - button "Expand GitHub Azure App Registration"
    - heading "Private Zeninstaller environment Complete Complete" [level=3]:
      - button "Private Zeninstaller environment Complete Complete"
    - button "Expand Private Zeninstaller environment"
    - heading "Verify DNS domain Verified · pwtests.example.com Complete" [level=3]:
      - button "Verify DNS domain Verified · pwtests.example.com Complete"
    - button "Expand Verify DNS domain"
    - heading "Create admin users Admin groups are in Entra Complete" [level=3]:
      - button "Create admin users Admin groups are in Entra Complete"
    - button "Expand Create admin users"
    - heading "Access pass 2 PrivilegedAccounts membership required Error" [level=3]:
      - button "Access pass 2 PrivilegedAccounts membership required Error"
    - button "Expand Access pass 2"
    - heading "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [level=3]:
      - button "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready"
    - button "Expand Private Zeninstaller GA"
    - heading "PAW Image Gallery Not deployed Ready" [level=3]:
      - button "PAW Image Gallery Not deployed Ready"
    - button "Expand PAW Image Gallery"
    - heading "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [level=3]:
      - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked"
    - button "Expand PAW Golden Image"
    - heading "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [level=3]:
      - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked"
    - button "Expand PAW Azure Virtual Desktop"
    - heading "AWS App Registration Create the AWS console sign-in app Ready" [level=3]:
      - button "AWS App Registration Create the AWS console sign-in app Ready"
    - button "Expand AWS App Registration"
    - heading "AWS Single Sign-on Stack AWS App Registration (aws_sso_v2) Blocked" [level=3]:
      - button "AWS Single Sign-on Stack AWS App Registration (aws_sso_v2) Blocked"
    - button "Expand AWS Single Sign-on Stack"
    - heading "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [level=3]:
      - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready"
    - button "Expand Azure Subscription Budget GA"
    - heading "AWS CloudFront GA AWS App Registration (aws_sso_v2) Blocked" [level=3]:
      - button "AWS CloudFront GA AWS App Registration (aws_sso_v2) Blocked" [expanded]
    - button "Collapse AWS CloudFront GA" [expanded]
    - region "AWS CloudFront GA AWS App Registration (aws_sso_v2) Blocked":
      - paragraph: Builds and hosts the corporate login app in S3, then serves it through CloudFront with DNS and HTTPS. Lambda@Edge functions protect requests using Entra sign-in.
      - paragraph:
        - text: The following prerequisites are incomplete, or
        - button "click here to force unlock this card."
      - button "AWS App Registration (aws_sso_v2)"
      - button "AWS Single Sign-on Stack (aws_sso_stack_v2)"
- contentinfo:
  - button "View keyboard shortcuts"
  - paragraph: Terms of use coming soon.
  - link "Privacy policy":
    - /url: http://localhost:5173/Privacy_Policy
  - link "Support documentation":
    - /url: http://localhost:5173/
```

# Test source

```ts
  1   | /**
  2   |  * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
  3   |  * @license SPDX-License-Identifier: MIT
  4   |  */
  5   | 
  6   | import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
  7   | import JSZip from "jszip";
  8   | import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
  9   | import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
  10  | import { GITHUB_API_URL } from "../../testInit";
  11  | import { expandCard } from "../util/cardHelperV2.mts";
  12  | import { prepareInstallerCards } from "./InstallerCardsV2.mock.mts";
  13  | 
  14  | test("Happy path", async ({ page, context }, testInfo) => {
  15  |   await runHappyPath(page, context, testInfo);
  16  | });
  17  | 
  18  | test("Requires the AWS SSO stack before planning", async ({ page, context }, testInfo) => {
  19  |   const { card, unexpected, dispatches } = await prepare(page, context, false);
  20  |   await expect(page.locator("#card-title-aws_sso_stack_v2 .visually-hidden")).not.toHaveText("Complete");
> 21  |   await expect(card.getByRole("button", { name: /AWS Single Sign-on Stack 2/ })).toBeVisible();
      |                                                                                  ^ Error: expect(locator).toBeVisible() failed
  22  |   await expect(card.getByRole("region", { name: "Plan", exact: true })).toHaveCount(0);
  23  |   expect(dispatches).toEqual([]);
  24  |   expect(unexpected).toEqual([]);
  25  |   await expectSnapshot(page, card, testInfo, "aws-stack-required", getViewportName(testInfo));
  26  | });
  27  | 
  28  | async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  29  |   test.setTimeout(180_000);
  30  |   const { card, unexpected, dispatches, deployDispatches } = await prepare(page, context, true);
  31  |   const viewport = getViewportName(testInfo);
  32  |   const plan = card.getByRole("button", { name: "Get Updated Plan", exact: true });
  33  |   await expect(plan).toBeEnabled({ timeout: 60_000 });
  34  |   await expectSnapshot(page, card, testInfo, "start", viewport);
  35  |   await test.step("Request and review the CloudFront plan", async () => {
  36  |     await plan.click();
  37  |     await expect.poll(() => dispatches.length).toBe(1);
  38  |     expect(dispatches[0]).toEqual({ ref: "PROD", inputs: { github_env_name: "PROD", dir: "CloudFront" } });
  39  |     await expect(card.getByRole("button", { name: /Running\.\.\. 3m/ })).toBeVisible();
  40  |     await page.clock.fastForward(150_001);
  41  |     await expect(plan).toBeEnabled();
  42  |     await expect(card.getByText("aws_cloudfront_distribution.site", { exact: true })).toBeVisible();
  43  |     await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
  44  |     await expectSnapshot(page, card, testInfo, "planned", viewport);
  45  |   });
  46  |   await test.step("Deploy the planned CloudFront changes", async () => {
  47  |     await card.getByRole("button", { name: "Deploy", exact: true }).click();
  48  |     await expect.poll(() => deployDispatches.length).toBe(1);
  49  |     expect(deployDispatches[0]).toMatchObject({
  50  |       ref: "PROD",
  51  |       inputs: { github_env_name: "PROD", dir: "CloudFront", plan_run_id: "101" },
  52  |     });
  53  |     await page.clock.fastForward(150_001);
  54  |     await expect(page.locator("#card-title-stage_GA_CloudFront .visually-hidden")).toHaveText("Complete");
  55  |     await expect(card.getByText("Last Deploy", { exact: true })).toBeVisible();
  56  |     expect(unexpected).toEqual([]);
  57  |     await expectSnapshot(page, card, testInfo, "end", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  58  |   });
  59  | }
  60  | 
  61  | async function prepare(page: Page, context: BrowserContext, awsReady: boolean) {
  62  |   await page.clock.install();
  63  |   const prepared = await prepareInstallerCards(page, context, {
  64  |     awsReady,
  65  |     ...(awsReady ? { roleArn: "arn:aws:iam::123456789012:role/zeninstaller-github" } : {}),
  66  |   });
  67  |   const { unexpected } = prepared;
  68  |   const repo = "mock-installer-cards";
  69  |   const deployDispatches: unknown[] = [];
  70  |   let sessionId = "";
  71  |   await page.route(/\/terminal\/(?:register|negotiate|session\/[^/?]+)(?:\?.*)?$/, async (route) => {
  72  |     const request = route.request();
  73  |     const url = new URL(request.url());
  74  |     if (request.method() === "POST" && url.pathname.endsWith("/terminal/register")) {
  75  |       sessionId = request.postDataJSON().sessionId;
  76  |       return route.fulfill({ json: {} });
  77  |     }
  78  |     if (request.method() === "POST" && url.pathname.endsWith("/terminal/negotiate")) {
  79  |       expect(url.searchParams.get("session")).toBe(sessionId);
  80  |       return route.fulfill({ json: { url: "wss://mock.webpubsub.azure.com/client/hubs/terminal" } });
  81  |     }
  82  |     if (request.method() === "DELETE" && url.pathname.endsWith(`/terminal/session/${sessionId}`)) {
  83  |       return route.fulfill({ status: 204 });
  84  |     }
  85  |     return route.fallback();
  86  |   });
  87  |   const zip = await new JSZip()
  88  |     .file(
  89  |       "plan.json",
  90  |       JSON.stringify({
  91  |         resource_changes: [{ address: "aws_cloudfront_distribution.site", change: { actions: ["create"] } }],
  92  |       })
  93  |     )
  94  |     .generateAsync({ type: "nodebuffer" });
  95  |   const dispatches: unknown[] = [];
  96  |   await page.route(`${GITHUB_API_URL}/**`, async (route) => {
  97  |     const request = route.request();
  98  |     const url = new URL(request.url());
  99  |     const path = url.pathname;
  100 |     if (request.method() === "GET" && path.endsWith("/deployments")) {
  101 |       const task = url.searchParams.get("task");
  102 |       if (task !== "plan:CloudFront" && task !== "deploy:CloudFront") return route.fallback();
  103 |       const planned = dispatches.length && task === "plan:CloudFront";
  104 |       const deployed = deployDispatches.length && task === "deploy:CloudFront";
  105 |       return route.fulfill({
  106 |         json: deployed
  107 |           ? [
  108 |               {
  109 |                 created_at: "2099-01-02T00:00:00Z",
  110 |                 payload: {
  111 |                   deployStatus: "success",
  112 |                   deployRunId: "202",
  113 |                   deployPlanRunId: "101",
  114 |                   deployedAt: 1800000000,
  115 |                 },
  116 |               },
  117 |             ]
  118 |           : planned
  119 |             ? [
  120 |                 {
  121 |                   created_at: "2099-01-01T00:00:00Z",
```