# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureSubscriptionV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Desktop-light\Happy-path-before-save-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Desktop-light\Happy-path-end-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Desktop-light\Happy-path-persisted-after-reload-win32.png, writing actual.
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
          - heading "Refreshing latest state" [level=2] [ref=f1e27]
          - status [ref=f1e28]: Finalising refreshed state
        - progressbar "Refreshing latest state for" [ref=f1e29]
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
          - button "Repository & environment mock-user/mock-azure-subscription-desktop-light · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-azure-subscription-desktop-light · PROD" [ref=f1e53]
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
      - generic [ref=f1e73]:
        - generic [ref=f1e74] [cursor=pointer]:
          - heading [level=3] [ref=f1e75]:
            - button "Azure subscription Mock subscription Complete" [expanded] [ref=f1e76]:
              - generic [ref=f1e79]:
                - generic "Azure subscription" [ref=f1e80]
                - generic "Mock subscription" [ref=f1e81]
                - generic [ref=f1e82]: Complete
          - generic [ref=f1e83]:
            - link "Open Azure subscription (opens in new tab)" [ref=f1e85]:
              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/overview
              - generic [ref=f1e86]: Open Azure subscription
            - button "Collapse Azure subscription" [expanded] [active] [ref=f1e90]
        - region "Azure subscription Mock subscription Complete" [ref=f1e96]:
          - generic [ref=f1e97]:
            - paragraph [ref=f1e98]: Pick the subscription to deploy into. This is where the resource group, storage account and DNS zone will be created, and it's saved to GitHub so the pipeline uses the same target.
            - generic [ref=f1e99]:
              - paragraph [ref=f1e100]: "Tenant: 00000000-0000-0000-0000-000000000001"
              - link "Change on Azure login →" [ref=f1e101] [cursor=pointer]:
                - /url: "#card-azure_login_v2"
            - generic [ref=f1e102]:
              - generic [ref=f1e103]:
                - generic [ref=f1e104]: Subscription
                - button "Refresh subscriptions" [ref=f1e105] [cursor=pointer]
              - generic "Subscription" [ref=f1e106]:
                - combobox [ref=f1e107] [cursor=pointer]:
                  - paragraph [ref=f1e108]: Mock subscription
                - textbox [aria-hidden]: mock-subscription
                - group [aria-hidden]
            - generic [ref=f1e109]:
              - generic [ref=f1e110]:
                - generic [ref=f1e111]: Saved to GitHub
                - button "Refresh" [ref=f1e114] [cursor=pointer]
              - generic [ref=f1e119]:
                - generic [ref=f1e121]:
                  - generic [ref=f1e122]: AZURE_TENANT_ID
                  - generic [ref=f1e125]:
                    - textbox "AZURE_TENANT_ID" [ref=f1e126]:
                      - /placeholder: not set
                      - text: 00000000-0000-0000-0000-000000000001
                    - button "Clear AZURE_TENANT_ID" [ref=f1e128] [cursor=pointer]
                    - group [aria-hidden]
                - generic [ref=f1e132]:
                  - generic [ref=f1e133]: AZURE_SUBSCRIPTION_ID
                  - generic [ref=f1e136]:
                    - textbox "AZURE_SUBSCRIPTION_ID" [ref=f1e137]:
                      - /placeholder: not set
                      - text: mock-subscription
                    - button "Clear AZURE_SUBSCRIPTION_ID" [ref=f1e139] [cursor=pointer]
                    - group [aria-hidden]
              - generic [ref=f1e142]:
                - generic [ref=f1e143]:
                  - button "Save variables" [disabled]
                - link "Manage on GitHub (opens in new tab)" [ref=f1e144] [cursor=pointer]:
                  - /url: https://github.com/mock-user/mock-azure-subscription-desktop-light/settings/environments/1001/edit
                  - generic [ref=f1e145]: Manage on GitHub
      - generic [ref=f1e150] [cursor=pointer]:
        - heading [level=3] [ref=f1e151]:
          - button "GitHub Azure App Registration Missing Azure permissions to continue Ready" [ref=f1e152]:
            - generic [ref=f1e155]:
              - generic "GitHub Azure App Registration" [ref=f1e156]
              - generic "Missing Azure permissions to continue" [ref=f1e157]
              - generic [ref=f1e158]: Ready
        - button "Expand GitHub Azure App Registration" [ref=f1e160]
      - generic [ref=f1e164] [cursor=pointer]:
        - heading [level=3] [ref=f1e165]:
          - button "Private Zeninstaller environment GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e166]:
            - generic [ref=f1e169]:
              - generic "Private Zeninstaller environment" [ref=f1e170]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e171]
              - generic [ref=f1e172]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f1e174]
      - generic [ref=f1e178] [cursor=pointer]:
        - heading [level=3] [ref=f1e179]:
          - button "Verify DNS domain GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e180]:
            - generic [ref=f1e183]:
              - generic "Verify DNS domain" [ref=f1e184]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e185]
              - generic [ref=f1e186]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e188]
      - generic [ref=f1e191]:
        - generic [ref=f1e192] [cursor=pointer]:
          - heading [level=3] [ref=f1e193]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=f1e194]:
              - generic [ref=f1e197]:
                - generic "Create admin users" [ref=f1e198]
                - generic "3 of 3 groups missing" [ref=f1e199]
                - generic [ref=f1e200]: Ready
          - button "Expand Create admin users" [ref=f1e202]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e206] [cursor=pointer]:
        - heading [level=3] [ref=f1e207]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e208]:
            - generic [ref=f1e211]:
              - generic "Access pass 2" [ref=f1e212]
              - generic "Could not verify user access" [ref=f1e213]
              - generic [ref=f1e214]: Error
        - button "Expand Access pass 2" [ref=f1e216]
      - generic [ref=f1e220] [cursor=pointer]:
        - heading [level=3] [ref=f1e221]:
          - button "Private Zeninstaller GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e222]:
            - generic [ref=f1e225]:
              - generic "Private Zeninstaller GA" [ref=f1e226]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e227]
              - generic [ref=f1e228]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e230]
      - generic [ref=f1e234] [cursor=pointer]:
        - heading [level=3] [ref=f1e235]:
          - button "PAW Image Gallery GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e236]:
            - generic [ref=f1e239]:
              - generic "PAW Image Gallery" [ref=f1e240]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e241]
              - generic [ref=f1e242]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e244]
      - generic [ref=f1e248] [cursor=pointer]:
        - heading [level=3] [ref=f1e249]:
          - button "PAW Golden Image GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e250]:
            - generic [ref=f1e253]:
              - generic "PAW Golden Image" [ref=f1e254]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e255]
              - generic [ref=f1e256]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e258]
      - generic [ref=f1e262] [cursor=pointer]:
        - heading [level=3] [ref=f1e263]:
          - button "PAW Azure Virtual Desktop GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e264]:
            - generic [ref=f1e267]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e268]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e269]
              - generic [ref=f1e270]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e272]
      - generic [ref=f1e276] [cursor=pointer]:
        - heading [level=3] [ref=f1e277]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=f1e278]:
            - generic [ref=f1e281]:
              - generic "AWS App Registration" [ref=f1e282]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e283]
              - generic [ref=f1e284]: Blocked
        - button "Expand AWS App Registration" [ref=f1e286]
      - generic [ref=f1e290] [cursor=pointer]:
        - heading [level=3] [ref=f1e291]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=f1e292]:
            - generic [ref=f1e295]:
              - generic "AWS Single Sign-on Stack" [ref=f1e296]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e297]
              - generic [ref=f1e298]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e300]
      - generic [ref=f1e304] [cursor=pointer]:
        - heading [level=3] [ref=f1e305]:
          - button "Azure Subscription Budget GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e306]:
            - generic [ref=f1e309]:
              - generic "Azure Subscription Budget GA" [ref=f1e310]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e311]
              - generic [ref=f1e312]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e314]
      - generic [ref=f1e318] [cursor=pointer]:
        - heading [level=3] [ref=f1e319]:
          - button "AWS CloudFront GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=f1e320]:
            - generic [ref=f1e323]:
              - generic "AWS CloudFront GA" [ref=f1e324]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=f1e325]
              - generic [ref=f1e326]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e328]
  - contentinfo [ref=f1e331]:
    - generic [ref=f1e333]:
      - button "View keyboard shortcuts" [ref=f1e335] [cursor=pointer]
      - paragraph [ref=f1e337]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e339] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e341] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Desktop-light\Happy-path-persisted-after-reload-win32.png, writing actual.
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