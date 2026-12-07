# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureAppRegistrationV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop-light\Happy-path-app-prefilled-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop-light\Happy-path-app-created-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop-light\Happy-path-end-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop-light\Happy-path-persisted-after-reload-win32.png, writing actual.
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
          - button "Repository & environment mock-user/mock-azure-app-desktop-light · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-azure-app-desktop-light · PROD" [ref=f1e53]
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
      - generic [ref=f1e87]:
        - generic [ref=f1e88] [cursor=pointer]:
          - heading [level=3] [ref=f1e89]:
            - button "GitHub Azure App Registration App registration ready Complete" [expanded] [ref=f1e90]:
              - generic [ref=f1e93]:
                - generic "GitHub Azure App Registration" [ref=f1e94]
                - generic "App registration ready" [ref=f1e95]
                - generic [ref=f1e96]: Complete
          - generic [ref=f1e97]:
            - link "Open app registration in Azure (opens in new tab)" [ref=f1e99]:
              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
              - generic [ref=f1e100]: Open app registration in Azure
            - button "Collapse GitHub Azure App Registration" [expanded] [active] [ref=f1e104]
        - region "GitHub Azure App Registration App registration ready Complete" [ref=f1e110]:
          - generic [ref=f1e111]:
            - paragraph [ref=f1e112]: Creates a Microsoft Entra app for GitHub Actions to use when previewing Azure changes with Terraform. The app can view resources in the selected subscription, but it can’t change them. ZenInstaller saves its ID in two settings for the selected GitHub environment. Use the remote terminal to apply changes.
            - button "View prerequisites" [ref=f1e114] [cursor=pointer]:
              - paragraph [ref=f1e116]: view prerequisites
            - button "Re-run app registration" [ref=f1e122] [cursor=pointer]
            - generic [ref=f1e123]:
              - button "Collapse results" [expanded] [ref=f1e124] [cursor=pointer]:
                - paragraph [ref=f1e126]: hide results
              - region "Results" [ref=f1e133]:
                - generic [ref=f1e135]:
                  - generic [ref=f1e136]:
                    - generic [ref=f1e137]: Saved to GitHub
                    - button "Refresh" [ref=f1e140] [cursor=pointer]
                  - generic [ref=f1e145]:
                    - generic [ref=f1e147]:
                      - generic [ref=f1e148]: AZURE_CLIENT_ID
                      - generic [ref=f1e151]:
                        - textbox "AZURE_CLIENT_ID" [ref=f1e152]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear AZURE_CLIENT_ID" [ref=f1e154] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e158]:
                      - generic [ref=f1e159]: AZURE_PLAN_CLIENT_ID
                      - generic [ref=f1e162]:
                        - textbox "AZURE_PLAN_CLIENT_ID" [ref=f1e163]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear AZURE_PLAN_CLIENT_ID" [ref=f1e165] [cursor=pointer]
                        - group [aria-hidden]
                  - generic [ref=f1e168]:
                    - generic [ref=f1e169]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=f1e170] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-azure-app-desktop-light/settings/environments/1001/edit
                      - generic [ref=f1e171]: Manage on GitHub
      - generic [ref=f1e176] [cursor=pointer]:
        - heading [level=3] [ref=f1e177]:
          - button "Private Zeninstaller environment Insufficient permissions to continue Error" [ref=f1e178]:
            - generic [ref=f1e181]:
              - generic "Private Zeninstaller environment" [ref=f1e182]
              - generic "Insufficient permissions to continue" [ref=f1e183]
              - generic [ref=f1e184]: Error
        - button "Expand Private Zeninstaller environment" [ref=f1e186]
      - generic [ref=f1e190] [cursor=pointer]:
        - heading [level=3] [ref=f1e191]:
          - button "Verify DNS domain Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e192]:
            - generic [ref=f1e195]:
              - generic "Verify DNS domain" [ref=f1e196]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e197]
              - generic [ref=f1e198]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e200]
      - generic [ref=f1e203]:
        - generic [ref=f1e204] [cursor=pointer]:
          - heading [level=3] [ref=f1e205]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=f1e206]:
              - generic [ref=f1e209]:
                - generic "Create admin users" [ref=f1e210]
                - generic "3 of 3 groups missing" [ref=f1e211]
                - generic [ref=f1e212]: Ready
          - button "Expand Create admin users" [ref=f1e214]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e218] [cursor=pointer]:
        - heading [level=3] [ref=f1e219]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e220]:
            - generic [ref=f1e223]:
              - generic "Access pass 2" [ref=f1e224]
              - generic "Could not verify user access" [ref=f1e225]
              - generic [ref=f1e226]: Error
        - button "Expand Access pass 2" [ref=f1e228]
      - generic [ref=f1e232] [cursor=pointer]:
        - heading [level=3] [ref=f1e233]:
          - button "Private Zeninstaller GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e234]:
            - generic [ref=f1e237]:
              - generic "Private Zeninstaller GA" [ref=f1e238]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e239]
              - generic [ref=f1e240]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e242]
      - generic [ref=f1e246] [cursor=pointer]:
        - heading [level=3] [ref=f1e247]:
          - button "PAW Image Gallery Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e248]:
            - generic [ref=f1e251]:
              - generic "PAW Image Gallery" [ref=f1e252]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e253]
              - generic [ref=f1e254]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e256]
      - generic [ref=f1e260] [cursor=pointer]:
        - heading [level=3] [ref=f1e261]:
          - button "PAW Golden Image Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e262]:
            - generic [ref=f1e265]:
              - generic "PAW Golden Image" [ref=f1e266]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e267]
              - generic [ref=f1e268]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e270]
      - generic [ref=f1e274] [cursor=pointer]:
        - heading [level=3] [ref=f1e275]:
          - button "PAW Azure Virtual Desktop Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e276]:
            - generic [ref=f1e279]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e280]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e281]
              - generic [ref=f1e282]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e284]
      - generic [ref=f1e288] [cursor=pointer]:
        - heading [level=3] [ref=f1e289]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=f1e290]:
            - generic [ref=f1e293]:
              - generic "AWS App Registration" [ref=f1e294]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e295]
              - generic [ref=f1e296]: Blocked
        - button "Expand AWS App Registration" [ref=f1e298]
      - generic [ref=f1e302] [cursor=pointer]:
        - heading [level=3] [ref=f1e303]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=f1e304]:
            - generic [ref=f1e307]:
              - generic "AWS Single Sign-on Stack" [ref=f1e308]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e309]
              - generic [ref=f1e310]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e312]
      - generic [ref=f1e316] [cursor=pointer]:
        - heading [level=3] [ref=f1e317]:
          - button "Azure Subscription Budget GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e318]:
            - generic [ref=f1e321]:
              - generic "Azure Subscription Budget GA" [ref=f1e322]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e323]
              - generic [ref=f1e324]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e326]
      - generic [ref=f1e330] [cursor=pointer]:
        - heading [level=3] [ref=f1e331]:
          - button "AWS CloudFront GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=f1e332]:
            - generic [ref=f1e335]:
              - generic "AWS CloudFront GA" [ref=f1e336]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=f1e337]
              - generic [ref=f1e338]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e340]
  - contentinfo [ref=f1e343]:
    - generic [ref=f1e345]:
      - button "View keyboard shortcuts" [ref=f1e347] [cursor=pointer]
      - paragraph [ref=f1e349]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e351] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e353] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop-light\Happy-path-persisted-after-reload-win32.png, writing actual.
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