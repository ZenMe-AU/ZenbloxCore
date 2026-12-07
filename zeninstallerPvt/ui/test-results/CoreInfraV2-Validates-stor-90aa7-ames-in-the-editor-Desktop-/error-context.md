# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Validates storage names and keeps unavailable names in the editor [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop\storage-name-availability-win32.png, writing actual.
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
          - button "Repository & environment mock-user/mock-core-infra-desktop · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-core-infra-desktop · PROD" [ref=e53]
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
      - generic [ref=e101]:
        - generic [ref=e102] [cursor=pointer]:
          - heading [level=3] [ref=e103]:
            - button "Private Zeninstaller environment Ready to create Ready" [expanded] [ref=e104]:
              - generic [ref=e107]:
                - generic "Private Zeninstaller environment" [ref=e108]
                - generic "Ready to create" [ref=e109]
                - generic [ref=e110]: Ready
          - button "Collapse Private Zeninstaller environment" [expanded] [ref=e112]
        - region "Private Zeninstaller environment Ready to create Ready" [ref=e118]:
          - generic [ref=e119]:
            - paragraph [ref=e120]: "Sets up the core environment for private hosting: Terraform state, your domain, and the private ZenInstaller site with its deployment terminal, all created with one button."
            - region "Core environment" [ref=e121]:
              - generic [ref=e122]:
                - button "collapse" [expanded] [ref=e123] [cursor=pointer]:
                  - paragraph [ref=e125]: hide prerequisites
                - region "Prerequisites" [ref=e132]:
                  - generic [ref=e133]:
                    - generic [ref=e134]:
                      - generic [ref=e135]: Prerequisites
                      - button "Refresh" [ref=e138] [cursor=pointer]
                    - generic [ref=e143]:
                      - generic [ref=e144]:
                        - generic [ref=e145]:
                          - generic [ref=e146]: COMPANY_SHORT_CODE
                          - generic [ref=e149]:
                            - textbox "COMPANY_SHORT_CODE" [ref=e150]:
                              - /placeholder: not set
                              - text: pwtests
                            - button "Clear COMPANY_SHORT_CODE" [ref=e152] [cursor=pointer]
                            - group [aria-hidden]
                        - paragraph [ref=e156]: Used to build Azure resource names, for example acme-law and acmepvt.
                      - generic [ref=e158]:
                        - generic [ref=e159]: DNS Domain
                        - generic [ref=e162]:
                          - textbox "DNS Domain" [ref=e163]:
                            - /placeholder: not set
                            - text: pwtests.example.com
                          - button "Clear DNS Domain" [ref=e165] [cursor=pointer]
                          - group [aria-hidden]
                    - generic [ref=e168]:
                      - generic [ref=e169]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=e170] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-core-infra-desktop/settings/environments/1001/edit
                        - generic [ref=e171]: Manage on GitHub
            - region "Create" [ref=e175]:
              - generic [ref=e176]:
                - button "Create private hosting environment" [ref=e177] [cursor=pointer]
                - generic [ref=e179]:
                  - paragraph [ref=e181]: "Location: Australia East"
                  - button "Edit Azure region" [ref=e182] [cursor=pointer]
            - region "Resources to be created" [ref=e185]:
              - generic [ref=e186]:
                - generic [ref=e187]: Resources to be created
                - paragraph [ref=e188]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=e189] [cursor=pointer]
              - generic [ref=e190]:
                - generic [ref=e191] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=e192]
                  - paragraph [ref=e195]: zbcore-pwtests-rg
                  - paragraph [ref=e196]: 4 items
                - region "zbcore-pwtests-rg" [ref=e200]:
                  - table [ref=e201]:
                    - rowgroup [ref=e202]:
                      - row [ref=e203]:
                        - columnheader "Resource type" [ref=e204]
                        - columnheader "Resource name" [ref=e205]
                        - columnheader "Status" [ref=e206]
                    - rowgroup [ref=e207]:
                      - row [ref=e208]:
                        - cell "Log Analytics" [ref=e209]
                        - cell [ref=e210]:
                          - paragraph [ref=e212]: zbcore-pwtests-law
                        - cell "Not created" [ref=e213]
                      - row [ref=e218]:
                        - cell "Storage account" [ref=e219]
                        - cell [ref=e220]:
                          - generic [ref=e221]:
                            - paragraph [ref=e222]: zbcorepwtestsstor
                            - button "Edit Storage account name" [ref=e223] [cursor=pointer]
                        - cell "Not created" [ref=e226]
                      - row [ref=e231]:
                        - cell "State container" [ref=e232]
                        - cell [ref=e233]:
                          - paragraph [ref=e235]: terraformstate
                        - cell "Not created" [ref=e236]
                      - row [ref=e241]:
                        - cell "DNS zone" [ref=e242]
                        - cell [ref=e243]:
                          - paragraph [ref=e245]: pwtests.example.com
                        - cell "Not created" [ref=e246]
              - generic [ref=e251]:
                - generic [ref=e252] [cursor=pointer]:
                  - button "zeninstaller-private-rg" [expanded] [ref=e253]
                  - paragraph [ref=e256]:
                    - link "zeninstaller-private-rg (opens in new tab)" [ref=e257]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/overview
                      - text: zeninstaller-private-rg
                      - generic [ref=e258]: (opens in new tab)
                  - paragraph [ref=e259]: 6 items
                - region "zeninstaller-private-rg" [ref=e263]:
                  - table [ref=e264]:
                    - rowgroup [ref=e265]:
                      - row [ref=e266]:
                        - columnheader "Resource type" [ref=e267]
                        - columnheader "Resource name" [ref=e268]
                        - columnheader "Status" [ref=e269]
                    - rowgroup [ref=e270]:
                      - row [ref=e271]:
                        - cell "Log Analytics" [ref=e272]
                        - cell [ref=e273]:
                          - paragraph [ref=e275]:
                            - link "zeninstaller-private-law (opens in new tab)" [ref=e276] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.OperationalInsights/workspaces/zeninstaller-private-law/overview
                              - text: zeninstaller-private-law
                              - generic [ref=e277]: (opens in new tab)
                        - cell "Exists" [ref=e278]
                      - row [ref=e283]:
                        - cell "Application Insights" [ref=e284]
                        - cell [ref=e285]:
                          - paragraph [ref=e287]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=e288] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=e289]: (opens in new tab)
                        - cell "Exists" [ref=e290]
                      - row [ref=e295]:
                        - cell "Site storage account" [ref=e296]
                        - cell [ref=e297]:
                          - generic [ref=e298]:
                            - paragraph [ref=e299]:
                              - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=e300] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                                - text: zeninstallerpvtwebmocksu
                                - generic [ref=e301]: (opens in new tab)
                            - button "Edit Site storage account name" [ref=e302] [cursor=pointer]
                        - cell "Exists" [ref=e305]
                      - row [ref=e310]:
                        - cell "API storage account" [ref=e311]
                        - cell [ref=e312]:
                          - generic [ref=e313]:
                            - paragraph [ref=e314]: zeninstallerpvtapimocksu
                            - button "Edit API storage account name" [ref=e315] [cursor=pointer]
                        - cell "Not created" [ref=e318]
                      - row [ref=e323]:
                        - cell "Web PubSub" [ref=e324]
                        - cell [ref=e325]:
                          - generic [ref=e326]:
                            - paragraph [ref=e327]: zeninstaller-private-wpubsub-mocksu
                            - button "Edit Web PubSub name" [ref=e328] [cursor=pointer]
                        - cell "Not created" [ref=e331]
                      - row [ref=e336]:
                        - cell "Function App" [ref=e337]
                        - cell [ref=e338]:
                          - generic [ref=e339]:
                            - paragraph [ref=e340]: zeninstaller-private-app-mocksu
                            - button "Edit Function App name" [ref=e341] [cursor=pointer]
                        - cell "Not created" [ref=e344]
              - generic [ref=e349]:
                - generic [ref=e350] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=e351]
                  - paragraph [ref=e354]: Microsoft Entra ID
                  - paragraph [ref=e355]: 3 items
                - region "Microsoft Entra ID" [ref=e359]:
                  - table [ref=e360]:
                    - rowgroup [ref=e361]:
                      - row [ref=e362]:
                        - columnheader "Resource type" [ref=e363]
                        - columnheader "Resource name" [ref=e364]
                        - columnheader "Status" [ref=e365]
                    - rowgroup [ref=e366]:
                      - row [ref=e367]:
                        - cell "Custom domain" [ref=e368]
                        - cell [ref=e369]:
                          - paragraph [ref=e371]: pwtests.example.com
                        - cell "Not created" [ref=e372]
                      - row [ref=e377]:
                        - cell "Sign-in app registration" [ref=e378]
                        - cell [ref=e379]:
                          - paragraph [ref=e381]: Zeninstaller Private
                        - cell "Not created" [ref=e382]
                      - row [ref=e387]:
                        - cell "Web PubSub app registration" [ref=e388]
                        - cell [ref=e389]:
                          - paragraph [ref=e391]: zeninstaller-private-pipeline
                        - cell "Not created" [ref=e392]
            - region "Deployment details" [ref=e397]:
              - button "Deployment details" [expanded] [ref=e398] [cursor=pointer]
              - generic [ref=e405]:
                - button [ref=e407] [cursor=pointer]:
                  - paragraph [ref=e410]: Core infrastructure
                  - paragraph [ref=e411]: 0/9
                  - paragraph [ref=e412]: Pending
                - button [ref=e416] [cursor=pointer]:
                  - paragraph [ref=e419]: DNS & custom domain
                  - paragraph [ref=e420]: 0/5
                  - paragraph [ref=e421]: Pending
                - button [ref=e425] [cursor=pointer]:
                  - paragraph [ref=e428]: Frontend hosting
                  - paragraph [ref=e429]: 0/9
                  - paragraph [ref=e430]: Pending
                - button [ref=e434] [cursor=pointer]:
                  - paragraph [ref=e437]: Backend infrastructure
                  - paragraph [ref=e438]: 0/15
                  - paragraph [ref=e439]: Pending
            - button [ref=e443] [cursor=pointer]:
              - paragraph [ref=e445]: view results
      - generic [ref=e450] [cursor=pointer]:
        - heading [level=3] [ref=e451]:
          - button "Verify DNS domain Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e452]:
            - generic [ref=e455]:
              - generic "Verify DNS domain" [ref=e456]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e457]
              - generic [ref=e458]: Blocked
        - button "Expand Verify DNS domain" [ref=e460]
      - generic [ref=e463]:
        - generic [ref=e464] [cursor=pointer]:
          - heading [level=3] [ref=e465]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e466]:
              - generic [ref=e469]:
                - generic "Create admin users" [ref=e470]
                - generic "3 of 3 groups missing" [ref=e471]
                - generic [ref=e472]: Ready
          - button "Expand Create admin users" [ref=e474]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e478] [cursor=pointer]:
        - heading [level=3] [ref=e479]:
          - button "Access pass 2 Could not verify user access Error" [ref=e480]:
            - generic [ref=e483]:
              - generic "Access pass 2" [ref=e484]
              - generic "Could not verify user access" [ref=e485]
              - generic [ref=e486]: Error
        - button "Expand Access pass 2" [ref=e488]
      - generic [ref=e492] [cursor=pointer]:
        - heading [level=3] [ref=e493]:
          - button "Private Zeninstaller GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e494]:
            - generic [ref=e497]:
              - generic "Private Zeninstaller GA" [ref=e498]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e499]
              - generic [ref=e500]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e502]
      - generic [ref=e506] [cursor=pointer]:
        - heading [level=3] [ref=e507]:
          - button "PAW Image Gallery Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e508]:
            - generic [ref=e511]:
              - generic "PAW Image Gallery" [ref=e512]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e513]
              - generic [ref=e514]: Blocked
        - button "Expand PAW Image Gallery" [ref=e516]
      - generic [ref=e520] [cursor=pointer]:
        - heading [level=3] [ref=e521]:
          - button "PAW Golden Image Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e522]:
            - generic [ref=e525]:
              - generic "PAW Golden Image" [ref=e526]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e527]
              - generic [ref=e528]: Blocked
        - button "Expand PAW Golden Image" [ref=e530]
      - generic [ref=e534] [cursor=pointer]:
        - heading [level=3] [ref=e535]:
          - button "PAW Azure Virtual Desktop Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e536]:
            - generic [ref=e539]:
              - generic "PAW Azure Virtual Desktop" [ref=e540]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e541]
              - generic [ref=e542]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e544]
      - generic [ref=e548] [cursor=pointer]:
        - heading [level=3] [ref=e549]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e550]:
            - generic [ref=e553]:
              - generic "AWS App Registration" [ref=e554]
              - generic "Create admin users (create_admin_users_v2)" [ref=e555]
              - generic [ref=e556]: Blocked
        - button "Expand AWS App Registration" [ref=e558]
      - generic [ref=e562] [cursor=pointer]:
        - heading [level=3] [ref=e563]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e564]:
            - generic [ref=e567]:
              - generic "AWS Single Sign-on Stack" [ref=e568]
              - generic "Create admin users (create_admin_users_v2)" [ref=e569]
              - generic [ref=e570]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e572]
      - generic [ref=e576] [cursor=pointer]:
        - heading [level=3] [ref=e577]:
          - button "Azure Subscription Budget GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e578]:
            - generic [ref=e581]:
              - generic "Azure Subscription Budget GA" [ref=e582]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e583]
              - generic [ref=e584]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e586]
      - generic [ref=e590] [cursor=pointer]:
        - heading [level=3] [ref=e591]:
          - button "AWS CloudFront GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e592]:
            - generic [ref=e595]:
              - generic "AWS CloudFront GA" [ref=e596]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e597]
              - generic [ref=e598]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e600]
  - contentinfo [ref=e603]:
    - generic [ref=e605]:
      - button "View keyboard shortcuts" [ref=e607] [cursor=pointer]
      - paragraph [ref=e609]: Terms of use coming soon.
      - link "Privacy policy" [ref=e611] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e613] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop\storage-name-availability-win32.png, writing actual.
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