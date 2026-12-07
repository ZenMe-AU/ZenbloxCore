# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: GithubLoginV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop-light\Happy-path-connected-pat-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop-light\Happy-path-restored-pat-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop-light\Happy-path-signed-out-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=f2e4]:
  - link "Skip to main content" [ref=f2e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f2e6]:
    - generic [aria-hidden] [ref=f2e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=f2e8]
    - 'generic "Color scheme: Light. Switch to dark mode." [ref=f2e10]':
      - 'button "Color scheme: Light. Switch to dark mode." [ref=f2e11] [cursor=pointer]'
  - main [ref=f2e14]:
    - generic [ref=f2e15]:
      - paragraph [ref=f2e16]: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
      - list [ref=f2e17]:
        - listitem [ref=f2e18]: A personal email address.
        - listitem [ref=f2e19]: A GitHub account with permission to create a repository in the account or organisation that will own it.
        - listitem [ref=f2e20]:
          - text: An organisation name and domain. You can register the domain with
          - link "GoDaddy (opens in new tab)" [ref=f2e21] [cursor=pointer]:
            - /url: https://www.godaddy.com/
            - text: GoDaddy
          - text: or another provider.
      - paragraph [ref=f2e22]: Complete the cards below in any order; each shows what it needs before it can run.
    - region "Deployment setup progress" [ref=f2e24]:
      - generic [ref=f2e25]:
        - generic [ref=f2e26]:
          - heading "Deployment setup progress" [level=2] [ref=f2e27]
          - 'button "Next step: GitHub Login 2" [ref=f2e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=f2e29]
      - generic [ref=f2e31]:
        - generic [ref=f2e32] [cursor=pointer]:
          - heading [level=3] [ref=f2e33]:
            - button "GitHub Login Connect your GitHub account Ready" [expanded] [ref=f2e34]:
              - generic [ref=f2e37]:
                - generic "GitHub Login" [ref=f2e38]
                - generic "Connect your GitHub account" [ref=f2e39]
                - generic [ref=f2e40]: Ready
          - generic [ref=f2e41]:
            - link "Open GitHub sign-in (opens in new tab)" [ref=f2e43]:
              - /url: https://github.com/login
              - generic [ref=f2e44]: Open GitHub sign-in
            - button "Collapse GitHub Login" [expanded] [active] [ref=f2e48]
        - region "GitHub Login Connect your GitHub account Ready" [ref=f2e54]:
          - generic [ref=f2e55]:
            - paragraph [ref=f2e57]:
              - text: Connect your GitHub account so ZenInstaller can create the repository, environment, and secrets needed to deploy Zenblox.
              - link "Need help? Click here" [ref=f2e58] [cursor=pointer]:
                - /url: http://localhost:5173/Allow_access_to_GitHub
            - generic [ref=f2e59]:
              - group [ref=f2e60]:
                - button "Backend" [pressed] [ref=f2e61] [cursor=pointer]
                - button "Direct (PAT)" [ref=f2e62] [cursor=pointer]
                - button "Sign-Up" [ref=f2e63] [cursor=pointer]
              - paragraph [ref=f2e64]: Backend signs you in through GitHub's OAuth flow and routes GitHub API requests through ZenInstaller's backend; your access token stays in this browser session and is sent with those requests, but is not stored on the server.
            - button "Connect with Backend" [ref=f2e65] [cursor=pointer]
      - generic [ref=f2e67] [cursor=pointer]:
        - heading [level=3] [ref=f2e68]:
          - button "Repository & environment Sign in to GitHub login 2 Blocked" [ref=f2e69]:
            - generic [ref=f2e72]:
              - generic "Repository & environment" [ref=f2e73]
              - generic "Sign in to GitHub login 2" [ref=f2e74]
              - generic [ref=f2e75]: Blocked
        - button "Expand Repository & environment" [ref=f2e77]
      - generic [ref=f2e81] [cursor=pointer]:
        - heading [level=3] [ref=f2e82]:
          - button "Azure Login Sign in to Azure Ready" [ref=f2e83]:
            - generic [ref=f2e86]:
              - generic "Azure Login" [ref=f2e87]
              - generic "Sign in to Azure" [ref=f2e88]
              - generic [ref=f2e89]: Ready
        - button "Expand Azure Login" [ref=f2e91]
      - generic [ref=f2e95] [cursor=pointer]:
        - heading [level=3] [ref=f2e96]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=f2e97]:
            - generic [ref=f2e100]:
              - generic "Azure subscription" [ref=f2e101]
              - generic "Azure Login (azure_login_v2)" [ref=f2e102]
              - generic [ref=f2e103]: Blocked
        - button "Expand Azure subscription" [ref=f2e105]
      - generic [ref=f2e109] [cursor=pointer]:
        - heading [level=3] [ref=f2e110]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=f2e111]:
            - generic [ref=f2e114]:
              - generic "GitHub Azure App Registration" [ref=f2e115]
              - generic "Azure Login (azure_login_v2)" [ref=f2e116]
              - generic [ref=f2e117]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f2e119]
      - generic [ref=f2e123] [cursor=pointer]:
        - heading [level=3] [ref=f2e124]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=f2e125]:
            - generic [ref=f2e128]:
              - generic "Private Zeninstaller environment" [ref=f2e129]
              - generic "Azure Login (azure_login_v2)" [ref=f2e130]
              - generic [ref=f2e131]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f2e133]
      - generic [ref=f2e137] [cursor=pointer]:
        - heading [level=3] [ref=f2e138]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=f2e139]:
            - generic [ref=f2e142]:
              - generic "Verify DNS domain" [ref=f2e143]
              - generic "Azure Login (azure_login_v2)" [ref=f2e144]
              - generic [ref=f2e145]: Blocked
        - button "Expand Verify DNS domain" [ref=f2e147]
      - generic [ref=f2e151] [cursor=pointer]:
        - heading [level=3] [ref=f2e152]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=f2e153]:
            - generic [ref=f2e156]:
              - generic "Create admin users" [ref=f2e157]
              - generic "Azure Login (azure_login_v2)" [ref=f2e158]
              - generic [ref=f2e159]: Blocked
        - button "Expand Create admin users" [ref=f2e161]
      - generic [ref=f2e165] [cursor=pointer]:
        - heading [level=3] [ref=f2e166]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=f2e167]:
            - generic [ref=f2e170]:
              - generic "Access pass 2" [ref=f2e171]
              - generic "Sign in with Azure login 2" [ref=f2e172]
              - generic [ref=f2e173]: Blocked
        - button "Expand Access pass 2" [ref=f2e175]
      - generic [ref=f2e179] [cursor=pointer]:
        - heading [level=3] [ref=f2e180]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=f2e181]:
            - generic [ref=f2e184]:
              - generic "Private Zeninstaller GA" [ref=f2e185]
              - generic "Azure Login (azure_login_v2)" [ref=f2e186]
              - generic [ref=f2e187]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f2e189]
      - generic [ref=f2e193] [cursor=pointer]:
        - heading [level=3] [ref=f2e194]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=f2e195]:
            - generic [ref=f2e198]:
              - generic "PAW Image Gallery" [ref=f2e199]
              - generic "GitHub Login (github_login_v2)" [ref=f2e200]
              - generic [ref=f2e201]: Blocked
        - button "Expand PAW Image Gallery" [ref=f2e203]
      - generic [ref=f2e207] [cursor=pointer]:
        - heading [level=3] [ref=f2e208]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=f2e209]:
            - generic [ref=f2e212]:
              - generic "PAW Golden Image" [ref=f2e213]
              - generic "GitHub Login (github_login_v2)" [ref=f2e214]
              - generic [ref=f2e215]: Blocked
        - button "Expand PAW Golden Image" [ref=f2e217]
      - generic [ref=f2e221] [cursor=pointer]:
        - heading [level=3] [ref=f2e222]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=f2e223]:
            - generic [ref=f2e226]:
              - generic "PAW Azure Virtual Desktop" [ref=f2e227]
              - generic "GitHub Login (github_login_v2)" [ref=f2e228]
              - generic [ref=f2e229]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f2e231]
      - generic [ref=f2e235] [cursor=pointer]:
        - heading [level=3] [ref=f2e236]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=f2e237]:
            - generic [ref=f2e240]:
              - generic "AWS App Registration" [ref=f2e241]
              - generic "Azure Login (azure_login_v2)" [ref=f2e242]
              - generic [ref=f2e243]: Blocked
        - button "Expand AWS App Registration" [ref=f2e245]
      - generic [ref=f2e249] [cursor=pointer]:
        - heading [level=3] [ref=f2e250]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=f2e251]:
            - generic [ref=f2e254]:
              - generic "AWS Single Sign-on Stack" [ref=f2e255]
              - generic "Azure Login (azure_login_v2)" [ref=f2e256]
              - generic [ref=f2e257]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f2e259]
      - generic [ref=f2e263] [cursor=pointer]:
        - heading [level=3] [ref=f2e264]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=f2e265]:
            - generic [ref=f2e268]:
              - generic "Azure Subscription Budget GA" [ref=f2e269]
              - generic "GitHub Login (github_login_v2)" [ref=f2e270]
              - generic [ref=f2e271]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f2e273]
      - generic [ref=f2e277] [cursor=pointer]:
        - heading [level=3] [ref=f2e278]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=f2e279]:
            - generic [ref=f2e282]:
              - generic "AWS CloudFront GA" [ref=f2e283]
              - generic "GitHub Login (github_login_v2)" [ref=f2e284]
              - generic [ref=f2e285]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f2e287]
  - contentinfo [ref=f2e290]:
    - generic [ref=f2e292]:
      - button "View keyboard shortcuts" [ref=f2e294] [cursor=pointer]
      - paragraph [ref=f2e296]: Terms of use coming soon.
      - link "Privacy policy" [ref=f2e298] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f2e300] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop-light\Happy-path-signed-out-win32.png, writing actual.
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