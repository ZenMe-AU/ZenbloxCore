# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Selecting repo not a clone of source repo [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Mobile\invalid-repo-mock-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=f1e4]:
  - link "Skip to main content" [ref=f1e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f1e6]:
    - generic [aria-hidden] [ref=f1e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=f1e8]
    - 'generic "Color scheme: Dark. Switch to system mode." [ref=f1e10]':
      - 'button "Color scheme: Dark. Switch to system mode." [ref=f1e11] [cursor=pointer]'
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
      - generic [ref=f1e45]:
        - generic [ref=f1e46] [cursor=pointer]:
          - heading [level=3] [ref=f1e47]:
            - button "Repository & environment Select or clone a supported template repository Ready" [expanded] [ref=f1e48]:
              - generic [ref=f1e51]:
                - generic "Repository & environment" [ref=f1e52]
                - generic "Select or clone a supported template repository" [ref=f1e53]
                - generic [ref=f1e54]: Ready
          - generic [ref=f1e55]:
            - link "Open GitHub repository (opens in new tab)" [ref=f1e57]:
              - /url: https://github.com/mock-user/playwright-invalid-template-repo
            - button "Collapse Repository & environment" [expanded] [ref=f1e61]
        - region "Repository & environment Select or clone a supported template repository Ready" [ref=f1e67]:
          - paragraph [ref=f1e68]: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
          - generic [ref=f1e69]:
            - button "Refresh List" [ref=f1e71] [cursor=pointer]
            - generic [ref=f1e75]:
              - generic "GitHub account" [ref=f1e76]:
                - combobox [ref=f1e77] [cursor=pointer]:
                  - generic [ref=f1e78]: mock-user
                - textbox [aria-hidden]: "12345"
                - group [aria-hidden]
              - generic [ref=f1e84]:
                - combobox "Select or type repo name..." [ref=f1e85]: playwright-invalid-template-repo
                - button "Open" [ref=f1e87] [cursor=pointer]
                - group [aria-hidden]
            - generic [ref=f1e90]: Not a clone
            - status [ref=f1e95]:
              - paragraph [ref=f1e99]: This repo is not a clone of the template. Only repos cloned from ZenMe-AU/ZenbloxCore can be used.
      - generic [ref=f1e101] [cursor=pointer]:
        - heading [level=3] [ref=f1e102]:
          - button "Azure Login Sign in to Azure Ready" [ref=f1e103]:
            - generic [ref=f1e106]:
              - generic "Azure Login" [ref=f1e107]
              - generic "Sign in to Azure" [ref=f1e108]
              - generic [ref=f1e109]: Ready
        - button "Expand Azure Login" [ref=f1e111]
      - generic [ref=f1e115] [cursor=pointer]:
        - heading [level=3] [ref=f1e116]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=f1e117]:
            - generic [ref=f1e120]:
              - generic "Azure subscription" [ref=f1e121]
              - generic "Azure Login (azure_login_v2)" [ref=f1e122]
              - generic [ref=f1e123]: Blocked
        - button "Expand Azure subscription" [ref=f1e125]
      - generic [ref=f1e129] [cursor=pointer]:
        - heading [level=3] [ref=f1e130]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=f1e131]:
            - generic [ref=f1e134]:
              - generic "GitHub Azure App Registration" [ref=f1e135]
              - generic "Azure Login (azure_login_v2)" [ref=f1e136]
              - generic [ref=f1e137]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f1e139]
      - generic [ref=f1e143] [cursor=pointer]:
        - heading [level=3] [ref=f1e144]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=f1e145]:
            - generic [ref=f1e148]:
              - generic "Private Zeninstaller environment" [ref=f1e149]
              - generic "Azure Login (azure_login_v2)" [ref=f1e150]
              - generic [ref=f1e151]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f1e153]
      - generic [ref=f1e157] [cursor=pointer]:
        - heading [level=3] [ref=f1e158]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=f1e159]:
            - generic [ref=f1e162]:
              - generic "Verify DNS domain" [ref=f1e163]
              - generic "Azure Login (azure_login_v2)" [ref=f1e164]
              - generic [ref=f1e165]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e167]
      - generic [ref=f1e171] [cursor=pointer]:
        - heading [level=3] [ref=f1e172]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=f1e173]:
            - generic [ref=f1e176]:
              - generic "Create admin users" [ref=f1e177]
              - generic "Azure Login (azure_login_v2)" [ref=f1e178]
              - generic [ref=f1e179]: Blocked
        - button "Expand Create admin users" [ref=f1e181]
      - generic [ref=f1e185] [cursor=pointer]:
        - heading [level=3] [ref=f1e186]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=f1e187]:
            - generic [ref=f1e190]:
              - generic "Access pass 2" [ref=f1e191]
              - generic "Sign in with Azure login 2" [ref=f1e192]
              - generic [ref=f1e193]: Blocked
        - button "Expand Access pass 2" [ref=f1e195]
      - generic [ref=f1e199] [cursor=pointer]:
        - heading [level=3] [ref=f1e200]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=f1e201]:
            - generic [ref=f1e204]:
              - generic "Private Zeninstaller GA" [ref=f1e205]
              - generic "Azure Login (azure_login_v2)" [ref=f1e206]
              - generic [ref=f1e207]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e209]
      - generic [ref=f1e213] [cursor=pointer]:
        - heading [level=3] [ref=f1e214]:
          - button "PAW Image Gallery Repository & environment (repo_v2) Blocked" [ref=f1e215]:
            - generic [ref=f1e218]:
              - generic "PAW Image Gallery" [ref=f1e219]
              - generic "Repository & environment (repo_v2)" [ref=f1e220]
              - generic [ref=f1e221]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e223]
      - generic [ref=f1e227] [cursor=pointer]:
        - heading [level=3] [ref=f1e228]:
          - button "PAW Golden Image Repository & environment (repo_v2) Blocked" [ref=f1e229]:
            - generic [ref=f1e232]:
              - generic "PAW Golden Image" [ref=f1e233]
              - generic "Repository & environment (repo_v2)" [ref=f1e234]
              - generic [ref=f1e235]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e237]
      - generic [ref=f1e241] [cursor=pointer]:
        - heading [level=3] [ref=f1e242]:
          - button "PAW Azure Virtual Desktop Repository & environment (repo_v2) Blocked" [ref=f1e243]:
            - generic [ref=f1e246]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e247]
              - generic "Repository & environment (repo_v2)" [ref=f1e248]
              - generic [ref=f1e249]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e251]
      - generic [ref=f1e255] [cursor=pointer]:
        - heading [level=3] [ref=f1e256]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=f1e257]:
            - generic [ref=f1e260]:
              - generic "AWS App Registration" [ref=f1e261]
              - generic "Azure Login (azure_login_v2)" [ref=f1e262]
              - generic [ref=f1e263]: Blocked
        - button "Expand AWS App Registration" [ref=f1e265]
      - generic [ref=f1e269] [cursor=pointer]:
        - heading [level=3] [ref=f1e270]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=f1e271]:
            - generic [ref=f1e274]:
              - generic "AWS Single Sign-on Stack" [ref=f1e275]
              - generic "Azure Login (azure_login_v2)" [ref=f1e276]
              - generic [ref=f1e277]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e279]
      - generic [ref=f1e283] [cursor=pointer]:
        - heading [level=3] [ref=f1e284]:
          - button "Azure Subscription Budget GA Repository & environment (repo_v2) Blocked" [ref=f1e285]:
            - generic [ref=f1e288]:
              - generic "Azure Subscription Budget GA" [ref=f1e289]
              - generic "Repository & environment (repo_v2)" [ref=f1e290]
              - generic [ref=f1e291]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e293]
      - generic [ref=f1e297] [cursor=pointer]:
        - heading [level=3] [ref=f1e298]:
          - button "AWS CloudFront GA Repository & environment (repo_v2) Blocked" [ref=f1e299]:
            - generic [ref=f1e302]:
              - generic "AWS CloudFront GA" [ref=f1e303]
              - generic "Repository & environment (repo_v2)" [ref=f1e304]
              - generic [ref=f1e305]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e307]
  - contentinfo [ref=f1e310]:
    - generic [ref=f1e312]:
      - button "View keyboard shortcuts" [ref=f1e314] [cursor=pointer]
      - paragraph [ref=f1e316]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e318] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e320] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Mobile\invalid-repo-mock-win32.png, writing actual.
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