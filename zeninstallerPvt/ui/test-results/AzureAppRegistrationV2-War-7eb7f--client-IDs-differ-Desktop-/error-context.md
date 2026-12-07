# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureAppRegistrationV2.spec.mts >> Warns when the two saved client IDs differ [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\client-id-mismatch-win32.png, writing actual.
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
          - heading "Refreshing latest state" [level=2] [ref=e27]
          - status [ref=e28]: Finalising refreshed state
        - progressbar "Refreshing latest state for" [ref=e29]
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
          - button "Repository & environment mock-user/mock-app-client-id-mismatch-desktop · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-app-client-id-mismatch-desktop · PROD" [ref=e53]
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
      - generic [ref=e74] [cursor=pointer]:
        - heading [level=3] [ref=e75]:
          - button "Azure subscription Mock subscription Complete" [ref=e76]:
            - generic [ref=e79]:
              - generic "Azure subscription" [ref=e80]
              - generic "Mock subscription" [ref=e81]
              - generic [ref=e82]: Complete
        - button "Expand Azure subscription" [ref=e84]
      - generic [ref=e87]:
        - generic [ref=e88] [cursor=pointer]:
          - heading [level=3] [ref=e89]:
            - button "GitHub Azure App Registration Not found in the selected tenant — recreate it Ready" [expanded] [ref=e90]:
              - generic [ref=e93]:
                - generic "GitHub Azure App Registration" [ref=e94]
                - generic "Not found in the selected tenant — recreate it" [ref=e95]
                - generic [ref=e96]: Ready
          - generic [ref=e97]:
            - link "Open app registration in Azure (opens in new tab)" [ref=e99]:
              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/mock-app-id
              - generic [ref=e100]: Open app registration in Azure
            - button "Collapse GitHub Azure App Registration" [expanded] [active] [ref=e104]
        - region "GitHub Azure App Registration Not found in the selected tenant — recreate it Ready" [ref=e110]:
          - generic [ref=e111]:
            - paragraph [ref=e112]: Creates a Microsoft Entra app for GitHub Actions to use when previewing Azure changes with Terraform. The app can view resources in the selected subscription, but it can’t change them. ZenInstaller saves its ID in two settings for the selected GitHub environment. Use the remote terminal to apply changes.
            - generic [ref=e113]:
              - button "Collapse prerequisites" [expanded] [ref=e114] [cursor=pointer]:
                - paragraph [ref=e116]: hide prerequisites
              - region "Prerequisites" [ref=e123]:
                - generic [ref=e125]:
                  - generic [ref=e126]: App registration name
                  - generic [ref=e128]:
                    - textbox "App registration name" [ref=e129]: zeninstaller-github
                    - group [aria-hidden]
            - button "Create app registration" [ref=e132] [cursor=pointer]
            - generic [ref=e133]:
              - button "Collapse results" [expanded] [ref=e134] [cursor=pointer]:
                - paragraph [ref=e136]: hide results
              - region "Results" [ref=e143]:
                - generic [ref=e144]:
                  - status [ref=e145]:
                    - paragraph [ref=e149]: This app registration doesn't exist in the selected tenant — create a new one.
                  - status [ref=e150]:
                    - paragraph [ref=e154]: AZURE_PLAN_CLIENT_ID doesn't match AZURE_CLIENT_ID — re-run to bring it back in sync.
                  - generic [ref=e155]:
                    - generic [ref=e156]:
                      - generic [ref=e157]: Saved to GitHub
                      - button "Refresh" [ref=e160] [cursor=pointer]
                    - generic [ref=e165]:
                      - generic [ref=e167]:
                        - generic [ref=e168]: AZURE_CLIENT_ID
                        - generic [ref=e171]:
                          - textbox "AZURE_CLIENT_ID" [invalid] [ref=e172]:
                            - /placeholder: not set
                            - text: mock-app-id
                          - button "Clear AZURE_CLIENT_ID" [ref=e174] [cursor=pointer]
                          - group [aria-hidden]
                        - alert "Not found in the selected tenant" [ref=e177]
                      - generic [ref=e181]:
                        - generic [ref=e182]: AZURE_PLAN_CLIENT_ID
                        - generic [ref=e185]:
                          - textbox "AZURE_PLAN_CLIENT_ID" [invalid] [ref=e186]:
                            - /placeholder: not set
                            - text: different-client-id
                          - button "Clear AZURE_PLAN_CLIENT_ID" [ref=e188] [cursor=pointer]
                          - group [aria-hidden]
                        - alert "Not found in the selected tenant" [ref=e191]
                    - generic [ref=e194]:
                      - generic [ref=e195]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=e196] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-app-client-id-mismatch-desktop/settings/environments/1001/edit
                        - generic [ref=e197]: Manage on GitHub
      - generic [ref=e202] [cursor=pointer]:
        - heading [level=3] [ref=e203]:
          - button "Private Zeninstaller environment GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e204]:
            - generic [ref=e207]:
              - generic "Private Zeninstaller environment" [ref=e208]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e209]
              - generic [ref=e210]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e212]
      - generic [ref=e216] [cursor=pointer]:
        - heading [level=3] [ref=e217]:
          - button "Verify DNS domain GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e218]:
            - generic [ref=e221]:
              - generic "Verify DNS domain" [ref=e222]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e223]
              - generic [ref=e224]: Blocked
        - button "Expand Verify DNS domain" [ref=e226]
      - generic [ref=e229]:
        - generic [ref=e230] [cursor=pointer]:
          - heading [level=3] [ref=e231]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e232]:
              - generic [ref=e235]:
                - generic "Create admin users" [ref=e236]
                - generic "3 of 3 groups missing" [ref=e237]
                - generic [ref=e238]: Ready
          - button "Expand Create admin users" [ref=e240]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e244] [cursor=pointer]:
        - heading [level=3] [ref=e245]:
          - button "Access pass 2 Could not verify user access Error" [ref=e246]:
            - generic [ref=e249]:
              - generic "Access pass 2" [ref=e250]
              - generic "Could not verify user access" [ref=e251]
              - generic [ref=e252]: Error
        - button "Expand Access pass 2" [ref=e254]
      - generic [ref=e258] [cursor=pointer]:
        - heading [level=3] [ref=e259]:
          - button "Private Zeninstaller GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e260]:
            - generic [ref=e263]:
              - generic "Private Zeninstaller GA" [ref=e264]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e265]
              - generic [ref=e266]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e268]
      - generic [ref=e272] [cursor=pointer]:
        - heading [level=3] [ref=e273]:
          - button "PAW Image Gallery GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e274]:
            - generic [ref=e277]:
              - generic "PAW Image Gallery" [ref=e278]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e279]
              - generic [ref=e280]: Blocked
        - button "Expand PAW Image Gallery" [ref=e282]
      - generic [ref=e286] [cursor=pointer]:
        - heading [level=3] [ref=e287]:
          - button "PAW Golden Image GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e288]:
            - generic [ref=e291]:
              - generic "PAW Golden Image" [ref=e292]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e293]
              - generic [ref=e294]: Blocked
        - button "Expand PAW Golden Image" [ref=e296]
      - generic [ref=e300] [cursor=pointer]:
        - heading [level=3] [ref=e301]:
          - button "PAW Azure Virtual Desktop GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e302]:
            - generic [ref=e305]:
              - generic "PAW Azure Virtual Desktop" [ref=e306]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e307]
              - generic [ref=e308]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e310]
      - generic [ref=e314] [cursor=pointer]:
        - heading [level=3] [ref=e315]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e316]:
            - generic [ref=e319]:
              - generic "AWS App Registration" [ref=e320]
              - generic "Create admin users (create_admin_users_v2)" [ref=e321]
              - generic [ref=e322]: Blocked
        - button "Expand AWS App Registration" [ref=e324]
      - generic [ref=e328] [cursor=pointer]:
        - heading [level=3] [ref=e329]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e330]:
            - generic [ref=e333]:
              - generic "AWS Single Sign-on Stack" [ref=e334]
              - generic "Create admin users (create_admin_users_v2)" [ref=e335]
              - generic [ref=e336]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e338]
      - generic [ref=e342] [cursor=pointer]:
        - heading [level=3] [ref=e343]:
          - button "Azure Subscription Budget GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e344]:
            - generic [ref=e347]:
              - generic "Azure Subscription Budget GA" [ref=e348]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e349]
              - generic [ref=e350]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e352]
      - generic [ref=e356] [cursor=pointer]:
        - heading [level=3] [ref=e357]:
          - button "AWS CloudFront GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e358]:
            - generic [ref=e361]:
              - generic "AWS CloudFront GA" [ref=e362]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e363]
              - generic [ref=e364]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e366]
  - contentinfo [ref=e369]:
    - generic [ref=e371]:
      - button "View keyboard shortcuts" [ref=e373] [cursor=pointer]
      - paragraph [ref=e375]: Terms of use coming soon.
      - link "Privacy policy" [ref=e377] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e379] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\client-id-mismatch-win32.png, writing actual.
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