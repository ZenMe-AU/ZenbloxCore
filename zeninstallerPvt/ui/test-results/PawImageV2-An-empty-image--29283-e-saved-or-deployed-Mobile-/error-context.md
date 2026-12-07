# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: PawImageV2.spec.mts >> An empty image version cannot be saved or deployed [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawImageV2.spec.mts-snapshots\snapshots\PawImageV2\Mobile\empty-version-win32.png, writing actual.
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
          - 'button "Next step: Private Zeninstaller 2" [ref=e28] [cursor=pointer]'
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
          - button "Repository & environment mock-user/mock-installer-cards · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-installer-cards · PROD" [ref=e53]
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
      - generic [ref=e88] [cursor=pointer]:
        - heading [level=3] [ref=e89]:
          - button "GitHub Azure App Registration App registration ready Complete" [ref=e90]:
            - generic [ref=e93]:
              - generic "GitHub Azure App Registration" [ref=e94]
              - generic "App registration ready" [ref=e95]
              - generic [ref=e96]: Complete
        - button "Expand GitHub Azure App Registration" [ref=e98]
      - generic [ref=e102] [cursor=pointer]:
        - heading [level=3] [ref=e103]:
          - button "Private Zeninstaller environment Complete Complete" [ref=e104]:
            - generic [ref=e107]:
              - generic "Private Zeninstaller environment" [ref=e108]
              - generic "Complete" [ref=e109]
              - generic [ref=e110]: Complete
        - button "Expand Private Zeninstaller environment" [ref=e112]
      - generic [ref=e116] [cursor=pointer]:
        - heading [level=3] [ref=e117]:
          - button "Verify DNS domain Verified · pwtests.example.com Complete" [ref=e118]:
            - generic [ref=e121]:
              - generic "Verify DNS domain" [ref=e122]
              - generic "Verified · pwtests.example.com" [ref=e123]
              - generic [ref=e124]: Complete
        - button "Expand Verify DNS domain" [ref=e126]
      - generic [ref=e129]:
        - generic [ref=e130] [cursor=pointer]:
          - heading [level=3] [ref=e131]:
            - button "Create admin users Admin groups are in Entra Complete" [ref=e132]:
              - generic [ref=e135]:
                - generic "Create admin users" [ref=e136]
                - generic "Admin groups are in Entra" [ref=e137]
                - generic [ref=e138]: Complete
          - button "Expand Create admin users" [ref=e140]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e144] [cursor=pointer]:
        - heading [level=3] [ref=e145]:
          - button "Access pass 2 PrivilegedAccounts membership required Error" [ref=e146]:
            - generic [ref=e149]:
              - generic "Access pass 2" [ref=e150]
              - generic "PrivilegedAccounts membership required" [ref=e151]
              - generic [ref=e152]: Error
        - button "Expand Access pass 2" [ref=e154]
      - generic [ref=e158] [cursor=pointer]:
        - heading [level=3] [ref=e159]:
          - button "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [ref=e160]:
            - generic [ref=e163]:
              - generic "Private Zeninstaller GA" [ref=e164]
              - generic "VITE_GITHUB_CLIENT_ID not set" [ref=e165]
              - generic [ref=e166]: Ready
        - button "Expand Private Zeninstaller GA" [ref=e168]
      - generic [ref=e172] [cursor=pointer]:
        - heading [level=3] [ref=e173]:
          - button "PAW Image Gallery Deployed Complete" [ref=e174]:
            - generic [ref=e177]:
              - generic "PAW Image Gallery" [ref=e178]
              - generic "Deployed" [ref=e179]
              - generic [ref=e180]: Complete
        - button "Expand PAW Image Gallery" [ref=e182]
      - generic [ref=e185]:
        - generic [ref=e186] [cursor=pointer]:
          - heading [level=3] [ref=e187]:
            - button "PAW Golden Image Set TF_VAR_IMAGE_VERSION Ready" [expanded] [ref=e188]:
              - generic [ref=e191]:
                - generic "PAW Golden Image" [ref=e192]
                - generic "Set TF_VAR_IMAGE_VERSION" [ref=e193]
                - generic [ref=e194]: Ready
          - generic [ref=e195]:
            - link "Open deploy workflow in GitHub (opens in new tab)" [ref=e197]:
              - /url: https://github.com/mock-user/mock-installer-cards/actions/workflows/deployPrivAvd.yml
            - button "Collapse PAW Golden Image" [expanded] [ref=e201]
        - region "PAW Golden Image Set TF_VAR_IMAGE_VERSION Ready" [ref=e207]:
          - generic [ref=e208]:
            - paragraph [ref=e209]: Builds the Windows 11 privileged access workstation image with Packer and publishes a new version to the gallery. A build takes about an hour.
            - generic [ref=e210]:
              - generic [ref=e211]:
                - button "Collapse prerequisites" [expanded] [ref=e212] [cursor=pointer]:
                  - paragraph [ref=e214]: hide prerequisites
                - region "Prerequisites" [ref=e221]:
                  - generic [ref=e223]:
                    - generic [ref=e224]:
                      - generic [ref=e225]:
                        - generic [ref=e226]: Prerequisites
                        - status [ref=e227]:
                          - paragraph [ref=e230]: 1 not configured
                      - button "Refresh" [ref=e232] [cursor=pointer]
                    - generic [ref=e236]:
                      - generic [ref=e237]:
                        - generic [ref=e238]:
                          - generic [ref=e239]: TF_VAR_IMAGE_VERSION
                          - generic:
                            - generic:
                              - textbox "TF_VAR_IMAGE_VERSION" [ref=e241]:
                                - /placeholder: not set
                              - group [aria-hidden]
                          - status [ref=e242]: just updated
                        - paragraph [ref=e244]: Major.minor, e.g. 1.0
                      - generic [ref=e245]:
                        - generic [ref=e246]:
                          - generic [ref=e247]: TF_VAR_BUILD_VM_SIZE
                          - generic [ref=e251]:
                            - combobox "TF_VAR_BUILD_VM_SIZE" [ref=e252]: D4s_v5 · 4 vCPU, 16 GiB
                            - button "Open" [ref=e254] [cursor=pointer]
                            - group [aria-hidden]
                        - paragraph [ref=e258]:
                          - link "Available SKUs can be found here (opens in new tab)" [ref=e259] [cursor=pointer]:
                            - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/view/Microsoft_Azure_Compute/SpecPickerV3.ReactView/regionId/australiaeast/subscriptionId/mock-subscription/instanceCount~/1/multiSelect~/false/deployableResourceType/VirtualMachines/deployableOptionCapabilities~/%5B%22changeSize%22%2C%22changeZone%22%2C%22changeRegion%22%5D/platform/Windows/pricingProps~/%7B%22hideCost%22%3Afalse%2C%22pricingPlatform%22%3A%22Windows%22%2C%22showSpotPricing%22%3Afalse%2C%22spotPriority%22%3A%22Regular%22%2C%22thirdPartyProducts%22%3A%5B%5D%7D/specFiltering~/%7B%22excludedSpecIds%22%3A%5B%5D%2C%22securityType%22%3A%22TrustedLaunch%22%2C%22architecture%22%3A%22x64%22%2C%22minDataDiskCount%22%3A0%2C%22hyperVGeneration%22%3A2%2C%22hibernationEnabled%22%3Afalse%2C%22requiresSpot%22%3Afalse%2C%22ultraSSD%22%3Afalse%2C%22disableNonEphemeralSizes%22%3Afalse%2C%22acceleratedNetworkingEnabled%22%3Afalse%2C%22requiresPremiumDisks%22%3Afalse%7D/selectedSpecId/Standard_D4s_v5/showQuotaRequests~/true
                            - text: Available SKUs can be found here
                    - generic [ref=e260]:
                      - generic [ref=e261]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=e262] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-installer-cards/settings/environments/1001/edit
              - generic [ref=e266]:
                - button "Deploy" [disabled]
                - button "Refresh" [ref=e268] [cursor=pointer]
              - paragraph [ref=e277]: Save the Prerequisites to GitHub before deploying.
              - region "Resources to be created" [ref=e278]:
                - generic [ref=e279]:
                  - generic [ref=e280]: Resources to be created
                  - paragraph [ref=e281]: 1 group, 2 items (groups themselves not counted)
                  - button "Collapse all" [ref=e282] [cursor=pointer]
                - generic [ref=e283]:
                  - generic [ref=e284] [cursor=pointer]:
                    - button "paw_gallery" [expanded] [ref=e285]
                    - paragraph [ref=e288]:
                      - link "paw_gallery (opens in new tab)" [ref=e289]:
                        - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw_gallery/overview
                        - text: paw_gallery
                        - generic [ref=e290]: (opens in new tab)
                    - paragraph [ref=e291]: 2 items
                  - region "paw_gallery" [ref=e295]:
                    - table [ref=e296]:
                      - rowgroup [ref=e297]:
                        - row [ref=e298]:
                          - columnheader "Resource type" [ref=e299]
                          - columnheader "Resource name" [ref=e300]
                          - columnheader "Status" [ref=e301]
                      - rowgroup [ref=e302]:
                        - row [ref=e303]:
                          - cell "Image version" [ref=e304]
                          - cell [ref=e305]:
                            - paragraph [ref=e307]: PrivilegedWorkstation/1.0.<build timestamp>
                          - cell "Not created" [ref=e308]
                        - row [ref=e313]:
                          - cell "Storage account" [ref=e314]
                          - cell [ref=e315]:
                            - paragraph [ref=e317]:
                              - link "pawpkgfefe129b62da5e7086 (opens in new tab)" [ref=e318] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw_gallery/providers/Microsoft.Storage/storageAccounts/pawpkgfefe129b62da5e7086/overview
                                - text: pawpkgfefe129b62da5e7086
                                - generic [ref=e319]: (opens in new tab)
                          - cell "Exists" [ref=e320]
      - generic [ref=e326] [cursor=pointer]:
        - heading [level=3] [ref=e327]:
          - button "PAW Azure Virtual Desktop PAW Golden Image (paw_image_v2) Blocked" [ref=e328]:
            - generic [ref=e331]:
              - generic "PAW Azure Virtual Desktop" [ref=e332]
              - generic "PAW Golden Image (paw_image_v2)" [ref=e333]
              - generic [ref=e334]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e336]
      - generic [ref=e340] [cursor=pointer]:
        - heading [level=3] [ref=e341]:
          - button "AWS App Registration Create the AWS console sign-in app Ready" [ref=e342]:
            - generic [ref=e345]:
              - generic "AWS App Registration" [ref=e346]
              - generic "Create the AWS console sign-in app" [ref=e347]
              - generic [ref=e348]: Ready
        - button "Expand AWS App Registration" [ref=e350]
      - generic [ref=e354] [cursor=pointer]:
        - heading [level=3] [ref=e355]:
          - button "AWS Single Sign-on Stack AWS App Registration (aws_sso_v2) Blocked" [ref=e356]:
            - generic [ref=e359]:
              - generic "AWS Single Sign-on Stack" [ref=e360]
              - generic "AWS App Registration (aws_sso_v2)" [ref=e361]
              - generic [ref=e362]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e364]
      - generic [ref=e368] [cursor=pointer]:
        - heading [level=3] [ref=e369]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e370]:
            - generic [ref=e373]:
              - generic "Azure Subscription Budget GA" [ref=e374]
              - generic "CONTACT_EMAILS not set" [ref=e375]
              - generic [ref=e376]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e378]
      - generic [ref=e382] [cursor=pointer]:
        - heading [level=3] [ref=e383]:
          - button "AWS CloudFront GA AWS App Registration (aws_sso_v2) Blocked" [ref=e384]:
            - generic [ref=e387]:
              - generic "AWS CloudFront GA" [ref=e388]
              - generic "AWS App Registration (aws_sso_v2)" [ref=e389]
              - generic [ref=e390]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e392]
  - contentinfo [ref=e395]:
    - generic [ref=e397]:
      - button "View keyboard shortcuts" [ref=e399] [cursor=pointer]
      - paragraph [ref=e401]: Terms of use coming soon.
      - link "Privacy policy" [ref=e403] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e405] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawImageV2.spec.mts-snapshots\snapshots\PawImageV2\Mobile\empty-version-win32.png, writing actual.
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