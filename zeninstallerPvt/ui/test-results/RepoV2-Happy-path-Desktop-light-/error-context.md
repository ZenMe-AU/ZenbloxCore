# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop-light\Happy-path-typed-repo-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop-light\Happy-path-cloned-repo-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop-light\Happy-path-prod-cloned-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop-light\Happy-path-end-win32.png, writing actual.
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
          - 'button "Next step: Azure login 2" [ref=f1e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=f1e29]
      - generic [ref=f1e32] [cursor=pointer]:
        - heading [level=3] [ref=f1e33]:
          - button "GitHub Login Signed in as mock-user Complete" [ref=f1e34]:
            - generic [ref=f1e37]:
              - generic "GitHub Login" [ref=f1e38]
              - generic "Signed in as mock-user" [ref=f1e39]
              - generic [ref=f1e40]: Complete
        - button "Expand GitHub Login" [ref=f1e42]
      - generic [ref=f1e45]:
        - generic [ref=f1e46] [cursor=pointer]:
          - heading [level=3] [ref=f1e47]:
            - button "Repository & environment mock-user/mock-clone-test-desktop-light · TEST Complete" [expanded] [ref=f1e48]:
              - generic [ref=f1e51]:
                - generic "Repository & environment" [ref=f1e52]
                - generic "mock-user/mock-clone-test-desktop-light · TEST" [ref=f1e53]
                - generic [ref=f1e54]: Complete
          - generic [ref=f1e55]:
            - link "Open GitHub repository (opens in new tab)" [ref=f1e57]:
              - /url: https://github.com/mock-user/mock-clone-test-desktop-light
              - generic [ref=f1e58]: Open GitHub repository
            - button "Collapse Repository & environment" [expanded] [ref=f1e62]
        - region "Repository & environment mock-user/mock-clone-test-desktop-light · TEST Complete" [ref=f1e68]:
          - paragraph [ref=f1e69]: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
          - generic [ref=f1e70]:
            - button "Refresh List" [ref=f1e72] [cursor=pointer]
            - generic [ref=f1e77]:
              - generic "GitHub account" [ref=f1e78]:
                - combobox [ref=f1e79] [cursor=pointer]:
                  - generic [ref=f1e80]: mock-user
                - textbox [aria-hidden]: "12345"
                - group [aria-hidden]
              - generic [ref=f1e86]:
                - combobox "Select or type repo name..." [ref=f1e87]: mock-clone-test-desktop-light
                - button "Open" [ref=f1e89] [cursor=pointer]
                - group [aria-hidden]
            - generic [ref=f1e92]:
              - generic [ref=f1e93]: Valid
              - paragraph [ref=f1e96]: "origin template:"
              - generic [ref=f1e97]: ZenMe-AU/ZenbloxCore
          - generic [ref=f1e99]:
            - generic [ref=f1e100]:
              - paragraph [ref=f1e101]: Pick the environment to configure. PROD, TEST are configured independently, with their own settings and deployments. PROD is the live deployment; TEST is for validating changes. Everything below applies only to the environment you select.
              - button "Refresh" [ref=f1e102] [cursor=pointer]
            - generic [ref=f1e107]:
              - generic [ref=f1e108]:
                - button "PROD" [ref=f1e109] [cursor=pointer]
                - button "TEST" [pressed] [ref=f1e110] [cursor=pointer]
              - link "Manage on GitHub (opens in new tab)" [ref=f1e111] [cursor=pointer]:
                - /url: https://github.com/mock-user/mock-clone-test-desktop-light/settings/environments/1002/edit
                - generic [ref=f1e112]: Manage on GitHub
      - generic [ref=f1e117] [cursor=pointer]:
        - heading [level=3] [ref=f1e118]:
          - button "Azure Login Sign in to Azure Ready" [ref=f1e119]:
            - generic [ref=f1e122]:
              - generic "Azure Login" [ref=f1e123]
              - generic "Sign in to Azure" [ref=f1e124]
              - generic [ref=f1e125]: Ready
        - button "Expand Azure Login" [ref=f1e127]
      - generic [ref=f1e131] [cursor=pointer]:
        - heading [level=3] [ref=f1e132]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=f1e133]:
            - generic [ref=f1e136]:
              - generic "Azure subscription" [ref=f1e137]
              - generic "Azure Login (azure_login_v2)" [ref=f1e138]
              - generic [ref=f1e139]: Blocked
        - button "Expand Azure subscription" [ref=f1e141]
      - generic [ref=f1e145] [cursor=pointer]:
        - heading [level=3] [ref=f1e146]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=f1e147]:
            - generic [ref=f1e150]:
              - generic "GitHub Azure App Registration" [ref=f1e151]
              - generic "Azure Login (azure_login_v2)" [ref=f1e152]
              - generic [ref=f1e153]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f1e155]
      - generic [ref=f1e159] [cursor=pointer]:
        - heading [level=3] [ref=f1e160]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=f1e161]:
            - generic [ref=f1e164]:
              - generic "Private Zeninstaller environment" [ref=f1e165]
              - generic "Azure Login (azure_login_v2)" [ref=f1e166]
              - generic [ref=f1e167]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f1e169]
      - generic [ref=f1e173] [cursor=pointer]:
        - heading [level=3] [ref=f1e174]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=f1e175]:
            - generic [ref=f1e178]:
              - generic "Verify DNS domain" [ref=f1e179]
              - generic "Azure Login (azure_login_v2)" [ref=f1e180]
              - generic [ref=f1e181]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e183]
      - generic [ref=f1e187] [cursor=pointer]:
        - heading [level=3] [ref=f1e188]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=f1e189]:
            - generic [ref=f1e192]:
              - generic "Create admin users" [ref=f1e193]
              - generic "Azure Login (azure_login_v2)" [ref=f1e194]
              - generic [ref=f1e195]: Blocked
        - button "Expand Create admin users" [ref=f1e197]
      - generic [ref=f1e201] [cursor=pointer]:
        - heading [level=3] [ref=f1e202]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=f1e203]:
            - generic [ref=f1e206]:
              - generic "Access pass 2" [ref=f1e207]
              - generic "Sign in with Azure login 2" [ref=f1e208]
              - generic [ref=f1e209]: Blocked
        - button "Expand Access pass 2" [ref=f1e211]
      - generic [ref=f1e215] [cursor=pointer]:
        - heading [level=3] [ref=f1e216]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=f1e217]:
            - generic [ref=f1e220]:
              - generic "Private Zeninstaller GA" [ref=f1e221]
              - generic "Azure Login (azure_login_v2)" [ref=f1e222]
              - generic [ref=f1e223]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e225]
      - generic [ref=f1e229] [cursor=pointer]:
        - heading [level=3] [ref=f1e230]:
          - button "PAW Image Gallery Azure Login (azure_login_v2) Blocked" [ref=f1e231]:
            - generic [ref=f1e234]:
              - generic "PAW Image Gallery" [ref=f1e235]
              - generic "Azure Login (azure_login_v2)" [ref=f1e236]
              - generic [ref=f1e237]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e239]
      - generic [ref=f1e243] [cursor=pointer]:
        - heading [level=3] [ref=f1e244]:
          - button "PAW Golden Image Azure Login (azure_login_v2) Blocked" [ref=f1e245]:
            - generic [ref=f1e248]:
              - generic "PAW Golden Image" [ref=f1e249]
              - generic "Azure Login (azure_login_v2)" [ref=f1e250]
              - generic [ref=f1e251]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e253]
      - generic [ref=f1e257] [cursor=pointer]:
        - heading [level=3] [ref=f1e258]:
          - button "PAW Azure Virtual Desktop Azure Login (azure_login_v2) Blocked" [ref=f1e259]:
            - generic [ref=f1e262]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e263]
              - generic "Azure Login (azure_login_v2)" [ref=f1e264]
              - generic [ref=f1e265]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e267]
      - generic [ref=f1e271] [cursor=pointer]:
        - heading [level=3] [ref=f1e272]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=f1e273]:
            - generic [ref=f1e276]:
              - generic "AWS App Registration" [ref=f1e277]
              - generic "Azure Login (azure_login_v2)" [ref=f1e278]
              - generic [ref=f1e279]: Blocked
        - button "Expand AWS App Registration" [ref=f1e281]
      - generic [ref=f1e285] [cursor=pointer]:
        - heading [level=3] [ref=f1e286]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=f1e287]:
            - generic [ref=f1e290]:
              - generic "AWS Single Sign-on Stack" [ref=f1e291]
              - generic "Azure Login (azure_login_v2)" [ref=f1e292]
              - generic [ref=f1e293]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e295]
      - generic [ref=f1e299] [cursor=pointer]:
        - heading [level=3] [ref=f1e300]:
          - button "Azure Subscription Budget GA Azure Login (azure_login_v2) Blocked" [ref=f1e301]:
            - generic [ref=f1e304]:
              - generic "Azure Subscription Budget GA" [ref=f1e305]
              - generic "Azure Login (azure_login_v2)" [ref=f1e306]
              - generic [ref=f1e307]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e309]
      - generic [ref=f1e313] [cursor=pointer]:
        - heading [level=3] [ref=f1e314]:
          - button "AWS CloudFront GA Azure Login (azure_login_v2) Blocked" [ref=f1e315]:
            - generic [ref=f1e318]:
              - generic "AWS CloudFront GA" [ref=f1e319]
              - generic "Azure Login (azure_login_v2)" [ref=f1e320]
              - generic [ref=f1e321]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e323]
  - contentinfo [ref=f1e326]:
    - generic [ref=f1e328]:
      - button "View keyboard shortcuts" [ref=f1e330] [cursor=pointer]
      - paragraph [ref=f1e332]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e334] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e336] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop-light\Happy-path-end-win32.png, writing actual.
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