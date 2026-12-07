# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureSubscriptionV2.spec.mts >> Removing existing variables [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Desktop\edge-case-both-variables-removed-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - link "Skip to main content" [ref=e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=e6]:
    - generic [aria-hidden] [ref=e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=e8]
    - 'generic "Color scheme: Dark. Switch to system mode." [ref=e10]':
      - 'button "Color scheme: Dark. Switch to system mode." [ref=e11] [cursor=pointer]'
  - main [ref=e14]:
    - generic [ref=e15]:
      - paragraph [ref=e16]: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
      - list [ref=e17]:
        - listitem [ref=e18]: A personal email address.
        - listitem [ref=e19]: A GitHub account with permission to create a repository in the account or organisation that will own it.
        - listitem [ref=e20]:
          - text: An organisation name and domain. You can register the domain with
          - link "GoDaddy (opens in new tab)" [ref=e21] [cursor=pointer]:
            - /url: https://www.godaddy.com/
            - text: GoDaddy
          - text: or another provider.
      - paragraph [ref=e22]: Complete the cards below in any order; each shows what it needs before it can run.
    - region "Deployment setup progress" [ref=e24]:
      - generic [ref=e25]:
        - generic [ref=e26]:
          - heading "Deployment setup progress" [level=2] [ref=e27]
          - 'button "Next step: Choose Azure subscription 2" [ref=e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=e29]
      - generic [ref=e32] [cursor=pointer]:
        - heading [level=3] [ref=e33]:
          - button "GitHub Login Signed in as mock-user Complete" [ref=e34]:
            - generic [ref=e37]:
              - generic "GitHub Login" [ref=e38]
              - generic "Signed in as mock-user" [ref=e39]
              - generic [ref=e40]: Complete
        - button "Expand GitHub Login" [ref=e42]
      - generic [ref=e46] [cursor=pointer]:
        - heading [level=3] [ref=e47]:
          - button "Repository & environment mock-user/mock-remove-all-desktop · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-remove-all-desktop · PROD" [ref=e53]
              - generic [ref=e54]: Complete
        - button "Expand Repository & environment" [ref=e56]
      - generic [ref=e60] [cursor=pointer]:
        - heading [level=3] [ref=e61]:
          - button "Azure Login mock-user@example.com · Mock tenant Complete" [ref=e62]:
            - generic [ref=e65]:
              - generic "Azure Login" [ref=e66]
              - generic "mock-user@example.com · Mock tenant" [ref=e67]
              - generic [ref=e68]: Complete
        - button "Expand Azure Login" [ref=e70]
      - generic [ref=e73]:
        - generic [ref=e74] [cursor=pointer]:
          - heading [level=3] [ref=e75]:
            - button "Azure subscription Doesn't match what's saved to GitHub Commit" [expanded] [ref=e76]:
              - generic [ref=e79]:
                - generic "Azure subscription" [ref=e80]
                - generic "Doesn't match what's saved to GitHub" [ref=e81]
                - generic [ref=e82]: Commit
          - generic [ref=e83]:
            - link "Open Azure subscription (opens in new tab)" [ref=e85]:
              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/overview
              - generic [ref=e86]: Open Azure subscription
            - button "Collapse Azure subscription" [expanded] [ref=e90]
        - region "Azure subscription Doesn't match what's saved to GitHub Commit" [ref=e96]:
          - generic [ref=e97]:
            - paragraph [ref=e98]: Pick the subscription to deploy into. This is where the resource group, storage account and DNS zone will be created, and it's saved to GitHub so the pipeline uses the same target.
            - generic [ref=e99]:
              - paragraph [ref=e100]: "Tenant: 00000000-0000-0000-0000-000000000001"
              - link "Change on Azure login →" [ref=e101] [cursor=pointer]:
                - /url: "#card-azure_login_v2"
            - generic [ref=e102]:
              - generic [ref=e103]:
                - generic [ref=e104]: Subscription
                - button "Refresh subscriptions" [ref=e105] [cursor=pointer]
              - generic "Subscription" [ref=e106]:
                - combobox [ref=e107] [cursor=pointer]:
                  - paragraph [ref=e108]: Mock subscription
                - textbox [aria-hidden]: mock-subscription
                - group [aria-hidden]
            - generic [ref=e109]:
              - generic [ref=e110]:
                - generic [ref=e111]:
                  - generic [ref=e112]: Saved to GitHub
                  - status [ref=e113]:
                    - paragraph [ref=e116]: 2 not configured
                - button "Refresh" [ref=e118] [cursor=pointer]
              - generic [ref=e123]:
                - generic [ref=e125]:
                  - generic [ref=e126]: AZURE_TENANT_ID
                  - generic [ref=e129]:
                    - textbox "AZURE_TENANT_ID" [ref=e130]:
                      - /placeholder: not set
                    - group [aria-hidden]
                  - status [ref=e131]: just updated
                - generic [ref=e133]:
                  - generic [ref=e134]: AZURE_SUBSCRIPTION_ID
                  - generic [ref=e137]:
                    - textbox "AZURE_SUBSCRIPTION_ID" [ref=e138]:
                      - /placeholder: not set
                    - group [aria-hidden]
                  - status [ref=e139]: just updated
              - generic [ref=e140]:
                - generic [ref=e141]:
                  - button "Save variables" [disabled]
                  - status [ref=e142]:
                    - paragraph [ref=e146]: Doesn't match what's saved to GitHub — pick the subscription again, then save.
                - link "Manage on GitHub (opens in new tab)" [ref=e147] [cursor=pointer]:
                  - /url: https://github.com/mock-user/mock-remove-all-desktop/settings/environments/1001/edit
                  - generic [ref=e148]: Manage on GitHub
      - generic [ref=e153] [cursor=pointer]:
        - heading [level=3] [ref=e154]:
          - button "GitHub Azure App Registration Azure subscription (azure_subscription_v2) Blocked" [ref=e155]:
            - generic [ref=e158]:
              - generic "GitHub Azure App Registration" [ref=e159]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e160]
              - generic [ref=e161]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e163]
      - generic [ref=e167] [cursor=pointer]:
        - heading [level=3] [ref=e168]:
          - button "Private Zeninstaller environment Azure subscription (azure_subscription_v2) Blocked" [ref=e169]:
            - generic [ref=e172]:
              - generic "Private Zeninstaller environment" [ref=e173]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e174]
              - generic [ref=e175]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e177]
      - generic [ref=e181] [cursor=pointer]:
        - heading [level=3] [ref=e182]:
          - button "Verify DNS domain Azure subscription (azure_subscription_v2) Blocked" [ref=e183]:
            - generic [ref=e186]:
              - generic "Verify DNS domain" [ref=e187]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e188]
              - generic [ref=e189]: Blocked
        - button "Expand Verify DNS domain" [ref=e191]
      - generic [ref=e195] [cursor=pointer]:
        - heading [level=3] [ref=e196]:
          - button "Create admin users Azure subscription (azure_subscription_v2) Blocked" [ref=e197]:
            - generic [ref=e200]:
              - generic "Create admin users" [ref=e201]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e202]
              - generic [ref=e203]: Blocked
        - button "Expand Create admin users" [ref=e205]
      - generic [ref=e209] [cursor=pointer]:
        - heading [level=3] [ref=e210]:
          - button "Access pass 2 Could not verify user access Error" [ref=e211]:
            - generic [ref=e214]:
              - generic "Access pass 2" [ref=e215]
              - generic "Could not verify user access" [ref=e216]
              - generic [ref=e217]: Error
        - button "Expand Access pass 2" [ref=e219]
      - generic [ref=e223] [cursor=pointer]:
        - heading [level=3] [ref=e224]:
          - button "Private Zeninstaller GA Azure subscription (azure_subscription_v2) Blocked" [ref=e225]:
            - generic [ref=e228]:
              - generic "Private Zeninstaller GA" [ref=e229]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e230]
              - generic [ref=e231]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e233]
      - generic [ref=e237] [cursor=pointer]:
        - heading [level=3] [ref=e238]:
          - button "PAW Image Gallery Azure subscription (azure_subscription_v2) Blocked" [ref=e239]:
            - generic [ref=e242]:
              - generic "PAW Image Gallery" [ref=e243]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e244]
              - generic [ref=e245]: Blocked
        - button "Expand PAW Image Gallery" [ref=e247]
      - generic [ref=e251] [cursor=pointer]:
        - heading [level=3] [ref=e252]:
          - button "PAW Golden Image Azure subscription (azure_subscription_v2) Blocked" [ref=e253]:
            - generic [ref=e256]:
              - generic "PAW Golden Image" [ref=e257]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e258]
              - generic [ref=e259]: Blocked
        - button "Expand PAW Golden Image" [ref=e261]
      - generic [ref=e265] [cursor=pointer]:
        - heading [level=3] [ref=e266]:
          - button "PAW Azure Virtual Desktop Azure subscription (azure_subscription_v2) Blocked" [ref=e267]:
            - generic [ref=e270]:
              - generic "PAW Azure Virtual Desktop" [ref=e271]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e272]
              - generic [ref=e273]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e275]
      - generic [ref=e279] [cursor=pointer]:
        - heading [level=3] [ref=e280]:
          - button "AWS App Registration Azure subscription (azure_subscription_v2) Blocked" [ref=e281]:
            - generic [ref=e284]:
              - generic "AWS App Registration" [ref=e285]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e286]
              - generic [ref=e287]: Blocked
        - button "Expand AWS App Registration" [ref=e289]
      - generic [ref=e293] [cursor=pointer]:
        - heading [level=3] [ref=e294]:
          - button "AWS Single Sign-on Stack Azure subscription (azure_subscription_v2) Blocked" [ref=e295]:
            - generic [ref=e298]:
              - generic "AWS Single Sign-on Stack" [ref=e299]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e300]
              - generic [ref=e301]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e303]
      - generic [ref=e307] [cursor=pointer]:
        - heading [level=3] [ref=e308]:
          - button "Azure Subscription Budget GA Azure subscription (azure_subscription_v2) Blocked" [ref=e309]:
            - generic [ref=e312]:
              - generic "Azure Subscription Budget GA" [ref=e313]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e314]
              - generic [ref=e315]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e317]
      - generic [ref=e321] [cursor=pointer]:
        - heading [level=3] [ref=e322]:
          - button "AWS CloudFront GA Azure subscription (azure_subscription_v2) Blocked" [ref=e323]:
            - generic [ref=e326]:
              - generic "AWS CloudFront GA" [ref=e327]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e328]
              - generic [ref=e329]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e331]
  - contentinfo [ref=e334]:
    - generic [ref=e336]:
      - button "View keyboard shortcuts" [ref=e338] [cursor=pointer]
      - paragraph [ref=e340]: Terms of use coming soon.
      - link "Privacy policy" [ref=e342] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e344] [cursor=pointer]:
        - /url: http://localhost:5173/
