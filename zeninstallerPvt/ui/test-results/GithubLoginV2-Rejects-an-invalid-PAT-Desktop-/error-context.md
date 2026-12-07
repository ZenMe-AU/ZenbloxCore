# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: GithubLoginV2.spec.mts >> Rejects an invalid PAT [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop\invalid-pat-win32.png, writing actual.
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
          - heading "Deployment setup progress" [level=2] [ref=e27]
          - 'button "Next step: GitHub Login 2" [ref=e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=e29]
      - generic [ref=e31]:
        - generic [ref=e32] [cursor=pointer]:
          - heading [level=3] [ref=e33]:
            - button "GitHub Login Connect your GitHub account Ready" [expanded] [ref=e34]:
              - generic [ref=e37]:
                - generic "GitHub Login" [ref=e38]
                - generic "Connect your GitHub account" [ref=e39]
                - generic [ref=e40]: Ready
          - generic [ref=e41]:
            - link "Open GitHub sign-in (opens in new tab)" [ref=e43]:
              - /url: https://github.com/login
              - generic [ref=e44]: Open GitHub sign-in
            - button "Collapse GitHub Login" [expanded] [ref=e48]
        - region "GitHub Login Connect your GitHub account Ready" [ref=e54]:
          - generic [ref=e55]:
            - paragraph [ref=e57]:
              - text: Connect your GitHub account so ZenInstaller can create the repository, environment, and secrets needed to deploy Zenblox.
              - link "Need help? Click here" [ref=e58] [cursor=pointer]:
                - /url: http://localhost:5173/Allow_access_to_GitHub
            - group [ref=e60]:
              - button "Backend" [ref=e61] [cursor=pointer]
              - button "Direct (PAT)" [pressed] [ref=e62] [cursor=pointer]
              - button "Sign-Up" [ref=e63] [cursor=pointer]
            - generic [ref=e64]:
              - generic "GitHub Personal Access Token" [ref=e65]:
                - generic [ref=e66]:
                  - textbox "ghp_… or github_pat_…" [invalid] [ref=e67]: not-a-valid-pat
                  - generic [ref=e68]:
                    - button "Clear GitHub Personal Access Token" [ref=e69] [cursor=pointer]
                    - button "Show token" [ref=e72] [cursor=pointer]
                  - group [aria-hidden]
                - alert [ref=e75]: Must be a GitHub PAT (ghp_… or github_pat_…)
              - button "Connect with PAT" [active] [ref=e76] [cursor=pointer]
      - generic [ref=e78] [cursor=pointer]:
        - heading [level=3] [ref=e79]:
          - button "Repository & environment Sign in to GitHub login 2 Blocked" [ref=e80]:
            - generic [ref=e83]:
              - generic "Repository & environment" [ref=e84]
              - generic "Sign in to GitHub login 2" [ref=e85]
              - generic [ref=e86]: Blocked
        - button "Expand Repository & environment" [ref=e88]
      - generic [ref=e92] [cursor=pointer]:
        - heading [level=3] [ref=e93]:
          - button "Azure Login Sign in to Azure Ready" [ref=e94]:
            - generic [ref=e97]:
              - generic "Azure Login" [ref=e98]
              - generic "Sign in to Azure" [ref=e99]
              - generic [ref=e100]: Ready
        - button "Expand Azure Login" [ref=e102]
      - generic [ref=e106] [cursor=pointer]:
        - heading [level=3] [ref=e107]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=e108]:
            - generic [ref=e111]:
              - generic "Azure subscription" [ref=e112]
              - generic "Azure Login (azure_login_v2)" [ref=e113]
              - generic [ref=e114]: Blocked
        - button "Expand Azure subscription" [ref=e116]
      - generic [ref=e120] [cursor=pointer]:
        - heading [level=3] [ref=e121]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=e122]:
            - generic [ref=e125]:
              - generic "GitHub Azure App Registration" [ref=e126]
              - generic "Azure Login (azure_login_v2)" [ref=e127]
              - generic [ref=e128]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e130]
      - generic [ref=e134] [cursor=pointer]:
        - heading [level=3] [ref=e135]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=e136]:
            - generic [ref=e139]:
              - generic "Private Zeninstaller environment" [ref=e140]
              - generic "Azure Login (azure_login_v2)" [ref=e141]
              - generic [ref=e142]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e144]
      - generic [ref=e148] [cursor=pointer]:
        - heading [level=3] [ref=e149]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=e150]:
            - generic [ref=e153]:
              - generic "Verify DNS domain" [ref=e154]
              - generic "Azure Login (azure_login_v2)" [ref=e155]
              - generic [ref=e156]: Blocked
        - button "Expand Verify DNS domain" [ref=e158]
      - generic [ref=e162] [cursor=pointer]:
        - heading [level=3] [ref=e163]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=e164]:
            - generic [ref=e167]:
              - generic "Create admin users" [ref=e168]
              - generic "Azure Login (azure_login_v2)" [ref=e169]
              - generic [ref=e170]: Blocked
        - button "Expand Create admin users" [ref=e172]
      - generic [ref=e176] [cursor=pointer]:
        - heading [level=3] [ref=e177]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=e178]:
            - generic [ref=e181]:
              - generic "Access pass 2" [ref=e182]
              - generic "Sign in with Azure login 2" [ref=e183]
              - generic [ref=e184]: Blocked
        - button "Expand Access pass 2" [ref=e186]
      - generic [ref=e190] [cursor=pointer]:
        - heading [level=3] [ref=e191]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=e192]:
            - generic [ref=e195]:
              - generic "Private Zeninstaller GA" [ref=e196]
              - generic "Azure Login (azure_login_v2)" [ref=e197]
              - generic [ref=e198]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e200]
      - generic [ref=e204] [cursor=pointer]:
        - heading [level=3] [ref=e205]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=e206]:
            - generic [ref=e209]:
              - generic "PAW Image Gallery" [ref=e210]
              - generic "GitHub Login (github_login_v2)" [ref=e211]
              - generic [ref=e212]: Blocked
        - button "Expand PAW Image Gallery" [ref=e214]
      - generic [ref=e218] [cursor=pointer]:
        - heading [level=3] [ref=e219]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=e220]:
            - generic [ref=e223]:
              - generic "PAW Golden Image" [ref=e224]
              - generic "GitHub Login (github_login_v2)" [ref=e225]
              - generic [ref=e226]: Blocked
        - button "Expand PAW Golden Image" [ref=e228]
      - generic [ref=e232] [cursor=pointer]:
        - heading [level=3] [ref=e233]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=e234]:
            - generic [ref=e237]:
              - generic "PAW Azure Virtual Desktop" [ref=e238]
              - generic "GitHub Login (github_login_v2)" [ref=e239]
              - generic [ref=e240]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e242]
      - generic [ref=e246] [cursor=pointer]:
        - heading [level=3] [ref=e247]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=e248]:
            - generic [ref=e251]:
              - generic "AWS App Registration" [ref=e252]
              - generic "Azure Login (azure_login_v2)" [ref=e253]
              - generic [ref=e254]: Blocked
        - button "Expand AWS App Registration" [ref=e256]
      - generic [ref=e260] [cursor=pointer]:
        - heading [level=3] [ref=e261]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=e262]:
            - generic [ref=e265]:
              - generic "AWS Single Sign-on Stack" [ref=e266]
              - generic "Azure Login (azure_login_v2)" [ref=e267]
              - generic [ref=e268]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e270]
      - generic [ref=e274] [cursor=pointer]:
        - heading [level=3] [ref=e275]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=e276]:
            - generic [ref=e279]:
              - generic "Azure Subscription Budget GA" [ref=e280]
              - generic "GitHub Login (github_login_v2)" [ref=e281]
              - generic [ref=e282]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e284]
      - generic [ref=e288] [cursor=pointer]:
        - heading [level=3] [ref=e289]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=e290]:
            - generic [ref=e293]:
              - generic "AWS CloudFront GA" [ref=e294]
              - generic "GitHub Login (github_login_v2)" [ref=e295]
              - generic [ref=e296]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e298]
  - contentinfo [ref=e301]:
    - generic [ref=e303]:
      - button "View keyboard shortcuts" [ref=e305] [cursor=pointer]
      - paragraph [ref=e307]: Terms of use coming soon.
      - link "Privacy policy" [ref=e309] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e311] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\GithubLoginV2.spec.mts-snapshots\snapshots\GithubLoginV2\Desktop\invalid-pat-win32.png, writing actual.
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