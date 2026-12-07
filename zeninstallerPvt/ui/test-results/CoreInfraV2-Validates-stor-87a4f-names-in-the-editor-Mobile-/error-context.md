# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Validates storage names and keeps unavailable names in the editor [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile\storage-name-availability-win32.png, writing actual.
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
          - button "Repository & environment mock-user/mock-core-infra-mobile · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-core-infra-mobile · PROD" [ref=e53]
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
                    - generic [ref=e142]:
                      - generic [ref=e143]:
                        - generic [ref=e144]:
                          - generic [ref=e145]: COMPANY_SHORT_CODE
                          - generic [ref=e148]:
                            - textbox "COMPANY_SHORT_CODE" [ref=e149]:
                              - /placeholder: not set
                              - text: pwtests
                            - button "Clear COMPANY_SHORT_CODE" [ref=e151] [cursor=pointer]
                            - group [aria-hidden]
                        - paragraph [ref=e155]: Used to build Azure resource names, for example acme-law and acmepvt.
                      - generic [ref=e157]:
                        - generic [ref=e158]: DNS Domain
                        - generic [ref=e161]:
                          - textbox "DNS Domain" [ref=e162]:
                            - /placeholder: not set
                            - text: pwtests.example.com
                          - button "Clear DNS Domain" [ref=e164] [cursor=pointer]
                          - group [aria-hidden]
                    - generic [ref=e167]:
                      - generic [ref=e168]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=e169] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-core-infra-mobile/settings/environments/1001/edit
            - region "Create" [ref=e173]:
              - generic [ref=e174]:
                - button "Create private hosting environment" [ref=e175] [cursor=pointer]
                - generic [ref=e177]:
                  - paragraph [ref=e179]: "Location: Australia East"
                  - button "Edit Azure region" [ref=e180] [cursor=pointer]
            - region "Resources to be created" [ref=e183]:
              - generic [ref=e184]:
                - generic [ref=e185]: Resources to be created
                - paragraph [ref=e186]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=e187] [cursor=pointer]
              - generic [ref=e188]:
                - generic [ref=e189] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=e190]
                  - paragraph [ref=e193]: zbcore-pwtests-rg
                  - paragraph [ref=e194]: 4 items
                - region "zbcore-pwtests-rg" [ref=e198]:
                  - table [ref=e199]:
                    - rowgroup [ref=e200]:
                      - row [ref=e201]:
                        - columnheader "Resource type" [ref=e202]
                        - columnheader "Resource name" [ref=e203]
                        - columnheader "Status" [ref=e204]
                    - rowgroup [ref=e205]:
                      - row [ref=e206]:
                        - cell "Log Analytics" [ref=e207]
                        - cell [ref=e208]:
                          - paragraph [ref=e210]: zbcore-pwtests-law
                        - cell "Not created" [ref=e211]
                      - row [ref=e216]:
                        - cell "Storage account" [ref=e217]
                        - cell [ref=e218]:
                          - generic [ref=e219]:
                            - paragraph [ref=e220]: zbcorepwtestsstor
                            - button "Edit Storage account name" [ref=e221] [cursor=pointer]
                        - cell "Not created" [ref=e224]
                      - row [ref=e229]:
                        - cell "State container" [ref=e230]
                        - cell [ref=e231]:
                          - paragraph [ref=e233]: terraformstate
                        - cell "Not created" [ref=e234]
                      - row [ref=e239]:
                        - cell "DNS zone" [ref=e240]
                        - cell [ref=e241]:
                          - paragraph [ref=e243]: pwtests.example.com
                        - cell "Not created" [ref=e244]
              - generic [ref=e249]:
                - generic [ref=e250] [cursor=pointer]:
                  - button "zeninstaller-private-rg" [expanded] [ref=e251]
                  - paragraph [ref=e254]:
                    - link "zeninstaller-private-rg (opens in new tab)" [ref=e255]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/overview
                      - text: zeninstaller-private-rg
                      - generic [ref=e256]: (opens in new tab)
                  - paragraph [ref=e257]: 6 items
                - region "zeninstaller-private-rg" [ref=e261]:
                  - table [ref=e262]:
                    - rowgroup [ref=e263]:
                      - row [ref=e264]:
                        - columnheader "Resource type" [ref=e265]
                        - columnheader "Resource name" [ref=e266]
                        - columnheader "Status" [ref=e267]
                    - rowgroup [ref=e268]:
                      - row [ref=e269]:
                        - cell "Log Analytics" [ref=e270]
                        - cell [ref=e271]:
                          - paragraph [ref=e273]:
                            - link "zeninstaller-private-law (opens in new tab)" [ref=e274] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.OperationalInsights/workspaces/zeninstaller-private-law/overview
                              - text: zeninstaller-private-law
                              - generic [ref=e275]: (opens in new tab)
                        - cell "Exists" [ref=e276]
                      - row [ref=e281]:
                        - cell "Application Insights" [ref=e282]
                        - cell [ref=e283]:
                          - paragraph [ref=e285]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=e286] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=e287]: (opens in new tab)
                        - cell "Exists" [ref=e288]
                      - row [ref=e293]:
                        - cell "Site storage account" [ref=e294]
                        - cell [ref=e295]:
                          - generic [ref=e296]:
                            - paragraph [ref=e297]:
                              - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=e298] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                                - text: zeninstallerpvtwebmocksu
                                - generic [ref=e299]: (opens in new tab)
                            - button "Edit Site storage account name" [ref=e300] [cursor=pointer]
                        - cell "Exists" [ref=e303]
                      - row [ref=e308]:
                        - cell "API storage account" [ref=e309]
                        - cell [ref=e310]:
                          - generic [ref=e311]:
                            - paragraph [ref=e312]: zeninstallerpvtapimocksu
                            - button "Edit API storage account name" [ref=e313] [cursor=pointer]
                        - cell "Not created" [ref=e316]
                      - row [ref=e321]:
                        - cell "Web PubSub" [ref=e322]
                        - cell [ref=e323]:
                          - generic [ref=e324]:
                            - paragraph [ref=e325]: zeninstaller-private-wpubsub-mocksu
                            - button "Edit Web PubSub name" [ref=e326] [cursor=pointer]
                        - cell "Not created" [ref=e329]
                      - row [ref=e334]:
                        - cell "Function App" [ref=e335]
                        - cell [ref=e336]:
                          - generic [ref=e337]:
                            - paragraph [ref=e338]: zeninstaller-private-app-mocksu
                            - button "Edit Function App name" [ref=e339] [cursor=pointer]
                        - cell "Not created" [ref=e342]
              - generic [ref=e347]:
                - generic [ref=e348] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=e349]
                  - paragraph [ref=e352]: Microsoft Entra ID
                  - paragraph [ref=e353]: 3 items
                - region "Microsoft Entra ID" [ref=e357]:
                  - table [ref=e358]:
                    - rowgroup [ref=e359]:
                      - row [ref=e360]:
                        - columnheader "Resource type" [ref=e361]
                        - columnheader "Resource name" [ref=e362]
                        - columnheader "Status" [ref=e363]
                    - rowgroup [ref=e364]:
                      - row [ref=e365]:
                        - cell "Custom domain" [ref=e366]
                        - cell [ref=e367]:
                          - paragraph [ref=e369]: pwtests.example.com
                        - cell "Not created" [ref=e370]
                      - row [ref=e375]:
                        - cell "Sign-in app registration" [ref=e376]
                        - cell [ref=e377]:
                          - paragraph [ref=e379]: Zeninstaller Private
                        - cell "Not created" [ref=e380]
                      - row [ref=e385]:
                        - cell "Web PubSub app registration" [ref=e386]
                        - cell [ref=e387]:
                          - paragraph [ref=e389]: zeninstaller-private-pipeline
                        - cell "Not created" [ref=e390]
            - region "Deployment details" [ref=e395]:
              - button "Deployment details" [expanded] [ref=e396] [cursor=pointer]
              - generic [ref=e403]:
                - button [ref=e405] [cursor=pointer]:
                  - paragraph [ref=e408]: Core infrastructure
                  - paragraph [ref=e409]: 0/9
                  - paragraph [ref=e410]: Pending
                - button [ref=e414] [cursor=pointer]:
                  - paragraph [ref=e417]: DNS & custom domain
                  - paragraph [ref=e418]: 0/5
                  - paragraph [ref=e419]: Pending
                - button [ref=e423] [cursor=pointer]:
                  - paragraph [ref=e426]: Frontend hosting
                  - paragraph [ref=e427]: 0/9
                  - paragraph [ref=e428]: Pending
                - button [ref=e432] [cursor=pointer]:
                  - paragraph [ref=e435]: Backend infrastructure
                  - paragraph [ref=e436]: 0/15
                  - paragraph [ref=e437]: Pending
            - button [ref=e441] [cursor=pointer]:
              - paragraph [ref=e443]: view results
      - generic [ref=e448] [cursor=pointer]:
        - heading [level=3] [ref=e449]:
          - button "Verify DNS domain Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e450]:
            - generic [ref=e453]:
              - generic "Verify DNS domain" [ref=e454]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e455]
              - generic [ref=e456]: Blocked
        - button "Expand Verify DNS domain" [ref=e458]
      - generic [ref=e461]:
        - generic [ref=e462] [cursor=pointer]:
          - heading [level=3] [ref=e463]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e464]:
              - generic [ref=e467]:
                - generic "Create admin users" [ref=e468]
                - generic "3 of 3 groups missing" [ref=e469]
                - generic [ref=e470]: Ready
          - button "Expand Create admin users" [ref=e472]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e476] [cursor=pointer]:
        - heading [level=3] [ref=e477]:
          - button "Access pass 2 Could not verify user access Error" [ref=e478]:
            - generic [ref=e481]:
              - generic "Access pass 2" [ref=e482]
              - generic "Could not verify user access" [ref=e483]
              - generic [ref=e484]: Error
        - button "Expand Access pass 2" [ref=e486]
      - generic [ref=e490] [cursor=pointer]:
        - heading [level=3] [ref=e491]:
          - button "Private Zeninstaller GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e492]:
            - generic [ref=e495]:
              - generic "Private Zeninstaller GA" [ref=e496]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e497]
              - generic [ref=e498]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e500]
      - generic [ref=e504] [cursor=pointer]:
        - heading [level=3] [ref=e505]:
          - button "PAW Image Gallery Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e506]:
            - generic [ref=e509]:
              - generic "PAW Image Gallery" [ref=e510]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e511]
              - generic [ref=e512]: Blocked
        - button "Expand PAW Image Gallery" [ref=e514]
      - generic [ref=e518] [cursor=pointer]:
        - heading [level=3] [ref=e519]:
          - button "PAW Golden Image Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e520]:
            - generic [ref=e523]:
              - generic "PAW Golden Image" [ref=e524]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e525]
              - generic [ref=e526]: Blocked
        - button "Expand PAW Golden Image" [ref=e528]
      - generic [ref=e532] [cursor=pointer]:
        - heading [level=3] [ref=e533]:
          - button "PAW Azure Virtual Desktop Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e534]:
            - generic [ref=e537]:
              - generic "PAW Azure Virtual Desktop" [ref=e538]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e539]
              - generic [ref=e540]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e542]
      - generic [ref=e546] [cursor=pointer]:
        - heading [level=3] [ref=e547]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e548]:
            - generic [ref=e551]:
              - generic "AWS App Registration" [ref=e552]
              - generic "Create admin users (create_admin_users_v2)" [ref=e553]
              - generic [ref=e554]: Blocked
        - button "Expand AWS App Registration" [ref=e556]
      - generic [ref=e560] [cursor=pointer]:
        - heading [level=3] [ref=e561]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e562]:
            - generic [ref=e565]:
              - generic "AWS Single Sign-on Stack" [ref=e566]
              - generic "Create admin users (create_admin_users_v2)" [ref=e567]
              - generic [ref=e568]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e570]
      - generic [ref=e574] [cursor=pointer]:
        - heading [level=3] [ref=e575]:
          - button "Azure Subscription Budget GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e576]:
            - generic [ref=e579]:
              - generic "Azure Subscription Budget GA" [ref=e580]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e581]
              - generic [ref=e582]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e584]
      - generic [ref=e588] [cursor=pointer]:
        - heading [level=3] [ref=e589]:
          - button "AWS CloudFront GA Private Zeninstaller environment (core_infra_v2) Blocked" [ref=e590]:
            - generic [ref=e593]:
              - generic "AWS CloudFront GA" [ref=e594]
              - generic "Private Zeninstaller environment (core_infra_v2)" [ref=e595]
              - generic [ref=e596]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e598]
  - contentinfo [ref=e601]:
    - generic [ref=e603]:
      - button "View keyboard shortcuts" [ref=e605] [cursor=pointer]
      - paragraph [ref=e607]: Terms of use coming soon.
      - link "Privacy policy" [ref=e609] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e611] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile\storage-name-availability-win32.png, writing actual.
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