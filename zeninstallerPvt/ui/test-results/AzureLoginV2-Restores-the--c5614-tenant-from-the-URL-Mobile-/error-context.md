# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureLoginV2.spec.mts >> Restores the selected tenant from the URL [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureLoginV2.spec.mts-snapshots\snapshots\AzureLoginV2\Mobile\tenant-restored-win32.png, writing actual.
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
      - generic [ref=f1e97]:
        - generic [ref=f1e98] [cursor=pointer]:
          - heading [level=3] [ref=f1e99]:
            - button "Azure subscription GitHub Login (github_login_v2) Blocked" [expanded] [ref=f1e100]:
              - generic [ref=f1e103]:
                - generic "Azure subscription" [ref=f1e104]
                - generic "GitHub Login (github_login_v2)" [ref=f1e105]
                - generic [ref=f1e106]: Blocked
          - generic [ref=f1e107]:
            - link "Browse Azure subscriptions (opens in new tab)" [ref=f1e109]:
              - /url: https://portal.azure.com/#servicemenu/Microsoft_Azure_Resources/ResourceManager/subscriptions
            - button "Collapse Azure subscription" [expanded] [active] [ref=f1e113]
        - region "Azure subscription GitHub Login (github_login_v2) Blocked" [ref=f1e119]:
          - paragraph [ref=f1e121]: Pick the subscription to deploy into. This is where the resource group, storage account and DNS zone will be created, and it's saved to GitHub so the pipeline uses the same target.
          - generic [ref=f1e122]:
            - paragraph [ref=f1e123]:
              - text: The following prerequisites are incomplete, or
              - button "click here to force unlock this card." [ref=f1e124] [cursor=pointer]
            - button "GitHub Login (github_login_v2)" [ref=f1e125] [cursor=pointer]
            - button "Repository & environment (repo_v2)" [ref=f1e126] [cursor=pointer]
      - generic [ref=f1e128] [cursor=pointer]:
        - heading [level=3] [ref=f1e129]:
          - button "GitHub Azure App Registration GitHub Login (github_login_v2) Blocked" [ref=f1e130]:
            - generic [ref=f1e133]:
              - generic "GitHub Azure App Registration" [ref=f1e134]
              - generic "GitHub Login (github_login_v2)" [ref=f1e135]
              - generic [ref=f1e136]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=f1e138]
      - generic [ref=f1e142] [cursor=pointer]:
        - heading [level=3] [ref=f1e143]:
          - button "Private Zeninstaller environment GitHub Login (github_login_v2) Blocked" [ref=f1e144]:
            - generic [ref=f1e147]:
              - generic "Private Zeninstaller environment" [ref=f1e148]
              - generic "GitHub Login (github_login_v2)" [ref=f1e149]
              - generic [ref=f1e150]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=f1e152]
      - generic [ref=f1e156] [cursor=pointer]:
        - heading [level=3] [ref=f1e157]:
          - button "Verify DNS domain GitHub Login (github_login_v2) Blocked" [ref=f1e158]:
            - generic [ref=f1e161]:
              - generic "Verify DNS domain" [ref=f1e162]
              - generic "GitHub Login (github_login_v2)" [ref=f1e163]
              - generic [ref=f1e164]: Blocked
        - button "Expand Verify DNS domain" [ref=f1e166]
      - generic [ref=f1e170] [cursor=pointer]:
        - heading [level=3] [ref=f1e171]:
          - button "Create admin users GitHub Login (github_login_v2) Blocked" [ref=f1e172]:
            - generic [ref=f1e175]:
              - generic "Create admin users" [ref=f1e176]
              - generic "GitHub Login (github_login_v2)" [ref=f1e177]
              - generic [ref=f1e178]: Blocked
        - button "Expand Create admin users" [ref=f1e180]
      - generic [ref=f1e184] [cursor=pointer]:
        - heading [level=3] [ref=f1e185]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e186]:
            - generic [ref=f1e189]:
              - generic "Access pass 2" [ref=f1e190]
              - generic "Could not verify user access" [ref=f1e191]
              - generic [ref=f1e192]: Error
        - button "Expand Access pass 2" [ref=f1e194]
      - generic [ref=f1e198] [cursor=pointer]:
        - heading [level=3] [ref=f1e199]:
          - button "Private Zeninstaller GA GitHub Login (github_login_v2) Blocked" [ref=f1e200]:
            - generic [ref=f1e203]:
              - generic "Private Zeninstaller GA" [ref=f1e204]
              - generic "GitHub Login (github_login_v2)" [ref=f1e205]
              - generic [ref=f1e206]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=f1e208]
      - generic [ref=f1e212] [cursor=pointer]:
        - heading [level=3] [ref=f1e213]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=f1e214]:
            - generic [ref=f1e217]:
              - generic "PAW Image Gallery" [ref=f1e218]
              - generic "GitHub Login (github_login_v2)" [ref=f1e219]
              - generic [ref=f1e220]: Blocked
        - button "Expand PAW Image Gallery" [ref=f1e222]
      - generic [ref=f1e226] [cursor=pointer]:
        - heading [level=3] [ref=f1e227]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=f1e228]:
            - generic [ref=f1e231]:
              - generic "PAW Golden Image" [ref=f1e232]
              - generic "GitHub Login (github_login_v2)" [ref=f1e233]
              - generic [ref=f1e234]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e236]
      - generic [ref=f1e240] [cursor=pointer]:
        - heading [level=3] [ref=f1e241]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=f1e242]:
            - generic [ref=f1e245]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e246]
              - generic "GitHub Login (github_login_v2)" [ref=f1e247]
              - generic [ref=f1e248]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e250]
      - generic [ref=f1e254] [cursor=pointer]:
        - heading [level=3] [ref=f1e255]:
          - button "AWS App Registration GitHub Login (github_login_v2) Blocked" [ref=f1e256]:
            - generic [ref=f1e259]:
              - generic "AWS App Registration" [ref=f1e260]
              - generic "GitHub Login (github_login_v2)" [ref=f1e261]
              - generic [ref=f1e262]: Blocked
        - button "Expand AWS App Registration" [ref=f1e264]
      - generic [ref=f1e268] [cursor=pointer]:
        - heading [level=3] [ref=f1e269]:
          - button "AWS Single Sign-on Stack GitHub Login (github_login_v2) Blocked" [ref=f1e270]:
            - generic [ref=f1e273]:
              - generic "AWS Single Sign-on Stack" [ref=f1e274]
              - generic "GitHub Login (github_login_v2)" [ref=f1e275]
              - generic [ref=f1e276]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e278]
      - generic [ref=f1e282] [cursor=pointer]:
        - heading [level=3] [ref=f1e283]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=f1e284]:
            - generic [ref=f1e287]:
              - generic "Azure Subscription Budget GA" [ref=f1e288]
              - generic "GitHub Login (github_login_v2)" [ref=f1e289]
              - generic [ref=f1e290]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=f1e292]
      - generic [ref=f1e296] [cursor=pointer]:
        - heading [level=3] [ref=f1e297]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=f1e298]:
            - generic [ref=f1e301]:
              - generic "AWS CloudFront GA" [ref=f1e302]
              - generic "GitHub Login (github_login_v2)" [ref=f1e303]
              - generic [ref=f1e304]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e306]
  - contentinfo [ref=f1e309]:
    - generic [ref=f1e311]:
      - button "View keyboard shortcuts" [ref=f1e313] [cursor=pointer]
      - paragraph [ref=f1e315]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e317] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e319] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureLoginV2.spec.mts-snapshots\snapshots\AzureLoginV2\Mobile\tenant-restored-win32.png, writing actual.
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