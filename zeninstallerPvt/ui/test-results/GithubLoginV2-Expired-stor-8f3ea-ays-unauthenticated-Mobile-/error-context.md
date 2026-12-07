# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: GithubLoginV2.spec.mts >> Expired stored PAT stays unauthenticated [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Mobile\expired-pat-win32.png, writing actual.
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
      - generic [ref=f1e31]:
        - generic [ref=f1e32] [cursor=pointer]:
          - heading [level=3] [ref=f1e33]:
            - button "GitHub Login Connect your GitHub account Error" [expanded] [ref=f1e34]:
              - generic [ref=f1e37]:
                - generic "GitHub Login" [ref=f1e38]
                - generic "Connect your GitHub account" [ref=f1e39]
                - generic [ref=f1e40]: Error
          - generic [ref=f1e41]:
            - link "Open GitHub sign-in (opens in new tab)" [ref=f1e43]:
              - /url: https://github.com/login
            - button "Collapse GitHub Login" [expanded] [active] [ref=f1e47]
        - region "GitHub Login Connect your GitHub account Error" [ref=f1e53]:
          - generic [ref=f1e54]:
            - paragraph [ref=f1e56]:
              - text: Connect your GitHub account so ZenInstaller can create the repository, environment, and secrets needed to deploy Zenblox.
              - link "Need help? Click here" [ref=f1e57] [cursor=pointer]:
                - /url: http://localhost:5173/Allow_access_to_GitHub
            - group [ref=f1e59]:
              - button "Backend" [ref=f1e60] [cursor=pointer]
              - button "Direct (PAT)" [pressed] [ref=f1e61] [cursor=pointer]
              - button "Sign-Up" [ref=f1e62] [cursor=pointer]
            - generic [ref=f1e63]:
              - generic "GitHub Personal Access Token" [ref=f1e64]:
                - generic [ref=f1e65]:
                  - textbox "ghp_… or github_pat_…" [ref=f1e66]: ghp_expired_mock
                  - generic [ref=f1e67]:
                    - button "Clear GitHub Personal Access Token" [ref=f1e68] [cursor=pointer]
                    - button "Show token" [ref=f1e71] [cursor=pointer]
                  - group [aria-hidden]
                - paragraph [ref=f1e74]: Personal Access Token with repo + workflow scopes
              - button "Connect with PAT" [ref=f1e75] [cursor=pointer]
      - generic [ref=f1e77] [cursor=pointer]:
        - heading [level=3] [ref=f1e78]:
          - button "Repository & environment Sign in to GitHub login 2 Blocked" [ref=f1e79]:
            - generic [ref=f1e82]:
              - generic "Repository & environment" [ref=f1e83]
              - generic "Sign in to GitHub login 2" [ref=f1e84]
              - generic [ref=f1e85]: Blocked
        - button "Expand Repository & environment" [ref=f1e87]
      - generic [ref=f1e91] [cursor=pointer]:
        - heading [level=3] [ref=f1e92]:
          - button "Azure Login Sign in to Azure Ready" [ref=f1e93]:
            - generic [ref=f1e96]:
              - generic "Azure Login" [ref=f1e97]
              - generic "Sign in to Azure" [ref=f1e98]
              - generic [ref=f1e99]: Ready
        - button "Expand Azure Login" [ref=f1e101]
      - generic [ref=f1e105] [cursor=pointer]:
        - heading [level=3] [ref=f1e106]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=f1e107]:
            - generic [ref=f1e110]:
              - generic "Azure subscription" [ref=f1e111]
              - generic "Azure Login (azure_login_v2)" [ref=f1e112]
              - generic [ref=f1e113]: Blocked
        - button "Expand Azure subscription" [ref=f1e115]
      - generic [ref=f1e119] [cursor=pointer]:
        - heading [level=3] [ref=f1e120]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=f1e121]:
            - generic [ref=f1e124]:
              - generic "GitHub Azure App Registration" [ref=f1e125]
              - generic "Azure Login (azure_login_v2)" [ref=f1e126]
              - generic [ref=f1e127]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f1e129]
      - generic [ref=f1e133] [cursor=pointer]:
        - heading [level=3] [ref=f1e134]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=f1e135]:
            - generic [ref=f1e138]:
              - generic "Private Zeninstaller environment" [ref=f1e139]
              - generic "Azure Login (azure_login_v2)" [ref=f1e140]
              - generic [ref=f1e141]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f1e143]
      - generic [ref=f1e147] [cursor=pointer]:
        - heading [level=3] [ref=f1e148]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=f1e149]:
            - generic [ref=f1e152]:
              - generic "Verify DNS domain" [ref=f1e153]
              - generic "Azure Login (azure_login_v2)" [ref=f1e154]
              - generic [ref=f1e155]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e157]
      - generic [ref=f1e161] [cursor=pointer]:
        - heading [level=3] [ref=f1e162]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=f1e163]:
            - generic [ref=f1e166]:
              - generic "Create admin users" [ref=f1e167]
              - generic "Azure Login (azure_login_v2)" [ref=f1e168]
              - generic [ref=f1e169]: Blocked
        - button "Expand Create admin users" [ref=f1e171]
      - generic [ref=f1e175] [cursor=pointer]:
        - heading [level=3] [ref=f1e176]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=f1e177]:
            - generic [ref=f1e180]:
              - generic "Access pass 2" [ref=f1e181]
              - generic "Sign in with Azure login 2" [ref=f1e182]
              - generic [ref=f1e183]: Blocked
        - button "Expand Access pass 2" [ref=f1e185]
      - generic [ref=f1e189] [cursor=pointer]:
        - heading [level=3] [ref=f1e190]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=f1e191]:
            - generic [ref=f1e194]:
              - generic "Private Zeninstaller GA" [ref=f1e195]
              - generic "Azure Login (azure_login_v2)" [ref=f1e196]
              - generic [ref=f1e197]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e199]
      - generic [ref=f1e203] [cursor=pointer]:
        - heading [level=3] [ref=f1e204]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=f1e205]:
            - generic [ref=f1e208]:
              - generic "PAW Image Gallery" [ref=f1e209]
              - generic "GitHub Login (github_login_v2)" [ref=f1e210]
              - generic [ref=f1e211]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e213]
      - generic [ref=f1e217] [cursor=pointer]:
        - heading [level=3] [ref=f1e218]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=f1e219]:
            - generic [ref=f1e222]:
              - generic "PAW Golden Image" [ref=f1e223]
              - generic "GitHub Login (github_login_v2)" [ref=f1e224]
              - generic [ref=f1e225]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e227]
      - generic [ref=f1e231] [cursor=pointer]:
        - heading [level=3] [ref=f1e232]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=f1e233]:
            - generic [ref=f1e236]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e237]
              - generic "GitHub Login (github_login_v2)" [ref=f1e238]
              - generic [ref=f1e239]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e241]
      - generic [ref=f1e245] [cursor=pointer]:
        - heading [level=3] [ref=f1e246]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=f1e247]:
            - generic [ref=f1e250]:
              - generic "AWS App Registration" [ref=f1e251]
              - generic "Azure Login (azure_login_v2)" [ref=f1e252]
              - generic [ref=f1e253]: Blocked
        - button "Expand AWS App Registration" [ref=f1e255]
      - generic [ref=f1e259] [cursor=pointer]:
        - heading [level=3] [ref=f1e260]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=f1e261]:
            - generic [ref=f1e264]:
              - generic "AWS Single Sign-on Stack" [ref=f1e265]
              - generic "Azure Login (azure_login_v2)" [ref=f1e266]
              - generic [ref=f1e267]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e269]
      - generic [ref=f1e273] [cursor=pointer]:
        - heading [level=3] [ref=f1e274]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=f1e275]:
            - generic [ref=f1e278]:
              - generic "Azure Subscription Budget GA" [ref=f1e279]
              - generic "GitHub Login (github_login_v2)" [ref=f1e280]
              - generic [ref=f1e281]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e283]
      - generic [ref=f1e287] [cursor=pointer]:
        - heading [level=3] [ref=f1e288]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=f1e289]:
            - generic [ref=f1e292]:
              - generic "AWS CloudFront GA" [ref=f1e293]
              - generic "GitHub Login (github_login_v2)" [ref=f1e294]
              - generic [ref=f1e295]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e297]
  - contentinfo [ref=f1e300]:
    - generic [ref=f1e302]:
      - button "View keyboard shortcuts" [ref=f1e304] [cursor=pointer]
      - paragraph [ref=f1e306]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e308] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e310] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Mobile\expired-pat-win32.png, writing actual.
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