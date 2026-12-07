# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: GithubLoginV2.spec.mts >> Backend Github Log In [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Mobile\oauth-signed-out-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=f3e4]:
  - link "Skip to main content" [ref=f3e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f3e6]:
    - generic [aria-hidden] [ref=f3e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=f3e8]
    - 'generic "Color scheme: Dark. Switch to system mode." [ref=f3e10]':
      - 'button "Color scheme: Dark. Switch to system mode." [ref=f3e11] [cursor=pointer]'
  - main [ref=f3e14]:
    - generic [ref=f3e15]:
      - paragraph [ref=f3e16]: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
      - list [ref=f3e17]:
        - listitem [ref=f3e18]: A personal email address.
        - listitem [ref=f3e19]: A GitHub account with permission to create a repository in the account or organisation that will own it.
        - listitem [ref=f3e20]:
          - text: An organisation name and domain. You can register the domain with
          - link "GoDaddy (opens in new tab)" [ref=f3e21] [cursor=pointer]:
            - /url: https://www.godaddy.com/
            - text: GoDaddy
          - text: or another provider.
      - paragraph [ref=f3e22]: Complete the cards below in any order; each shows what it needs before it can run.
    - region "Deployment setup progress" [ref=f3e24]:
      - generic [ref=f3e25]:
        - generic [ref=f3e26]:
          - heading "Refreshing latest state" [level=2] [ref=f3e27]
          - status [ref=f3e28]: Finalising refreshed state
        - progressbar "Refreshing latest state for" [ref=f3e29]
      - generic [ref=f3e31]:
        - generic [ref=f3e32] [cursor=pointer]:
          - heading [level=3] [ref=f3e33]:
            - button "GitHub Login Connect your GitHub account Ready" [expanded] [ref=f3e34]:
              - generic [ref=f3e37]:
                - generic "GitHub Login" [ref=f3e38]
                - generic "Connect your GitHub account" [ref=f3e39]
                - generic [ref=f3e40]: Ready
          - generic [ref=f3e41]:
            - link "Open GitHub sign-in (opens in new tab)" [ref=f3e43]:
              - /url: https://github.com/login
            - button "Collapse GitHub Login" [expanded] [active] [ref=f3e47]
        - region "GitHub Login Connect your GitHub account Ready" [ref=f3e53]:
          - generic [ref=f3e54]:
            - paragraph [ref=f3e56]:
              - text: Connect your GitHub account so ZenInstaller can create the repository, environment, and secrets needed to deploy Zenblox.
              - link "Need help? Click here" [ref=f3e57] [cursor=pointer]:
                - /url: http://localhost:5173/Allow_access_to_GitHub
            - generic [ref=f3e58]:
              - group [ref=f3e59]:
                - button "Backend" [pressed] [ref=f3e60] [cursor=pointer]
                - button "Direct (PAT)" [ref=f3e61] [cursor=pointer]
                - button "Sign-Up" [ref=f3e62] [cursor=pointer]
              - paragraph [ref=f3e63]: Backend signs you in through GitHub's OAuth flow and routes GitHub API requests through ZenInstaller's backend; your access token stays in this browser session and is sent with those requests, but is not stored on the server.
            - button "Connect with Backend" [ref=f3e64] [cursor=pointer]
      - generic [ref=f3e66] [cursor=pointer]:
        - heading [level=3] [ref=f3e67]:
          - button "Repository & environment Sign in to GitHub login 2 Blocked" [ref=f3e68]:
            - generic [ref=f3e71]:
              - generic "Repository & environment" [ref=f3e72]
              - generic "Sign in to GitHub login 2" [ref=f3e73]
              - generic [ref=f3e74]: Blocked
        - button "Expand Repository & environment" [ref=f3e76]
      - generic [ref=f3e80] [cursor=pointer]:
        - heading [level=3] [ref=f3e81]:
          - button "Azure Login Sign in to Azure Ready" [ref=f3e82]:
            - generic [ref=f3e85]:
              - generic "Azure Login" [ref=f3e86]
              - generic "Sign in to Azure" [ref=f3e87]
              - generic [ref=f3e88]: Ready
        - button "Expand Azure Login" [ref=f3e90]
      - generic [ref=f3e94] [cursor=pointer]:
        - heading [level=3] [ref=f3e95]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=f3e96]:
            - generic [ref=f3e99]:
              - generic "Azure subscription" [ref=f3e100]
              - generic "Azure Login (azure_login_v2)" [ref=f3e101]
              - generic [ref=f3e102]: Blocked
        - button "Expand Azure subscription" [ref=f3e104]
      - generic [ref=f3e108] [cursor=pointer]:
        - heading [level=3] [ref=f3e109]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=f3e110]:
            - generic [ref=f3e113]:
              - generic "GitHub Azure App Registration" [ref=f3e114]
              - generic "Azure Login (azure_login_v2)" [ref=f3e115]
              - generic [ref=f3e116]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f3e118]
      - generic [ref=f3e122] [cursor=pointer]:
        - heading [level=3] [ref=f3e123]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=f3e124]:
            - generic [ref=f3e127]:
              - generic "Private Zeninstaller environment" [ref=f3e128]
              - generic "Azure Login (azure_login_v2)" [ref=f3e129]
              - generic [ref=f3e130]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f3e132]
      - generic [ref=f3e136] [cursor=pointer]:
        - heading [level=3] [ref=f3e137]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=f3e138]:
            - generic [ref=f3e141]:
              - generic "Verify DNS domain" [ref=f3e142]
              - generic "Azure Login (azure_login_v2)" [ref=f3e143]
              - generic [ref=f3e144]: Blocked
        - button "Expand Verify DNS domain" [ref=f3e146]
      - generic [ref=f3e150] [cursor=pointer]:
        - heading [level=3] [ref=f3e151]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=f3e152]:
            - generic [ref=f3e155]:
              - generic "Create admin users" [ref=f3e156]
              - generic "Azure Login (azure_login_v2)" [ref=f3e157]
              - generic [ref=f3e158]: Blocked
        - button "Expand Create admin users" [ref=f3e160]
      - generic [ref=f3e164] [cursor=pointer]:
        - heading [level=3] [ref=f3e165]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=f3e166]:
            - generic [ref=f3e169]:
              - generic "Access pass 2" [ref=f3e170]
              - generic "Sign in with Azure login 2" [ref=f3e171]
              - generic [ref=f3e172]: Blocked
        - button "Expand Access pass 2" [ref=f3e174]
      - generic [ref=f3e178] [cursor=pointer]:
        - heading [level=3] [ref=f3e179]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=f3e180]:
            - generic [ref=f3e183]:
              - generic "Private Zeninstaller GA" [ref=f3e184]
              - generic "Azure Login (azure_login_v2)" [ref=f3e185]
              - generic [ref=f3e186]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f3e188]
      - generic [ref=f3e192] [cursor=pointer]:
        - heading [level=3] [ref=f3e193]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=f3e194]:
            - generic [ref=f3e197]:
              - generic "PAW Image Gallery" [ref=f3e198]
              - generic "GitHub Login (github_login_v2)" [ref=f3e199]
              - generic [ref=f3e200]: Blocked
        - button "Expand PAW Image Gallery" [ref=f3e202]
      - generic [ref=f3e206] [cursor=pointer]:
        - heading [level=3] [ref=f3e207]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=f3e208]:
            - generic [ref=f3e211]:
              - generic "PAW Golden Image" [ref=f3e212]
              - generic "GitHub Login (github_login_v2)" [ref=f3e213]
              - generic [ref=f3e214]: Blocked
        - button "Expand PAW Golden Image" [ref=f3e216]
      - generic [ref=f3e220] [cursor=pointer]:
        - heading [level=3] [ref=f3e221]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=f3e222]:
            - generic [ref=f3e225]:
              - generic "PAW Azure Virtual Desktop" [ref=f3e226]
              - generic "GitHub Login (github_login_v2)" [ref=f3e227]
              - generic [ref=f3e228]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f3e230]
      - generic [ref=f3e234] [cursor=pointer]:
        - heading [level=3] [ref=f3e235]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=f3e236]:
            - generic [ref=f3e239]:
              - generic "AWS App Registration" [ref=f3e240]
              - generic "Azure Login (azure_login_v2)" [ref=f3e241]
              - generic [ref=f3e242]: Blocked
        - button "Expand AWS App Registration" [ref=f3e244]
      - generic [ref=f3e248] [cursor=pointer]:
        - heading [level=3] [ref=f3e249]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=f3e250]:
            - generic [ref=f3e253]:
              - generic "AWS Single Sign-on Stack" [ref=f3e254]
              - generic "Azure Login (azure_login_v2)" [ref=f3e255]
              - generic [ref=f3e256]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f3e258]
      - generic [ref=f3e262] [cursor=pointer]:
        - heading [level=3] [ref=f3e263]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=f3e264]:
            - generic [ref=f3e267]:
              - generic "Azure Subscription Budget GA" [ref=f3e268]
              - generic "GitHub Login (github_login_v2)" [ref=f3e269]
              - generic [ref=f3e270]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f3e272]
      - generic [ref=f3e276] [cursor=pointer]:
        - heading [level=3] [ref=f3e277]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=f3e278]:
            - generic [ref=f3e281]:
              - generic "AWS CloudFront GA" [ref=f3e282]
              - generic "GitHub Login (github_login_v2)" [ref=f3e283]
              - generic [ref=f3e284]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f3e286]
  - contentinfo [ref=f3e289]:
    - generic [ref=f3e291]:
      - button "View keyboard shortcuts" [ref=f3e293] [cursor=pointer]
      - paragraph [ref=f3e295]: Terms of use coming soon.
      - link "Privacy policy" [ref=f3e297] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f3e299] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Mobile\oauth-signed-out-win32.png, writing actual.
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