# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureLoginV2.spec.mts >> Happy path [Mobile-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureLoginV2.spec.mts-snapshots\snapshots\AzureLoginV2\Mobile-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureLoginV2.spec.mts-snapshots\snapshots\AzureLoginV2\Mobile-light\Happy-path-end-win32.png, writing actual.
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
          - 'button "Next step: GitHub Login 2" [ref=f1e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=f1e29]
      - generic [ref=f1e32] [cursor=pointer]:
        - heading [level=3] [ref=f1e33]:
          - button "GitHub Login Connect your GitHub account Ready" [ref=f1e34]:
            - generic [ref=f1e37]:
              - generic "GitHub Login" [ref=f1e38]
              - generic "Connect your GitHub account" [ref=f1e39]
              - generic [ref=f1e40]: Ready
        - button "Expand GitHub Login" [ref=f1e42]
      - generic [ref=f1e46] [cursor=pointer]:
        - heading [level=3] [ref=f1e47]:
          - button "Repository & environment Sign in to GitHub login 2 Blocked" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "Sign in to GitHub login 2" [ref=f1e53]
              - generic [ref=f1e54]: Blocked
        - button "Expand Repository & environment" [ref=f1e56]
      - generic [ref=f1e59]:
        - generic [ref=f1e60] [cursor=pointer]:
          - heading [level=3] [ref=f1e61]:
            - button "Azure Login mock-user@example.com · Mock tenant Complete" [expanded] [ref=f1e62]:
              - generic [ref=f1e65]:
                - generic "Azure Login" [ref=f1e66]
                - generic "mock-user@example.com · Mock tenant" [ref=f1e67]
                - generic [ref=f1e68]: Complete
          - generic [ref=f1e69]:
            - link "Open Entra tenant overview (opens in new tab)" [ref=f1e71]:
              - /url: https://entra.microsoft.com/#view/Microsoft_AAD_IAM/TenantOverview.ReactView
            - button "Collapse Azure Login" [expanded] [ref=f1e75]
        - region "Azure Login mock-user@example.com · Mock tenant Complete" [ref=f1e81]:
          - generic [ref=f1e82]:
            - paragraph [ref=f1e83]: Sign in with a Microsoft account that can access the Entra tenant you want to configure. Choose the tenant here, then select an Azure subscription on the next card. ZenInstaller uses your sign-in to create the app registrations and cloud resources you request. Microsoft handles your password; your authentication token stays in this browser session and is not stored on ZenInstaller's servers.
            - generic [ref=f1e84]:
              - generic [ref=f1e85]:
                - paragraph [ref=f1e86]: Signed in as mock-user@example.com
                - button "Sign out" [ref=f1e87] [cursor=pointer]
              - generic [ref=f1e88]:
                - generic [ref=f1e89]:
                  - generic [ref=f1e90]: Tenant
                  - link "Find your Tenant ID in Microsoft Entra (opens in new tab)" [ref=f1e91] [cursor=pointer]:
                    - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/~/Overview
                    - text: Find your Tenant ID in Microsoft Entra
                - generic [ref=f1e94]:
                  - combobox "Tenant Mock tenant" [ref=f1e95] [cursor=pointer]:
                    - paragraph [ref=f1e96]: Mock tenant
                  - textbox [aria-hidden]: 00000000-0000-0000-0000-000000000001
                  - group [aria-hidden]
      - generic [ref=f1e98] [cursor=pointer]:
        - heading [level=3] [ref=f1e99]:
          - button "Azure subscription GitHub Login (github_login_v2) Blocked" [ref=f1e100]:
            - generic [ref=f1e103]:
              - generic "Azure subscription" [ref=f1e104]
              - generic "GitHub Login (github_login_v2)" [ref=f1e105]
              - generic [ref=f1e106]: Blocked
        - button "Expand Azure subscription" [ref=f1e108]
      - generic [ref=f1e112] [cursor=pointer]:
        - heading [level=3] [ref=f1e113]:
          - button "GitHub Azure App Registration GitHub Login (github_login_v2) Blocked" [ref=f1e114]:
            - generic [ref=f1e117]:
              - generic "GitHub Azure App Registration" [ref=f1e118]
              - generic "GitHub Login (github_login_v2)" [ref=f1e119]
              - generic [ref=f1e120]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f1e122]
      - generic [ref=f1e126] [cursor=pointer]:
        - heading [level=3] [ref=f1e127]:
          - button "Private Zeninstaller environment GitHub Login (github_login_v2) Blocked" [ref=f1e128]:
            - generic [ref=f1e131]:
              - generic "Private Zeninstaller environment" [ref=f1e132]
              - generic "GitHub Login (github_login_v2)" [ref=f1e133]
              - generic [ref=f1e134]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f1e136]
      - generic [ref=f1e140] [cursor=pointer]:
        - heading [level=3] [ref=f1e141]:
          - button "Verify DNS domain GitHub Login (github_login_v2) Blocked" [ref=f1e142]:
            - generic [ref=f1e145]:
              - generic "Verify DNS domain" [ref=f1e146]
              - generic "GitHub Login (github_login_v2)" [ref=f1e147]
              - generic [ref=f1e148]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e150]
      - generic [ref=f1e154] [cursor=pointer]:
        - heading [level=3] [ref=f1e155]:
          - button "Create admin users GitHub Login (github_login_v2) Blocked" [ref=f1e156]:
            - generic [ref=f1e159]:
              - generic "Create admin users" [ref=f1e160]
              - generic "GitHub Login (github_login_v2)" [ref=f1e161]
              - generic [ref=f1e162]: Blocked
        - button "Expand Create admin users" [ref=f1e164]
      - generic [ref=f1e168] [cursor=pointer]:
        - heading [level=3] [ref=f1e169]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e170]:
            - generic [ref=f1e173]:
              - generic "Access pass 2" [ref=f1e174]
              - generic "Could not verify user access" [ref=f1e175]
              - generic [ref=f1e176]: Error
        - button "Expand Access pass 2" [ref=f1e178]
      - generic [ref=f1e182] [cursor=pointer]:
        - heading [level=3] [ref=f1e183]:
          - button "Private Zeninstaller GA GitHub Login (github_login_v2) Blocked" [ref=f1e184]:
            - generic [ref=f1e187]:
              - generic "Private Zeninstaller GA" [ref=f1e188]
              - generic "GitHub Login (github_login_v2)" [ref=f1e189]
              - generic [ref=f1e190]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e192]
      - generic [ref=f1e196] [cursor=pointer]:
        - heading [level=3] [ref=f1e197]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=f1e198]:
            - generic [ref=f1e201]:
              - generic "PAW Image Gallery" [ref=f1e202]
              - generic "GitHub Login (github_login_v2)" [ref=f1e203]
              - generic [ref=f1e204]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e206]
      - generic [ref=f1e210] [cursor=pointer]:
        - heading [level=3] [ref=f1e211]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=f1e212]:
            - generic [ref=f1e215]:
              - generic "PAW Golden Image" [ref=f1e216]
              - generic "GitHub Login (github_login_v2)" [ref=f1e217]
              - generic [ref=f1e218]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e220]
      - generic [ref=f1e224] [cursor=pointer]:
        - heading [level=3] [ref=f1e225]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=f1e226]:
            - generic [ref=f1e229]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e230]
              - generic "GitHub Login (github_login_v2)" [ref=f1e231]
              - generic [ref=f1e232]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e234]
      - generic [ref=f1e238] [cursor=pointer]:
        - heading [level=3] [ref=f1e239]:
          - button "AWS App Registration GitHub Login (github_login_v2) Blocked" [ref=f1e240]:
            - generic [ref=f1e243]:
              - generic "AWS App Registration" [ref=f1e244]
              - generic "GitHub Login (github_login_v2)" [ref=f1e245]
              - generic [ref=f1e246]: Blocked
        - button "Expand AWS App Registration" [ref=f1e248]
      - generic [ref=f1e252] [cursor=pointer]:
        - heading [level=3] [ref=f1e253]:
          - button "AWS Single Sign-on Stack GitHub Login (github_login_v2) Blocked" [ref=f1e254]:
            - generic [ref=f1e257]:
              - generic "AWS Single Sign-on Stack" [ref=f1e258]
              - generic "GitHub Login (github_login_v2)" [ref=f1e259]
              - generic [ref=f1e260]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e262]
      - generic [ref=f1e266] [cursor=pointer]:
        - heading [level=3] [ref=f1e267]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=f1e268]:
            - generic [ref=f1e271]:
              - generic "Azure Subscription Budget GA" [ref=f1e272]
              - generic "GitHub Login (github_login_v2)" [ref=f1e273]
              - generic [ref=f1e274]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e276]
      - generic [ref=f1e280] [cursor=pointer]:
        - heading [level=3] [ref=f1e281]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=f1e282]:
            - generic [ref=f1e285]:
              - generic "AWS CloudFront GA" [ref=f1e286]
              - generic "GitHub Login (github_login_v2)" [ref=f1e287]
              - generic [ref=f1e288]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e290]
  - contentinfo [ref=f1e293]:
    - generic [ref=f1e295]:
      - button "View keyboard shortcuts" [ref=f1e297] [cursor=pointer]
      - paragraph [ref=f1e299]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e301] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e303] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureLoginV2.spec.mts-snapshots\snapshots\AzureLoginV2\Mobile-light\Happy-path-end-win32.png, writing actual.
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