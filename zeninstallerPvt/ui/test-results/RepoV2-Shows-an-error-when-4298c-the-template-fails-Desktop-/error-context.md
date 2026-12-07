# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Shows an error when cloning the template fails [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop\clone-failed-win32.png, writing actual.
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
          - heading "Deployment setup progress" [level=2] [ref=e27]
          - 'button "Next step: Repository & environment 2" [ref=e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=e29]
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
            - 'button "Repository & environment Clone failed: Could not clone repository \"mock-user/mock-clone-failure-desktop\": 500 - Mock template generation failure Error" [expanded] [ref=e48]':
              - generic [ref=e51]:
                - generic "Repository & environment" [ref=e52]
                - 'generic "Clone failed: Could not clone repository \"mock-user/mock-clone-failure-desktop\": 500 - Mock template generation failure" [ref=e53]'
                - generic [ref=e54]: Error
          - button "Collapse Repository & environment" [expanded] [ref=e56]
        - 'region "Repository & environment Clone failed: Could not clone repository \"mock-user/mock-clone-failure-desktop\": 500 - Mock template generation failure Error" [ref=e62]':
          - paragraph [ref=e63]: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
          - generic [ref=e64]:
            - button "Refresh List" [ref=e66] [cursor=pointer]
            - generic [ref=e71]:
              - generic "GitHub account" [ref=e72]:
                - combobox [ref=e73] [cursor=pointer]:
                  - generic [ref=e74]: mock-user
                - textbox [aria-hidden]: "12345"
                - group [aria-hidden]
              - generic [ref=e80]:
                - combobox "Select or type repo name..." [ref=e81]: mock-clone-failure-desktop
                - button "Open" [ref=e83] [cursor=pointer]
                - group [aria-hidden]
            - generic [ref=e89]:
              - generic [ref=e90]:
                - paragraph [ref=e91]: Clone from template
                - paragraph [ref=e92]: ZenMe-AU/ZenbloxCore
              - generic [ref=e93]:
                - generic [ref=e94] [cursor=pointer]:
                  - switch "Private repository" [checked] [ref=e97]
                  - paragraph [ref=e100]: Private repository
                - generic [ref=e101] [cursor=pointer]:
                  - switch "Clone all branches" [ref=e104]
                  - paragraph [ref=e109]: Clone all branches
                - generic [ref=e112] [cursor=pointer]:
                  - switch "Create environments" [checked] [ref=e115]
                  - paragraph [ref=e120]: Create environments
              - paragraph [ref=e123]: A private repository is visible only to people with access. “Clone all branches” copies every template branch; otherwise only the default branch is copied. “Create environments” adds PROD and TEST to the new repository.
              - alert [ref=e124]:
                - alert [ref=e127]: "Clone failed: Could not clone repository \"mock-user/mock-clone-failure-desktop\": 500 - Mock template generation failure"
              - button "Clone Repository" [ref=e128] [cursor=pointer]
      - generic [ref=e130] [cursor=pointer]:
        - heading [level=3] [ref=e131]:
          - button "Azure Login Sign in to Azure Ready" [ref=e132]:
            - generic [ref=e135]:
              - generic "Azure Login" [ref=e136]
              - generic "Sign in to Azure" [ref=e137]
              - generic [ref=e138]: Ready
        - button "Expand Azure Login" [ref=e140]
      - generic [ref=e144] [cursor=pointer]:
        - heading [level=3] [ref=e145]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=e146]:
            - generic [ref=e149]:
              - generic "Azure subscription" [ref=e150]
              - generic "Azure Login (azure_login_v2)" [ref=e151]
              - generic [ref=e152]: Blocked
        - button "Expand Azure subscription" [ref=e154]
      - generic [ref=e158] [cursor=pointer]:
        - heading [level=3] [ref=e159]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=e160]:
            - generic [ref=e163]:
              - generic "GitHub Azure App Registration" [ref=e164]
              - generic "Azure Login (azure_login_v2)" [ref=e165]
              - generic [ref=e166]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e168]
      - generic [ref=e172] [cursor=pointer]:
        - heading [level=3] [ref=e173]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=e174]:
            - generic [ref=e177]:
              - generic "Private Zeninstaller environment" [ref=e178]
              - generic "Azure Login (azure_login_v2)" [ref=e179]
              - generic [ref=e180]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e182]
      - generic [ref=e186] [cursor=pointer]:
        - heading [level=3] [ref=e187]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=e188]:
            - generic [ref=e191]:
              - generic "Verify DNS domain" [ref=e192]
              - generic "Azure Login (azure_login_v2)" [ref=e193]
              - generic [ref=e194]: Blocked
        - button "Expand Verify DNS domain" [ref=e196]
      - generic [ref=e200] [cursor=pointer]:
        - heading [level=3] [ref=e201]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=e202]:
            - generic [ref=e205]:
              - generic "Create admin users" [ref=e206]
              - generic "Azure Login (azure_login_v2)" [ref=e207]
              - generic [ref=e208]: Blocked
        - button "Expand Create admin users" [ref=e210]
      - generic [ref=e214] [cursor=pointer]:
        - heading [level=3] [ref=e215]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=e216]:
            - generic [ref=e219]:
              - generic "Access pass 2" [ref=e220]
              - generic "Sign in with Azure login 2" [ref=e221]
              - generic [ref=e222]: Blocked
        - button "Expand Access pass 2" [ref=e224]
      - generic [ref=e228] [cursor=pointer]:
        - heading [level=3] [ref=e229]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=e230]:
            - generic [ref=e233]:
              - generic "Private Zeninstaller GA" [ref=e234]
              - generic "Azure Login (azure_login_v2)" [ref=e235]
              - generic [ref=e236]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e238]
      - generic [ref=e242] [cursor=pointer]:
        - heading [level=3] [ref=e243]:
          - button "PAW Image Gallery Repository & environment (repo_v2) Blocked" [ref=e244]:
            - generic [ref=e247]:
              - generic "PAW Image Gallery" [ref=e248]
              - generic "Repository & environment (repo_v2)" [ref=e249]
              - generic [ref=e250]: Blocked
        - button "Expand PAW Image Gallery" [ref=e252]
      - generic [ref=e256] [cursor=pointer]:
        - heading [level=3] [ref=e257]:
          - button "PAW Golden Image Repository & environment (repo_v2) Blocked" [ref=e258]:
            - generic [ref=e261]:
              - generic "PAW Golden Image" [ref=e262]
              - generic "Repository & environment (repo_v2)" [ref=e263]
              - generic [ref=e264]: Blocked
        - button "Expand PAW Golden Image" [ref=e266]
      - generic [ref=e270] [cursor=pointer]:
        - heading [level=3] [ref=e271]:
          - button "PAW Azure Virtual Desktop Repository & environment (repo_v2) Blocked" [ref=e272]:
            - generic [ref=e275]:
              - generic "PAW Azure Virtual Desktop" [ref=e276]
              - generic "Repository & environment (repo_v2)" [ref=e277]
              - generic [ref=e278]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e280]
      - generic [ref=e284] [cursor=pointer]:
        - heading [level=3] [ref=e285]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=e286]:
            - generic [ref=e289]:
              - generic "AWS App Registration" [ref=e290]
              - generic "Azure Login (azure_login_v2)" [ref=e291]
              - generic [ref=e292]: Blocked
        - button "Expand AWS App Registration" [ref=e294]
      - generic [ref=e298] [cursor=pointer]:
        - heading [level=3] [ref=e299]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=e300]:
            - generic [ref=e303]:
              - generic "AWS Single Sign-on Stack" [ref=e304]
              - generic "Azure Login (azure_login_v2)" [ref=e305]
              - generic [ref=e306]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e308]
      - generic [ref=e312] [cursor=pointer]:
        - heading [level=3] [ref=e313]:
          - button "Azure Subscription Budget GA Repository & environment (repo_v2) Blocked" [ref=e314]:
            - generic [ref=e317]:
              - generic "Azure Subscription Budget GA" [ref=e318]
              - generic "Repository & environment (repo_v2)" [ref=e319]
              - generic [ref=e320]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e322]
      - generic [ref=e326] [cursor=pointer]:
        - heading [level=3] [ref=e327]:
          - button "AWS CloudFront GA Repository & environment (repo_v2) Blocked" [ref=e328]:
            - generic [ref=e331]:
              - generic "AWS CloudFront GA" [ref=e332]
              - generic "Repository & environment (repo_v2)" [ref=e333]
              - generic [ref=e334]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e336]
  - contentinfo [ref=e339]:
    - generic [ref=e341]:
      - button "View keyboard shortcuts" [ref=e343] [cursor=pointer]
      - paragraph [ref=e345]: Terms of use coming soon.
      - link "Privacy policy" [ref=e347] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e349] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Desktop\clone-failed-win32.png, writing actual.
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