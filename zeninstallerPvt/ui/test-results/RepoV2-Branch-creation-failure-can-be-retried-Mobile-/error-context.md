# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Branch creation failure can be retried [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Mobile\branch-recovered-win32.png, writing actual.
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
          - 'button "Next step: Azure login 2" [ref=e28] [cursor=pointer]'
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
            - button "Repository & environment mock-user/mock-retry-mobile · PROD Complete" [expanded] [ref=e48]:
              - generic [ref=e51]:
                - generic "Repository & environment" [ref=e52]
                - generic "mock-user/mock-retry-mobile · PROD" [ref=e53]
                - generic [ref=e54]: Complete
          - generic [ref=e55]:
            - link "Open GitHub repository (opens in new tab)" [ref=e57]:
              - /url: https://github.com/mock-user/mock-retry-mobile
            - button "Collapse Repository & environment" [expanded] [ref=e61]
        - region "Repository & environment mock-user/mock-retry-mobile · PROD Complete" [ref=e67]:
          - paragraph [ref=e68]: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
          - generic [ref=e69]:
            - button "Refresh List" [ref=e71] [cursor=pointer]
            - generic [ref=e75]:
              - generic "GitHub account" [ref=e76]:
                - combobox [ref=e77] [cursor=pointer]:
                  - generic [ref=e78]: mock-user
                - textbox [aria-hidden]: "12345"
                - group [aria-hidden]
              - generic [ref=e84]:
                - combobox "Select or type repo name..." [ref=e85]: mock-retry-mobile
                - button "Open" [ref=e87] [cursor=pointer]
                - group [aria-hidden]
            - generic [ref=e90]:
              - generic [ref=e91]: Valid
              - paragraph [ref=e94]: "origin template:"
              - generic [ref=e95]: ZenMe-AU/ZenbloxCore
          - generic [ref=e97]:
            - generic [ref=e98]:
              - paragraph [ref=e99]: Pick the environment to configure. PROD, TEST are configured independently, with their own settings and deployments. PROD is the live deployment; TEST is for validating changes. Everything below applies only to the environment you select.
              - button "Refresh" [ref=e100] [cursor=pointer]
            - generic [ref=e104]:
              - generic [ref=e105]:
                - button "PROD" [pressed] [ref=e106] [cursor=pointer]
                - button "TEST" [ref=e107] [cursor=pointer]
              - link "Manage on GitHub (opens in new tab)" [ref=e108] [cursor=pointer]:
                - /url: https://github.com/mock-user/mock-retry-mobile/settings/environments/1001/edit
      - generic [ref=e113] [cursor=pointer]:
        - heading [level=3] [ref=e114]:
          - button "Azure Login Sign in to Azure Ready" [ref=e115]:
            - generic [ref=e118]:
              - generic "Azure Login" [ref=e119]
              - generic "Sign in to Azure" [ref=e120]
              - generic [ref=e121]: Ready
        - button "Expand Azure Login" [ref=e123]
      - generic [ref=e127] [cursor=pointer]:
        - heading [level=3] [ref=e128]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=e129]:
            - generic [ref=e132]:
              - generic "Azure subscription" [ref=e133]
              - generic "Azure Login (azure_login_v2)" [ref=e134]
              - generic [ref=e135]: Blocked
        - button "Expand Azure subscription" [ref=e137]
      - generic [ref=e141] [cursor=pointer]:
        - heading [level=3] [ref=e142]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=e143]:
            - generic [ref=e146]:
              - generic "GitHub Azure App Registration" [ref=e147]
              - generic "Azure Login (azure_login_v2)" [ref=e148]
              - generic [ref=e149]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e151]
      - generic [ref=e155] [cursor=pointer]:
        - heading [level=3] [ref=e156]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=e157]:
            - generic [ref=e160]:
              - generic "Private Zeninstaller environment" [ref=e161]
              - generic "Azure Login (azure_login_v2)" [ref=e162]
              - generic [ref=e163]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e165]
      - generic [ref=e169] [cursor=pointer]:
        - heading [level=3] [ref=e170]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=e171]:
            - generic [ref=e174]:
              - generic "Verify DNS domain" [ref=e175]
              - generic "Azure Login (azure_login_v2)" [ref=e176]
              - generic [ref=e177]: Blocked
        - button "Expand Verify DNS domain" [ref=e179]
      - generic [ref=e183] [cursor=pointer]:
        - heading [level=3] [ref=e184]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=e185]:
            - generic [ref=e188]:
              - generic "Create admin users" [ref=e189]
              - generic "Azure Login (azure_login_v2)" [ref=e190]
              - generic [ref=e191]: Blocked
        - button "Expand Create admin users" [ref=e193]
      - generic [ref=e197] [cursor=pointer]:
        - heading [level=3] [ref=e198]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=e199]:
            - generic [ref=e202]:
              - generic "Access pass 2" [ref=e203]
              - generic "Sign in with Azure login 2" [ref=e204]
              - generic [ref=e205]: Blocked
        - button "Expand Access pass 2" [ref=e207]
      - generic [ref=e211] [cursor=pointer]:
        - heading [level=3] [ref=e212]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=e213]:
            - generic [ref=e216]:
              - generic "Private Zeninstaller GA" [ref=e217]
              - generic "Azure Login (azure_login_v2)" [ref=e218]
              - generic [ref=e219]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e221]
      - generic [ref=e225] [cursor=pointer]:
        - heading [level=3] [ref=e226]:
          - button "PAW Image Gallery Azure Login (azure_login_v2) Blocked" [ref=e227]:
            - generic [ref=e230]:
              - generic "PAW Image Gallery" [ref=e231]
              - generic "Azure Login (azure_login_v2)" [ref=e232]
              - generic [ref=e233]: Blocked
        - button "Expand PAW Image Gallery" [ref=e235]
      - generic [ref=e239] [cursor=pointer]:
        - heading [level=3] [ref=e240]:
          - button "PAW Golden Image Azure Login (azure_login_v2) Blocked" [ref=e241]:
            - generic [ref=e244]:
              - generic "PAW Golden Image" [ref=e245]
              - generic "Azure Login (azure_login_v2)" [ref=e246]
              - generic [ref=e247]: Blocked
        - button "Expand PAW Golden Image" [ref=e249]
      - generic [ref=e253] [cursor=pointer]:
        - heading [level=3] [ref=e254]:
          - button "PAW Azure Virtual Desktop Azure Login (azure_login_v2) Blocked" [ref=e255]:
            - generic [ref=e258]:
              - generic "PAW Azure Virtual Desktop" [ref=e259]
              - generic "Azure Login (azure_login_v2)" [ref=e260]
              - generic [ref=e261]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e263]
      - generic [ref=e267] [cursor=pointer]:
        - heading [level=3] [ref=e268]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=e269]:
            - generic [ref=e272]:
              - generic "AWS App Registration" [ref=e273]
              - generic "Azure Login (azure_login_v2)" [ref=e274]
              - generic [ref=e275]: Blocked
        - button "Expand AWS App Registration" [ref=e277]
      - generic [ref=e281] [cursor=pointer]:
        - heading [level=3] [ref=e282]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=e283]:
            - generic [ref=e286]:
              - generic "AWS Single Sign-on Stack" [ref=e287]
              - generic "Azure Login (azure_login_v2)" [ref=e288]
              - generic [ref=e289]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e291]
      - generic [ref=e295] [cursor=pointer]:
        - heading [level=3] [ref=e296]:
          - button "Azure Subscription Budget GA Azure Login (azure_login_v2) Blocked" [ref=e297]:
            - generic [ref=e300]:
              - generic "Azure Subscription Budget GA" [ref=e301]
              - generic "Azure Login (azure_login_v2)" [ref=e302]
              - generic [ref=e303]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e305]
      - generic [ref=e309] [cursor=pointer]:
        - heading [level=3] [ref=e310]:
          - button "AWS CloudFront GA Azure Login (azure_login_v2) Blocked" [ref=e311]:
            - generic [ref=e314]:
              - generic "AWS CloudFront GA" [ref=e315]
              - generic "Azure Login (azure_login_v2)" [ref=e316]
              - generic [ref=e317]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e319]
  - contentinfo [ref=e322]:
    - generic [ref=e324]:
      - button "View keyboard shortcuts" [ref=e326] [cursor=pointer]
      - paragraph [ref=e328]: Terms of use coming soon.
      - link "Privacy policy" [ref=e330] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e332] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\RepoV2.spec.mts-snapshots\snapshots\RepoV2\Mobile\branch-recovered-win32.png, writing actual.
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