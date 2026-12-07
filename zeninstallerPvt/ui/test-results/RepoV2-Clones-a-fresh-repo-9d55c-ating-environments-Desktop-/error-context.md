# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Clones a fresh repository without creating environments [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop\fresh-clone-no-env-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - link "Skip to main content" [ref=e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=e6]:
    - generic [aria-hidden] [ref=e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=e8]
    - 'generic "Color scheme: System. Switch to light mode." [ref=e10]':
      - 'button "Color scheme: System. Switch to light mode." [ref=e11] [cursor=pointer]'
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
      - generic [ref=e45]:
        - generic [ref=e46] [cursor=pointer]:
          - heading [level=3] [ref=e47]:
            - button "Repository & environment Select an environment Ready" [expanded] [ref=e48]:
              - generic [ref=e51]:
                - generic "Repository & environment" [ref=e52]
                - generic "Select an environment" [ref=e53]
                - generic [ref=e54]: Ready
          - generic [ref=e55]:
            - link "Open GitHub repository (opens in new tab)" [ref=e57]:
              - /url: https://github.com/mock-user/mock-no-env-desktop
              - generic [ref=e58]: Open GitHub repository
            - button "Collapse Repository & environment" [expanded] [ref=e62]
        - region "Repository & environment Select an environment Ready" [ref=e68]:
          - paragraph [ref=e69]: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
          - generic [ref=e70]:
            - button "Refresh List" [ref=e72] [cursor=pointer]
            - generic [ref=e77]:
              - generic "GitHub account" [ref=e78]:
                - combobox [ref=e79] [cursor=pointer]:
                  - generic [ref=e80]: mock-user
                - textbox [aria-hidden]: "12345"
                - group [aria-hidden]
              - generic [ref=e86]:
                - combobox "Select or type repo name..." [ref=e87]: mock-no-env-desktop
                - button "Open" [ref=e89] [cursor=pointer]
                - group [aria-hidden]
            - generic [ref=e92]:
              - generic [ref=e93]: Valid
              - paragraph [ref=e96]: "origin template:"
              - generic [ref=e97]: ZenMe-AU/ZenbloxCore
          - generic [ref=e99]:
            - generic [ref=e100]:
              - paragraph [ref=e101]: Pick the environment to configure. PROD, TEST are configured independently, with their own settings and deployments. PROD is the live deployment; TEST is for validating changes. Everything below applies only to the environment you select.
              - button "Refresh" [ref=e102] [cursor=pointer]
            - generic [ref=e107]:
              - status [ref=e108]: No PROD or TEST environment was found. In the repository, go to Settings > Environments, create the required environment, then refresh.
              - link "Manage on GitHub (opens in new tab)" [ref=e109] [cursor=pointer]:
                - /url: https://github.com/mock-user/mock-no-env-desktop/settings/environments
                - generic [ref=e110]: Manage on GitHub
      - generic [ref=e115] [cursor=pointer]:
        - heading [level=3] [ref=e116]:
          - button "Azure Login Sign in to Azure Ready" [ref=e117]:
            - generic [ref=e120]:
              - generic "Azure Login" [ref=e121]
              - generic "Sign in to Azure" [ref=e122]
              - generic [ref=e123]: Ready
        - button "Expand Azure Login" [ref=e125]
      - generic [ref=e129] [cursor=pointer]:
        - heading [level=3] [ref=e130]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=e131]:
            - generic [ref=e134]:
              - generic "Azure subscription" [ref=e135]
              - generic "Azure Login (azure_login_v2)" [ref=e136]
              - generic [ref=e137]: Blocked
        - button "Expand Azure subscription" [ref=e139]
      - generic [ref=e143] [cursor=pointer]:
        - heading [level=3] [ref=e144]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=e145]:
            - generic [ref=e148]:
              - generic "GitHub Azure App Registration" [ref=e149]
              - generic "Azure Login (azure_login_v2)" [ref=e150]
              - generic [ref=e151]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e153]
      - generic [ref=e157] [cursor=pointer]:
        - heading [level=3] [ref=e158]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=e159]:
            - generic [ref=e162]:
              - generic "Private Zeninstaller environment" [ref=e163]
              - generic "Azure Login (azure_login_v2)" [ref=e164]
              - generic [ref=e165]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e167]
      - generic [ref=e171] [cursor=pointer]:
        - heading [level=3] [ref=e172]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=e173]:
            - generic [ref=e176]:
              - generic "Verify DNS domain" [ref=e177]
              - generic "Azure Login (azure_login_v2)" [ref=e178]
              - generic [ref=e179]: Blocked
        - button "Expand Verify DNS domain" [ref=e181]
      - generic [ref=e185] [cursor=pointer]:
        - heading [level=3] [ref=e186]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=e187]:
            - generic [ref=e190]:
              - generic "Create admin users" [ref=e191]
              - generic "Azure Login (azure_login_v2)" [ref=e192]
              - generic [ref=e193]: Blocked
        - button "Expand Create admin users" [ref=e195]
      - generic [ref=e199] [cursor=pointer]:
        - heading [level=3] [ref=e200]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=e201]:
            - generic [ref=e204]:
              - generic "Access pass 2" [ref=e205]
              - generic "Sign in with Azure login 2" [ref=e206]
              - generic [ref=e207]: Blocked
        - button "Expand Access pass 2" [ref=e209]
      - generic [ref=e213] [cursor=pointer]:
        - heading [level=3] [ref=e214]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=e215]:
            - generic [ref=e218]:
              - generic "Private Zeninstaller GA" [ref=e219]
              - generic "Azure Login (azure_login_v2)" [ref=e220]
              - generic [ref=e221]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e223]
      - generic [ref=e227] [cursor=pointer]:
        - heading [level=3] [ref=e228]:
          - button "PAW Image Gallery Repository & environment (repo_v2) Blocked" [ref=e229]:
            - generic [ref=e232]:
              - generic "PAW Image Gallery" [ref=e233]
              - generic "Repository & environment (repo_v2)" [ref=e234]
              - generic [ref=e235]: Blocked
        - button "Expand PAW Image Gallery" [ref=e237]
      - generic [ref=e241] [cursor=pointer]:
        - heading [level=3] [ref=e242]:
          - button "PAW Golden Image Repository & environment (repo_v2) Blocked" [ref=e243]:
            - generic [ref=e246]:
              - generic "PAW Golden Image" [ref=e247]
              - generic "Repository & environment (repo_v2)" [ref=e248]
              - generic [ref=e249]: Blocked
        - button "Expand PAW Golden Image" [ref=e251]
      - generic [ref=e255] [cursor=pointer]:
        - heading [level=3] [ref=e256]:
          - button "PAW Azure Virtual Desktop Repository & environment (repo_v2) Blocked" [ref=e257]:
            - generic [ref=e260]:
              - generic "PAW Azure Virtual Desktop" [ref=e261]
              - generic "Repository & environment (repo_v2)" [ref=e262]
              - generic [ref=e263]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e265]
      - generic [ref=e269] [cursor=pointer]:
        - heading [level=3] [ref=e270]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=e271]:
            - generic [ref=e274]:
              - generic "AWS App Registration" [ref=e275]
              - generic "Azure Login (azure_login_v2)" [ref=e276]
              - generic [ref=e277]: Blocked
        - button "Expand AWS App Registration" [ref=e279]
      - generic [ref=e283] [cursor=pointer]:
        - heading [level=3] [ref=e284]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=e285]:
            - generic [ref=e288]:
              - generic "AWS Single Sign-on Stack" [ref=e289]
              - generic "Azure Login (azure_login_v2)" [ref=e290]
              - generic [ref=e291]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e293]
      - generic [ref=e297] [cursor=pointer]:
        - heading [level=3] [ref=e298]:
          - button "Azure Subscription Budget GA Repository & environment (repo_v2) Blocked" [ref=e299]:
            - generic [ref=e302]:
              - generic "Azure Subscription Budget GA" [ref=e303]
              - generic "Repository & environment (repo_v2)" [ref=e304]
              - generic [ref=e305]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e307]
      - generic [ref=e311] [cursor=pointer]:
        - heading [level=3] [ref=e312]:
          - button "AWS CloudFront GA Repository & environment (repo_v2) Blocked" [ref=e313]:
            - generic [ref=e316]:
              - generic "AWS CloudFront GA" [ref=e317]
              - generic "Repository & environment (repo_v2)" [ref=e318]
              - generic [ref=e319]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e321]
  - contentinfo [ref=e324]:
    - generic [ref=e326]:
      - button "View keyboard shortcuts" [ref=e328] [cursor=pointer]
      - paragraph [ref=e330]: Terms of use coming soon.
      - link "Privacy policy" [ref=e332] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e334] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop\fresh-clone-no-env-win32.png, writing actual.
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