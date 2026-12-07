# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AzureAppRegistrationV2.spec.mts >> Recovers from a provisioning failure [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\provisioning-failed-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\provisioning-recovered-win32.png, writing actual.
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
          - 'button "Next step: Private hosting environment 2" [ref=e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=e29]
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
          - button "Repository & environment mock-user/mock-app-provision-retry-desktop · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-app-provision-retry-desktop · PROD" [ref=e53]
              - generic [ref=e54]: Complete
        - button "Expand Repository & environment" [ref=e56]
      - generic [ref=e60] [cursor=pointer]:
        - heading [level=3] [ref=e61]:
          - button "Azure Login mock-user@example.com · Mock tenant Complete" [ref=e62]:
            - generic [ref=e65]:
              - generic "Azure Login" [ref=e66]
              - generic "mock-user@example.com · Mock tenant" [ref=e67]
              - generic [ref=e68]: Complete
        - button "Expand Azure Login" [ref=e70]
      - generic [ref=e74] [cursor=pointer]:
        - heading [level=3] [ref=e75]:
          - button "Azure subscription Mock subscription Complete" [ref=e76]:
            - generic [ref=e79]:
              - generic "Azure subscription" [ref=e80]
              - generic "Mock subscription" [ref=e81]
              - generic [ref=e82]: Complete
        - button "Expand Azure subscription" [ref=e84]
      - generic [ref=e87]:
        - generic [ref=e88] [cursor=pointer]:
          - heading [level=3] [ref=e89]:
            - button "GitHub Azure App Registration App registration ready Complete" [expanded] [ref=e90]:
              - generic [ref=e93]:
                - generic "GitHub Azure App Registration" [ref=e94]
                - generic "App registration ready" [ref=e95]
                - generic [ref=e96]: Complete
          - generic [ref=e97]:
            - link "Open app registration in Azure (opens in new tab)" [ref=e99]:
              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
              - generic [ref=e100]: Open app registration in Azure
            - button "Collapse GitHub Azure App Registration" [expanded] [ref=e104]
        - region "GitHub Azure App Registration App registration ready Complete" [ref=e110]:
          - generic [ref=e111]:
            - paragraph [ref=e112]: Creates a Microsoft Entra app for GitHub Actions to use when previewing Azure changes with Terraform. The app can view resources in the selected subscription, but it can’t change them. ZenInstaller saves its ID in two settings for the selected GitHub environment. Use the remote terminal to apply changes.
            - button "View prerequisites" [ref=e114] [cursor=pointer]:
              - paragraph [ref=e116]: view prerequisites
            - generic [ref=e120]:
              - generic [ref=e125]:
                - paragraph [ref=e126]: Check subscription access to assign RBAC roles
                - generic [ref=e127]: "Status: Done"
              - generic [ref=e132]:
                - paragraph [ref=e133]: Confirm Microsoft permissions
                - generic [ref=e134]: "Status: Skipped"
                - paragraph [ref=e135]: Already granted
              - generic [ref=e140]:
                - paragraph [ref=e141]: Check Microsoft Graph service-principal access
                - generic [ref=e142]: "Status: Done"
                - paragraph [ref=e143]: Read-only service-principal access verified; Graph enforces create permission during the operation.
              - generic [ref=e148]:
                - paragraph [ref=e149]: Create app registration
                - generic [ref=e150]: "Status: Done"
                - paragraph [ref=e151]: 00000000-0000-0000-0000-000000000002
              - generic [ref=e156]:
                - paragraph [ref=e157]: Create service principal
                - generic [ref=e158]: "Status: Done"
                - paragraph [ref=e159]: 00000000-0000-0000-0000-000000000004
              - generic [ref=e164]:
                - paragraph [ref=e165]: Link Azure sign-in to this GitHub repository
                - generic [ref=e166]: "Status: Done"
                - paragraph [ref=e167]: repo:mock-user@12345/mock-app-provision-retry-desktop@987654321
              - generic [ref=e172]:
                - paragraph [ref=e173]: Add federated credentials
                - generic [ref=e174]: "Status: Done"
                - paragraph [ref=e175]: PROD added
              - generic [ref=e180]:
                - paragraph [ref=e181]: Assign RBAC roles
                - generic [ref=e182]: "Status: Done"
                - paragraph [ref=e183]: Mock subscription
              - note [ref=e184]:
                - generic [ref=e187]: If one or more steps fail, try running the process again.
              - button "↩ Try again" [ref=e188] [cursor=pointer]
            - generic [ref=e189]:
              - button "Collapse results" [expanded] [ref=e190] [cursor=pointer]:
                - paragraph [ref=e192]: hide results
              - region "Results" [ref=e199]:
                - generic [ref=e201]:
                  - generic [ref=e202]:
                    - generic [ref=e203]: Saved to GitHub
                    - button "Refresh" [ref=e206] [cursor=pointer]
                  - generic [ref=e211]:
                    - generic [ref=e213]:
                      - generic [ref=e214]: AZURE_CLIENT_ID
                      - generic [ref=e217]:
                        - textbox "AZURE_CLIENT_ID" [ref=e218]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear AZURE_CLIENT_ID" [ref=e220] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=e224]:
                      - generic [ref=e225]: AZURE_PLAN_CLIENT_ID
                      - generic [ref=e228]:
                        - textbox "AZURE_PLAN_CLIENT_ID" [ref=e229]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear AZURE_PLAN_CLIENT_ID" [ref=e231] [cursor=pointer]
                        - group [aria-hidden]
                  - generic [ref=e234]:
                    - generic [ref=e235]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=e236] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-app-provision-retry-desktop/settings/environments/1001/edit
                      - generic [ref=e237]: Manage on GitHub
      - generic [ref=e242] [cursor=pointer]:
        - heading [level=3] [ref=e243]:
          - button "Private Zeninstaller environment Insufficient permissions to continue Error" [ref=e244]:
            - generic [ref=e247]:
              - generic "Private Zeninstaller environment" [ref=e248]
              - generic "Insufficient permissions to continue" [ref=e249]
              - generic [ref=e250]: Error
        - button "Expand Private Zeninstaller environment" [ref=e252]
      - generic [ref=e256] [cursor=pointer]:
        - heading [level=3] [ref=e257]:
          - button "Verify DNS domain Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e258]:
            - generic [ref=e261]:
              - generic "Verify DNS domain" [ref=e262]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e263]
              - generic [ref=e264]: Blocked
        - button "Expand Verify DNS domain" [ref=e266]
      - generic [ref=e269]:
        - generic [ref=e270] [cursor=pointer]:
          - heading [level=3] [ref=e271]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e272]:
              - generic [ref=e275]:
                - generic "Create admin users" [ref=e276]
                - generic "3 of 3 groups missing" [ref=e277]
                - generic [ref=e278]: Ready
          - button "Expand Create admin users" [ref=e280]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e284] [cursor=pointer]:
        - heading [level=3] [ref=e285]:
          - button "Access pass 2 Could not verify user access Error" [ref=e286]:
            - generic [ref=e289]:
              - generic "Access pass 2" [ref=e290]
              - generic "Could not verify user access" [ref=e291]
              - generic [ref=e292]: Error
        - button "Expand Access pass 2" [ref=e294]
      - generic [ref=e298] [cursor=pointer]:
        - heading [level=3] [ref=e299]:
          - button "Private Zeninstaller GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e300]:
            - generic [ref=e303]:
              - generic "Private Zeninstaller GA" [ref=e304]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e305]
              - generic [ref=e306]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e308]
      - generic [ref=e312] [cursor=pointer]:
        - heading [level=3] [ref=e313]:
          - button "PAW Image Gallery Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e314]:
            - generic [ref=e317]:
              - generic "PAW Image Gallery" [ref=e318]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e319]
              - generic [ref=e320]: Blocked
        - button "Expand PAW Image Gallery" [ref=e322]
      - generic [ref=e326] [cursor=pointer]:
        - heading [level=3] [ref=e327]:
          - button "PAW Golden Image Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e328]:
            - generic [ref=e331]:
              - generic "PAW Golden Image" [ref=e332]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e333]
              - generic [ref=e334]: Blocked
        - button "Expand PAW Golden Image" [ref=e336]
      - generic [ref=e340] [cursor=pointer]:
        - heading [level=3] [ref=e341]:
          - button "PAW Azure Virtual Desktop Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e342]:
            - generic [ref=e345]:
              - generic "PAW Azure Virtual Desktop" [ref=e346]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e347]
              - generic [ref=e348]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e350]
      - generic [ref=e354] [cursor=pointer]:
        - heading [level=3] [ref=e355]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e356]:
            - generic [ref=e359]:
              - generic "AWS App Registration" [ref=e360]
              - generic "Create admin users (create_admin_users_v2)" [ref=e361]
              - generic [ref=e362]: Blocked
        - button "Expand AWS App Registration" [ref=e364]
      - generic [ref=e368] [cursor=pointer]:
        - heading [level=3] [ref=e369]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e370]:
            - generic [ref=e373]:
              - generic "AWS Single Sign-on Stack" [ref=e374]
              - generic "Create admin users (create_admin_users_v2)" [ref=e375]
              - generic [ref=e376]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e378]
      - generic [ref=e382] [cursor=pointer]:
        - heading [level=3] [ref=e383]:
          - button "Azure Subscription Budget GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e384]:
            - generic [ref=e387]:
              - generic "Azure Subscription Budget GA" [ref=e388]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e389]
              - generic [ref=e390]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e392]
      - generic [ref=e396] [cursor=pointer]:
        - heading [level=3] [ref=e397]:
          - button "AWS CloudFront GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e398]:
            - generic [ref=e401]:
              - generic "AWS CloudFront GA" [ref=e402]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e403]
              - generic [ref=e404]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e406]
  - contentinfo [ref=e409]:
    - generic [ref=e411]:
      - button "View keyboard shortcuts" [ref=e413] [cursor=pointer]
      - paragraph [ref=e415]: Terms of use coming soon.
      - link "Privacy policy" [ref=e417] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e419] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AzureAppRegistrationV2.spec.mts-snapshots\snapshots\AzureAppRegistrationV2\Desktop\provisioning-recovered-win32.png, writing actual.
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