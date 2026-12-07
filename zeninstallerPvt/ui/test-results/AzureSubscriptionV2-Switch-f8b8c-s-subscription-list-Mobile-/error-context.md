# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureSubscriptionV2.spec.mts >> Switching tenants resets subscription list [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Mobile\tenant-switch-subscription-win32.png, writing actual.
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
      - generic [ref=e46] [cursor=pointer]:
        - heading [level=3] [ref=e47]:
          - button "Repository & environment mock-user/mock-subscription-switch-mobile · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-subscription-switch-mobile · PROD" [ref=e53]
              - generic [ref=e54]: Complete
        - button "Expand Repository & environment" [ref=e56]
      - generic [ref=e59]:
        - generic [ref=e60] [cursor=pointer]:
          - heading [level=3] [ref=e61]:
            - button "Azure Login mock-user@example.com · Mock second tenant Complete" [expanded] [ref=e62]:
              - generic [ref=e65]:
                - generic "Azure Login" [ref=e66]
                - generic "mock-user@example.com · Mock second tenant" [ref=e67]
                - generic [ref=e68]: Complete
          - generic [ref=e69]:
            - link "Open Entra tenant overview (opens in new tab)" [ref=e71]:
              - /url: https://entra.microsoft.com/#view/Microsoft_AAD_IAM/TenantOverview.ReactView
            - button "Collapse Azure Login" [expanded] [ref=e75]
        - region "Azure Login mock-user@example.com · Mock second tenant Complete" [ref=e81]:
          - generic [ref=e82]:
            - paragraph [ref=e83]: Sign in with a Microsoft account that can access the Entra tenant you want to configure. Choose the tenant here, then select an Azure subscription on the next card. ZenInstaller uses your sign-in to create the app registrations and cloud resources you request. Microsoft handles your password; your authentication token stays in this browser session and is not stored on ZenInstaller's servers.
            - generic [ref=e84]:
              - generic [ref=e85]:
                - paragraph [ref=e86]: Signed in as mock-user@example.com
                - button "Sign out" [ref=e87] [cursor=pointer]
              - generic [ref=e88]:
                - generic [ref=e89]:
                  - generic [ref=e90]: Tenant
                  - link "Find your Tenant ID in Microsoft Entra (opens in new tab)" [ref=e91] [cursor=pointer]:
                    - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/~/Overview
                    - text: Find your Tenant ID in Microsoft Entra
                - generic [ref=e94]:
                  - combobox "Tenant Mock second tenant" [ref=e95] [cursor=pointer]:
                    - paragraph [ref=e96]: Mock second tenant
                  - textbox [aria-hidden]: 00000000-0000-0000-0000-000000000005
                  - group [aria-hidden]
      - generic [ref=e97]:
        - generic [ref=e98] [cursor=pointer]:
          - heading [level=3] [ref=e99]:
            - button "Azure subscription Doesn't match what's saved to GitHub Commit" [expanded] [ref=e100]:
              - generic [ref=e103]:
                - generic "Azure subscription" [ref=e104]
                - generic "Doesn't match what's saved to GitHub" [ref=e105]
                - generic [ref=e106]: Commit
          - generic [ref=e107]:
            - link "Open Azure subscription (opens in new tab)" [ref=e109]:
              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000005/resource/subscriptions/mock-subscription-second/overview
            - button "Collapse Azure subscription" [expanded] [ref=e113]
        - region "Azure subscription Doesn't match what's saved to GitHub Commit" [ref=e119]:
          - generic [ref=e120]:
            - paragraph [ref=e121]: Pick the subscription to deploy into. This is where the resource group, storage account and DNS zone will be created, and it's saved to GitHub so the pipeline uses the same target.
            - generic [ref=e122]:
              - paragraph [ref=e123]: "Tenant: 00000000-0000-0000-0000-000000000005"
              - link "Change on Azure login →" [ref=e124] [cursor=pointer]:
                - /url: "#card-azure_login_v2"
            - generic [ref=e125]:
              - generic [ref=e126]:
                - generic [ref=e127]: Subscription
                - button "Refresh subscriptions" [ref=e128] [cursor=pointer]
              - generic "Subscription" [ref=e129]:
                - combobox [ref=e130] [cursor=pointer]:
                  - paragraph [ref=e131]: Mock second subscription
                - textbox [aria-hidden]: mock-subscription-second
                - group [aria-hidden]
            - generic [ref=e132]:
              - generic [ref=e133]:
                - generic [ref=e134]: Saved to GitHub
                - button "Refresh" [ref=e137] [cursor=pointer]
              - generic [ref=e141]:
                - generic [ref=e143]:
                  - generic [ref=e144]: AZURE_TENANT_ID
                  - generic [ref=e147]:
                    - textbox "AZURE_TENANT_ID" [ref=e148]:
                      - /placeholder: not set
                      - text: 00000000-0000-0000-0000-000000000005
                    - generic [ref=e149]:
                      - button "Clear AZURE_TENANT_ID" [ref=e150] [cursor=pointer]
                      - button "Revert AZURE_TENANT_ID to saved value" [ref=e153] [cursor=pointer]
                    - group [aria-hidden]
                  - img "AZURE_TENANT_ID overwrites a saved value" [ref=e156]:
                    - generic [ref=e157]: overwrites
                - generic [ref=e162]:
                  - generic [ref=e163]: AZURE_SUBSCRIPTION_ID
                  - generic [ref=e165]:
                    - textbox "AZURE_SUBSCRIPTION_ID" [ref=e166]:
                      - /placeholder: not set
                      - text: mock-subscription-second
                    - generic [ref=e167]:
                      - button "Clear AZURE_SUBSCRIPTION_ID" [ref=e168] [cursor=pointer]
                      - button "Revert AZURE_SUBSCRIPTION_ID to saved value" [ref=e171] [cursor=pointer]
                    - group [aria-hidden]
                  - img "AZURE_SUBSCRIPTION_ID overwrites a saved value" [ref=e174]:
                    - generic [ref=e175]: overwrites
              - generic [ref=e179]:
                - generic [ref=e180]:
                  - button "Save 2 variables" [ref=e181] [cursor=pointer]
                  - status [ref=e185]:
                    - paragraph [ref=e189]: Unsaved change — save to apply.
                - link "Manage on GitHub (opens in new tab)" [ref=e190] [cursor=pointer]:
                  - /url: https://github.com/mock-user/mock-subscription-switch-mobile/settings/environments/1001/edit
      - generic [ref=e195] [cursor=pointer]:
        - heading [level=3] [ref=e196]:
          - button "GitHub Azure App Registration Azure subscription (azure_subscription_v2) Blocked" [ref=e197]:
            - generic [ref=e200]:
              - generic "GitHub Azure App Registration" [ref=e201]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e202]
              - generic [ref=e203]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e205]
      - generic [ref=e209] [cursor=pointer]:
        - heading [level=3] [ref=e210]:
          - button "Private Zeninstaller environment Azure subscription (azure_subscription_v2) Blocked" [ref=e211]:
            - generic [ref=e214]:
              - generic "Private Zeninstaller environment" [ref=e215]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e216]
              - generic [ref=e217]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e219]
      - generic [ref=e223] [cursor=pointer]:
        - heading [level=3] [ref=e224]:
          - button "Verify DNS domain Azure subscription (azure_subscription_v2) Blocked" [ref=e225]:
            - generic [ref=e228]:
              - generic "Verify DNS domain" [ref=e229]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e230]
              - generic [ref=e231]: Blocked
        - button "Expand Verify DNS domain" [ref=e233]
      - generic [ref=e237] [cursor=pointer]:
        - heading [level=3] [ref=e238]:
          - button "Create admin users Azure subscription (azure_subscription_v2) Blocked" [ref=e239]:
            - generic [ref=e242]:
              - generic "Create admin users" [ref=e243]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e244]
              - generic [ref=e245]: Blocked
        - button "Expand Create admin users" [ref=e247]
      - generic [ref=e251] [cursor=pointer]:
        - heading [level=3] [ref=e252]:
          - button "Access pass 2 Could not verify user access Error" [ref=e253]:
            - generic [ref=e256]:
              - generic "Access pass 2" [ref=e257]
              - generic "Could not verify user access" [ref=e258]
              - generic [ref=e259]: Error
        - button "Expand Access pass 2" [ref=e261]
      - generic [ref=e265] [cursor=pointer]:
        - heading [level=3] [ref=e266]:
          - button "Private Zeninstaller GA Azure subscription (azure_subscription_v2) Blocked" [ref=e267]:
            - generic [ref=e270]:
              - generic "Private Zeninstaller GA" [ref=e271]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e272]
              - generic [ref=e273]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e275]
      - generic [ref=e279] [cursor=pointer]:
        - heading [level=3] [ref=e280]:
          - button "PAW Image Gallery Azure subscription (azure_subscription_v2) Blocked" [ref=e281]:
            - generic [ref=e284]:
              - generic "PAW Image Gallery" [ref=e285]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e286]
              - generic [ref=e287]: Blocked
        - button "Expand PAW Image Gallery" [ref=e289]
      - generic [ref=e293] [cursor=pointer]:
        - heading [level=3] [ref=e294]:
          - button "PAW Golden Image Azure subscription (azure_subscription_v2) Blocked" [ref=e295]:
            - generic [ref=e298]:
              - generic "PAW Golden Image" [ref=e299]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e300]
              - generic [ref=e301]: Blocked
        - button "Expand PAW Golden Image" [ref=e303]
      - generic [ref=e307] [cursor=pointer]:
        - heading [level=3] [ref=e308]:
          - button "PAW Azure Virtual Desktop Azure subscription (azure_subscription_v2) Blocked" [ref=e309]:
            - generic [ref=e312]:
              - generic "PAW Azure Virtual Desktop" [ref=e313]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e314]
              - generic [ref=e315]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e317]
      - generic [ref=e321] [cursor=pointer]:
        - heading [level=3] [ref=e322]:
          - button "AWS App Registration Azure subscription (azure_subscription_v2) Blocked" [ref=e323]:
            - generic [ref=e326]:
              - generic "AWS App Registration" [ref=e327]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e328]
              - generic [ref=e329]: Blocked
        - button "Expand AWS App Registration" [ref=e331]
      - generic [ref=e335] [cursor=pointer]:
        - heading [level=3] [ref=e336]:
          - button "AWS Single Sign-on Stack Azure subscription (azure_subscription_v2) Blocked" [ref=e337]:
            - generic [ref=e340]:
              - generic "AWS Single Sign-on Stack" [ref=e341]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e342]
              - generic [ref=e343]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e345]
      - generic [ref=e349] [cursor=pointer]:
        - heading [level=3] [ref=e350]:
          - button "Azure Subscription Budget GA Azure subscription (azure_subscription_v2) Blocked" [ref=e351]:
            - generic [ref=e354]:
              - generic "Azure Subscription Budget GA" [ref=e355]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e356]
              - generic [ref=e357]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e359]
      - generic [ref=e363] [cursor=pointer]:
        - heading [level=3] [ref=e364]:
          - button "AWS CloudFront GA Azure subscription (azure_subscription_v2) Blocked" [ref=e365]:
            - generic [ref=e368]:
              - generic "AWS CloudFront GA" [ref=e369]
              - generic "Azure subscription (azure_subscription_v2)" [ref=e370]
              - generic [ref=e371]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e373]
  - contentinfo [ref=e376]:
    - generic [ref=e378]:
      - button "View keyboard shortcuts" [ref=e380] [cursor=pointer]
      - paragraph [ref=e382]: Terms of use coming soon.
      - link "Privacy policy" [ref=e384] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e386] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureSubscriptionV2.spec.mts-snapshots\snapshots\AzureSubscriptionV2\Mobile\tenant-switch-subscription-win32.png, writing actual.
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