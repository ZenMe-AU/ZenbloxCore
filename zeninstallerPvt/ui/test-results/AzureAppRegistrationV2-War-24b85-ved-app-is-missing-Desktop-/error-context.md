# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureAppRegistrationV2.spec.mts >> Warns when saved app is missing [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\saved-app-missing-win32.png, writing actual.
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
          - button "Repository & environment mock-user/mock-app-missing-sp-desktop · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-app-missing-sp-desktop · PROD" [ref=e53]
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
                  - generic [ref=e150]:
                    - generic [ref=e151]:
                      - generic [ref=e152]: Saved to GitHub
                      - button "Refresh" [ref=e155] [cursor=pointer]
                    - generic [ref=e160]:
                      - generic [ref=e162]:
                        - generic [ref=e163]: AZURE_CLIENT_ID
                        - generic [ref=e166]:
                          - textbox "AZURE_CLIENT_ID" [invalid] [ref=e167]:
                            - /placeholder: not set
                            - text: mock-app-id
                          - button "Clear AZURE_CLIENT_ID" [ref=e169] [cursor=pointer]
                          - group [aria-hidden]
                        - alert "Not found in the selected tenant" [ref=e172]
                      - generic [ref=e176]:
                        - generic [ref=e177]: AZURE_PLAN_CLIENT_ID
                        - generic [ref=e180]:
                          - textbox "AZURE_PLAN_CLIENT_ID" [invalid] [ref=e181]:
                            - /placeholder: not set
                            - text: mock-app-id
                          - button "Clear AZURE_PLAN_CLIENT_ID" [ref=e183] [cursor=pointer]
                          - group [aria-hidden]
                        - alert "Not found in the selected tenant" [ref=e186]
                    - generic [ref=e189]:
                      - generic [ref=e190]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=e191] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-app-missing-sp-desktop/settings/environments/1001/edit
                        - generic [ref=e192]: Manage on GitHub
      - generic [ref=e197] [cursor=pointer]:
        - heading [level=3] [ref=e198]:
          - button "Private Zeninstaller environment GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e199]:
            - generic [ref=e202]:
              - generic "Private Zeninstaller environment" [ref=e203]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e204]
              - generic [ref=e205]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e207]
      - generic [ref=e211] [cursor=pointer]:
        - heading [level=3] [ref=e212]:
          - button "Verify DNS domain GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e213]:
            - generic [ref=e216]:
              - generic "Verify DNS domain" [ref=e217]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e218]
              - generic [ref=e219]: Blocked
        - button "Expand Verify DNS domain" [ref=e221]
      - generic [ref=e224]:
        - generic [ref=e225] [cursor=pointer]:
          - heading [level=3] [ref=e226]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e227]:
              - generic [ref=e230]:
                - generic "Create admin users" [ref=e231]
                - generic "3 of 3 groups missing" [ref=e232]
                - generic [ref=e233]: Ready
          - button "Expand Create admin users" [ref=e235]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e239] [cursor=pointer]:
        - heading [level=3] [ref=e240]:
          - button "Access pass 2 Could not verify user access Error" [ref=e241]:
            - generic [ref=e244]:
              - generic "Access pass 2" [ref=e245]
              - generic "Could not verify user access" [ref=e246]
              - generic [ref=e247]: Error
        - button "Expand Access pass 2" [ref=e249]
      - generic [ref=e253] [cursor=pointer]:
        - heading [level=3] [ref=e254]:
          - button "Private Zeninstaller GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e255]:
            - generic [ref=e258]:
              - generic "Private Zeninstaller GA" [ref=e259]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e260]
              - generic [ref=e261]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e263]
      - generic [ref=e267] [cursor=pointer]:
        - heading [level=3] [ref=e268]:
          - button "PAW Image Gallery GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e269]:
            - generic [ref=e272]:
              - generic "PAW Image Gallery" [ref=e273]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e274]
              - generic [ref=e275]: Blocked
        - button "Expand PAW Image Gallery" [ref=e277]
      - generic [ref=e281] [cursor=pointer]:
        - heading [level=3] [ref=e282]:
          - button "PAW Golden Image GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e283]:
            - generic [ref=e286]:
              - generic "PAW Golden Image" [ref=e287]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e288]
              - generic [ref=e289]: Blocked
        - button "Expand PAW Golden Image" [ref=e291]
      - generic [ref=e295] [cursor=pointer]:
        - heading [level=3] [ref=e296]:
          - button "PAW Azure Virtual Desktop GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e297]:
            - generic [ref=e300]:
              - generic "PAW Azure Virtual Desktop" [ref=e301]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e302]
              - generic [ref=e303]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e305]
      - generic [ref=e309] [cursor=pointer]:
        - heading [level=3] [ref=e310]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e311]:
            - generic [ref=e314]:
              - generic "AWS App Registration" [ref=e315]
              - generic "Create admin users (create_admin_users_v2)" [ref=e316]
              - generic [ref=e317]: Blocked
        - button "Expand AWS App Registration" [ref=e319]
      - generic [ref=e323] [cursor=pointer]:
        - heading [level=3] [ref=e324]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e325]:
            - generic [ref=e328]:
              - generic "AWS Single Sign-on Stack" [ref=e329]
              - generic "Create admin users (create_admin_users_v2)" [ref=e330]
              - generic [ref=e331]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e333]
      - generic [ref=e337] [cursor=pointer]:
        - heading [level=3] [ref=e338]:
          - button "Azure Subscription Budget GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e339]:
            - generic [ref=e342]:
              - generic "Azure Subscription Budget GA" [ref=e343]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e344]
              - generic [ref=e345]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e347]
      - generic [ref=e351] [cursor=pointer]:
        - heading [level=3] [ref=e352]:
          - button "AWS CloudFront GA GitHub Azure App Registration (azure_app_registration_v2) Blocked" [ref=e353]:
            - generic [ref=e356]:
              - generic "AWS CloudFront GA" [ref=e357]
              - generic "GitHub Azure App Registration (azure_app_registration_v2)" [ref=e358]
              - generic [ref=e359]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e361]
  - contentinfo [ref=e364]:
    - generic [ref=e366]:
      - button "View keyboard shortcuts" [ref=e368] [cursor=pointer]
      - paragraph [ref=e370]: Terms of use coming soon.
      - link "Privacy policy" [ref=e372] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e374] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\saved-app-missing-win32.png, writing actual.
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