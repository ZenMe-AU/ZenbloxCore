# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: PawImageV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawImageV2.spec.mts-snapshots\snapshots\PawImageV2\Desktop-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawImageV2.spec.mts-snapshots\snapshots\PawImageV2\Desktop-light\Happy-path-started-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawImageV2.spec.mts-snapshots\snapshots\PawImageV2\Desktop-light\Happy-path-end-win32.png, writing actual.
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
          - 'button "Next step: Private Zeninstaller 2" [ref=f1e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=f1e29]
      - generic [ref=f1e32] [cursor=pointer]:
        - heading [level=3] [ref=f1e33]:
          - button "GitHub Login Signed in as mock-user Complete" [ref=f1e34]:
            - generic [ref=f1e37]:
              - generic "GitHub Login" [ref=f1e38]
              - generic "Signed in as mock-user" [ref=f1e39]
              - generic [ref=f1e40]: Complete
        - button "Expand GitHub Login" [ref=f1e42]
      - generic [ref=f1e46] [cursor=pointer]:
        - heading [level=3] [ref=f1e47]:
          - button "Repository & environment mock-user/mock-installer-cards · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-installer-cards · PROD" [ref=f1e53]
              - generic [ref=f1e54]: Complete
        - button "Expand Repository & environment" [ref=f1e56]
      - generic [ref=f1e60] [cursor=pointer]:
        - heading [level=3] [ref=f1e61]:
          - button "Azure Login mock-user@example.com · Mock tenant Complete" [ref=f1e62]:
            - generic [ref=f1e65]:
              - generic "Azure Login" [ref=f1e66]
              - generic "mock-user@example.com · Mock tenant" [ref=f1e67]
              - generic [ref=f1e68]: Complete
        - button "Expand Azure Login" [ref=f1e70]
      - generic [ref=f1e74] [cursor=pointer]:
        - heading [level=3] [ref=f1e75]:
          - button "Azure subscription Mock subscription Complete" [ref=f1e76]:
            - generic [ref=f1e79]:
              - generic "Azure subscription" [ref=f1e80]
              - generic "Mock subscription" [ref=f1e81]
              - generic [ref=f1e82]: Complete
        - button "Expand Azure subscription" [ref=f1e84]
      - generic [ref=f1e88] [cursor=pointer]:
        - heading [level=3] [ref=f1e89]:
          - button "GitHub Azure App Registration App registration ready Complete" [ref=f1e90]:
            - generic [ref=f1e93]:
              - generic "GitHub Azure App Registration" [ref=f1e94]
              - generic "App registration ready" [ref=f1e95]
              - generic [ref=f1e96]: Complete
        - button "Expand GitHub Azure App Registration" [ref=f1e98]
      - generic [ref=f1e102] [cursor=pointer]:
        - heading [level=3] [ref=f1e103]:
          - button "Private Zeninstaller environment Complete Complete" [ref=f1e104]:
            - generic [ref=f1e107]:
              - generic "Private Zeninstaller environment" [ref=f1e108]
              - generic "Complete" [ref=f1e109]
              - generic [ref=f1e110]: Complete
        - button "Expand Private Zeninstaller environment" [ref=f1e112]
      - generic [ref=f1e116] [cursor=pointer]:
        - heading [level=3] [ref=f1e117]:
          - button "Verify DNS domain Verified · pwtests.example.com Complete" [ref=f1e118]:
            - generic [ref=f1e121]:
              - generic "Verify DNS domain" [ref=f1e122]
              - generic "Verified · pwtests.example.com" [ref=f1e123]
              - generic [ref=f1e124]: Complete
        - button "Expand Verify DNS domain" [ref=f1e126]
      - generic [ref=f1e129]:
        - generic [ref=f1e130] [cursor=pointer]:
          - heading [level=3] [ref=f1e131]:
            - button "Create admin users Admin groups are in Entra Complete" [ref=f1e132]:
              - generic [ref=f1e135]:
                - generic "Create admin users" [ref=f1e136]
                - generic "Admin groups are in Entra" [ref=f1e137]
                - generic [ref=f1e138]: Complete
          - button "Expand Create admin users" [ref=f1e140]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e144] [cursor=pointer]:
        - heading [level=3] [ref=f1e145]:
          - button "Access pass 2 PrivilegedAccounts membership required Error" [ref=f1e146]:
            - generic [ref=f1e149]:
              - generic "Access pass 2" [ref=f1e150]
              - generic "PrivilegedAccounts membership required" [ref=f1e151]
              - generic [ref=f1e152]: Error
        - button "Expand Access pass 2" [ref=f1e154]
      - generic [ref=f1e158] [cursor=pointer]:
        - heading [level=3] [ref=f1e159]:
          - button "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [ref=f1e160]:
            - generic [ref=f1e163]:
              - generic "Private Zeninstaller GA" [ref=f1e164]
              - generic "VITE_GITHUB_CLIENT_ID not set" [ref=f1e165]
              - generic [ref=f1e166]: Ready
        - button "Expand Private Zeninstaller GA" [ref=f1e168]
      - generic [ref=f1e172] [cursor=pointer]:
        - heading [level=3] [ref=f1e173]:
          - button "PAW Image Gallery Deployed Complete" [ref=f1e174]:
            - generic [ref=f1e177]:
              - generic "PAW Image Gallery" [ref=f1e178]
              - generic "Deployed" [ref=f1e179]
              - generic [ref=f1e180]: Complete
        - button "Expand PAW Image Gallery" [ref=f1e182]
      - generic [ref=f1e185]:
        - generic [ref=f1e186] [cursor=pointer]:
          - heading [level=3] [ref=f1e187]:
            - button "PAW Golden Image Deployed Complete" [expanded] [ref=f1e188]:
              - generic [ref=f1e191]:
                - generic "PAW Golden Image" [ref=f1e192]
                - generic "Deployed" [ref=f1e193]
                - generic [ref=f1e194]: Complete
          - generic [ref=f1e195]:
            - link "Open latest deploy workflow run (opens in new tab)" [ref=f1e197]:
              - /url: https://github.com/mock-user/mock-installer-cards/actions/runs/123
              - generic [ref=f1e198]: Open latest deploy workflow run
            - button "Collapse PAW Golden Image" [expanded] [active] [ref=f1e202]
        - region "PAW Golden Image Deployed Complete" [ref=f1e208]:
          - generic [ref=f1e209]:
            - paragraph [ref=f1e210]: Builds the Windows 11 privileged access workstation image with Packer and publishes a new version to the gallery. A build takes about an hour.
            - generic [ref=f1e211]:
              - button "View prerequisites" [ref=f1e213] [cursor=pointer]:
                - paragraph [ref=f1e215]: view prerequisites
              - generic [ref=f1e219]:
                - button "Re-deploy" [ref=f1e220] [cursor=pointer]
                - button "Refresh" [ref=f1e222] [cursor=pointer]
              - paragraph [ref=f1e231]: Runs with your own Azure permissions. Once the runner connects, open the sign-in link in the terminal below and enter its code.
              - region "Resources to be created" [ref=f1e232]:
                - generic [ref=f1e233]:
                  - generic [ref=f1e234]: Resources to be created
                  - paragraph [ref=f1e235]: 1 group, 2 items (groups themselves not counted)
                  - button "Collapse all" [ref=f1e236] [cursor=pointer]
                - generic [ref=f1e237]:
                  - generic [ref=f1e238] [cursor=pointer]:
                    - button "paw_gallery" [expanded] [ref=f1e239]
                    - paragraph [ref=f1e242]:
                      - link "paw_gallery (opens in new tab)" [ref=f1e243]:
                        - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw_gallery/overview
                        - text: paw_gallery
                        - generic [ref=f1e244]: (opens in new tab)
                    - paragraph [ref=f1e245]: 2 items
                  - region "paw_gallery" [ref=f1e249]:
                    - table [ref=f1e250]:
                      - rowgroup [ref=f1e251]:
                        - row [ref=f1e252]:
                          - columnheader "Resource type" [ref=f1e253]
                          - columnheader "Resource name" [ref=f1e254]
                          - columnheader "Status" [ref=f1e255]
                      - rowgroup [ref=f1e256]:
                        - row [ref=f1e257]:
                          - cell "Image version" [ref=f1e258]
                          - cell [ref=f1e259]:
                            - paragraph [ref=f1e261]: PrivilegedWorkstation/1.0.<build timestamp>
                          - cell "Not created" [ref=f1e262]
                        - row [ref=f1e267]:
                          - cell "Storage account" [ref=f1e268]
                          - cell [ref=f1e269]:
                            - paragraph [ref=f1e271]:
                              - link "pawpkgfefe129b62da5e7086 (opens in new tab)" [ref=f1e272] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw_gallery/providers/Microsoft.Storage/storageAccounts/pawpkgfefe129b62da5e7086/overview
                                - text: pawpkgfefe129b62da5e7086
                                - generic [ref=f1e273]: (opens in new tab)
                          - cell "Exists" [ref=f1e274]
              - generic [ref=f1e279]:
                - text: Last Deploy
                - generic [ref=f1e280]:
                  - paragraph [ref=f1e283]: Deploy succeeded
                  - link "View run on GitHub Actions (opens in new tab)" [ref=f1e284] [cursor=pointer]:
                    - /url: https://github.com/mock-user/mock-installer-cards/actions/runs/123
                    - generic [ref=f1e285]: View run on GitHub Actions
      - generic [ref=f1e290] [cursor=pointer]:
        - heading [level=3] [ref=f1e291]:
          - button "PAW Azure Virtual Desktop Not deployed Ready" [ref=f1e292]:
            - generic [ref=f1e295]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e296]
              - generic "Not deployed" [ref=f1e297]
              - generic [ref=f1e298]: Ready
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e300]
      - generic [ref=f1e304] [cursor=pointer]:
        - heading [level=3] [ref=f1e305]:
          - button "AWS App Registration Create the AWS console sign-in app Ready" [ref=f1e306]:
            - generic [ref=f1e309]:
              - generic "AWS App Registration" [ref=f1e310]
              - generic "Create the AWS console sign-in app" [ref=f1e311]
              - generic [ref=f1e312]: Ready
        - button "Expand AWS App Registration" [ref=f1e314]
      - generic [ref=f1e318] [cursor=pointer]:
        - heading [level=3] [ref=f1e319]:
          - button "AWS Single Sign-on Stack AWS App Registration (aws_sso_v2) Blocked" [ref=f1e320]:
            - generic [ref=f1e323]:
              - generic "AWS Single Sign-on Stack" [ref=f1e324]
              - generic "AWS App Registration (aws_sso_v2)" [ref=f1e325]
              - generic [ref=f1e326]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e328]
      - generic [ref=f1e332] [cursor=pointer]:
        - heading [level=3] [ref=f1e333]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=f1e334]:
            - generic [ref=f1e337]:
              - generic "Azure Subscription Budget GA" [ref=f1e338]
              - generic "CONTACT_EMAILS not set" [ref=f1e339]
              - generic [ref=f1e340]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=f1e342]
      - generic [ref=f1e346] [cursor=pointer]:
        - heading [level=3] [ref=f1e347]:
          - button "AWS CloudFront GA AWS App Registration (aws_sso_v2) Blocked" [ref=f1e348]:
            - generic [ref=f1e351]:
              - generic "AWS CloudFront GA" [ref=f1e352]
              - generic "AWS App Registration (aws_sso_v2)" [ref=f1e353]
              - generic [ref=f1e354]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e356]
  - contentinfo [ref=f1e359]:
    - generic [ref=f1e361]:
      - button "View keyboard shortcuts" [ref=f1e363] [cursor=pointer]
      - paragraph [ref=f1e365]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e367] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e369] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawImageV2.spec.mts-snapshots\snapshots\PawImageV2\Desktop-light\Happy-path-end-win32.png, writing actual.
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