```

# Test source

```ts
  1   | /**
  2   |  * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
  3   |  * @license SPDX-License-Identifier: MIT
  4   |  */
  5   | 
  6   | import { expect, type Locator, type Page, type Route, type TestInfo } from "@playwright/test";
  7   | import path from "node:path";
  8   | 
  9   | // printing debug and API info when running test
  10  | const isDebugEnabled = process.env.DEBUG?.includes("pw:api") || process.env.NODE_ENV === "development";
  11  | const sourceFileByTestInfo = new WeakMap<TestInfo, string>();
  12  | 
  13  | export function registerTestSourceFile(testInfo: TestInfo, sourceFile: string): void {
  14  |   sourceFileByTestInfo.set(testInfo, sourceFile);
  15  | }
  16  | 
  17  | export type PageSnapshotOptions = {
  18  |   userId: string;
  19  |   viewportName: string;
  20  |   testFolder?: string;
  21  |   mask?: Locator[];
  22  |   stabilizeAuth?: boolean;
  23  | };
  24  | 
  25  | // Returns sensitive identity fields contained by the supplied page or locator.
  26  | export function sensitiveTextMasks(root: Page | Locator): Locator[] {
  27  |   return [root.locator('[data-sensitive="true"]')]; //TODO: filter out items not visible on UI
  28  | }
  29  | 
  30  | // Normalizes arbitrary strings into stable snapshot path segments.
  31  | export function safePathSegment(value: string): string {
  32  |   const safeValue = value
  33  |     .trim()
  34  |     .replace(/[^a-zA-Z0-9._-]+/g, "-")
  35  |     .replace(/^[-_.]+|[-_.]+$/g, "");
  36  |   return safeValue || "unnamed";
  37  | }
  38  | 
  39  | function snapshotPath(testInfo: TestInfo, viewportName: string, fileSubstring: string): string[] {
  40  |   const testName = safePathSegment(testInfo.title.replace(/\s+\[[^\]]+\]$/, ""));
  41  |   let snapshotName = safePathSegment(`${fileSubstring}.png`);
  42  |   if (testName.toLowerCase() == "happy-path") {
  43  |     snapshotName = safePathSegment(`${testName}-${fileSubstring}.png`);
  44  |   }
  45  |   const sourceFile = sourceFileByTestInfo.get(testInfo) ?? testInfo.file;
  46  |   const relativeTestPath = path.relative(testInfo.project.testDir, sourceFile);
  47  |   const testPathSegments = relativeTestPath.split(path.sep).map((segment) => safePathSegment(segment));
  48  |   const testFile = testPathSegments.pop()?.replace(/\.spec\.(?:m?[jt]sx?)$/, "") ?? "unnamed";
  49  |   const snapshotRootEnd = Math.max(1, testPathSegments.length - 1);
  50  | 
  51  |   return [
  52  |     ...testPathSegments.slice(0, snapshotRootEnd),
  53  |     "snapshots",
  54  |     ...testPathSegments.slice(snapshotRootEnd),
  55  |     safePathSegment(testFile),
  56  |     safePathSegment(viewportName),
  57  |     safePathSegment(snapshotName.endsWith(".png") ? snapshotName : safePathSegment(`${snapshotName}.png`)),
  58  |   ];
  59  | }
  60  | 
  61  | // takes snapshot of a specific card element, rather than the whole page
  62  | export async function expectSnapshot(page: Page, locator: Locator, testInfo: TestInfo, snapshotName: string, viewportName: string, options: Pick<PageSnapshotOptions, "mask"> = {},): Promise<void> {
  63  |   await expect(locator).toBeVisible();
  64  |   if (testInfo.project.ignoreSnapshots) return;
  65  | 
  66  |   const relativeSnapshotPath = snapshotPath(testInfo, viewportName, snapshotName);
  67  |   const originalStyle = await locator.evaluate((element) => element.getAttribute("style"));
  68  |   const screenshotStyle = await page.addStyleTag({
  69  |     content: "html { scrollbar-width: none !important; } html::-webkit-scrollbar { display: none !important; }",
  70  |   });
  71  | 
  72  |   try {
  73  |     await locator.evaluate((element) => {
  74  |       const cardElement = element as HTMLElement;
  75  |       cardElement.style.position = "fixed";
  76  |       cardElement.style.inset = "0";
  77  |       cardElement.style.width = "100vw";
  78  |       cardElement.style.height = "auto";
  79  |       cardElement.style.maxWidth = "100vw";
  80  |       cardElement.style.maxHeight = "none";
  81  |       cardElement.style.overflow = "visible";
  82  |       cardElement.style.zIndex = "2147483647";
  83  |       cardElement.style.borderRadius = "0";
  84  |     });
  85  | 
> 86  |     await expect(locator).toHaveScreenshot(relativeSnapshotPath, {
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Desktop\edge-case-both-variables-removed-win32.png, writing actual.
  87  |       animations: "disabled",
  88  |       caret: "hide",
  89  |       maxDiffPixelRatio: 0.02,
  90  |       mask: [...sensitiveTextMasks(locator), ...(options.mask ?? [])],
  91  |       maskColor: "rgb(0, 0, 0)",
  92  |     });
  93  |   } finally {
  94  |     await screenshotStyle.evaluate((element) => element.parentNode?.removeChild(element));
  95  |     await locator.evaluate((element, style) => {
  96  |       if (style === null) {
  97  |         element.removeAttribute("style");
  98  |       } else {
  99  |         element.setAttribute("style", style);
  100 |       }
  101 |     }, originalStyle);
  102 |   }
  103 | }
  104 | 
  105 | export async function logMockAPI(page: Page, route: Route, status: number, body: unknown) {
  106 |   const message = `Mock Route Method : ${route.request().method()} , URL : ${route.request().url()} | Fulfilled with ${status} | Body: ${body}`;
  107 |   if (isDebugEnabled) {
  108 |     console.log(message);
  109 |   }
  110 | }
  111 | 
  112 | export async function expectVisibleWithin(locator: Locator, label: string, timeoutMs = 500) {
  113 |   const start = performance.now();
  114 |   try {
  115 |     await expect(locator).toBeVisible({ timeout: timeoutMs });
  116 |   } finally {
  117 |     const elapsedMs = performance.now() - start;
  118 |     console.log(`${label} visible in ${elapsedMs.toFixed(1)}ms (timeout ${timeoutMs}ms)`);
  119 |   }
  120 | }
  121 | 
  122 | export async function waitForLocatorContentLoaded(locator: Locator, emptyPlaceholder = "No options", label: string, timeoutMs = 500) {
  123 |   await expect.poll(
  124 |       async () => {const texts = (await locator.allTextContents()).map((value) => value.trim()).filter(Boolean);
  125 |         if (!texts.length) { return false; }
  126 |         if (texts.length === 1 && texts[0] === emptyPlaceholder) {
  127 |           return false;
  128 |         }
  129 |         return true;
  130 |       },
  131 |       { timeout: timeoutMs, message: `${label} content did not load` }
  132 |     )
  133 |     .toBeTruthy();
  134 | }
  135 | 
```