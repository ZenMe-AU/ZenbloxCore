# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: PawDeployV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawDeployV2.spec.mts-snapshots\snapshots\PawDeployV2\Desktop-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawDeployV2.spec.mts-snapshots\snapshots\PawDeployV2\Desktop-light\Happy-path-started-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawDeployV2.spec.mts-snapshots\snapshots\PawDeployV2\Desktop-light\Happy-path-end-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - link "Skip to main content" [ref=e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=e6]:
    - generic [aria-hidden] [ref=e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=e8]
    - 'generic "Color scheme: Light. Switch to dark mode." [ref=e10]':
      - 'button "Color scheme: Light. Switch to dark mode." [ref=e11] [cursor=pointer]'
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
          - 'button "Next step: Create admin users 2" [ref=e28] [cursor=pointer]'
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
          - button "Repository & environment mock-user/mock-private · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-private · PROD" [ref=e53]
              - generic [ref=e54]: Complete
        - button "Expand Repository & environment" [ref=e56]
      - generic [ref=e60] [cursor=pointer]:
        - heading [level=3] [ref=e61]:
          - button "Azure Login mock@example.test · Mock tenant Complete" [ref=e62]:
            - generic [ref=e65]:
              - generic "Azure Login" [ref=e66]
              - generic "mock@example.test · Mock tenant" [ref=e67]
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
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e132]:
              - generic [ref=e135]:
                - generic "Create admin users" [ref=e136]
                - generic "3 of 3 groups missing" [ref=e137]
                - generic [ref=e138]: Ready
          - button "Expand Create admin users" [ref=e140]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e144] [cursor=pointer]:
        - heading [level=3] [ref=e145]:
          - button "Access pass 2 Could not verify user access Error" [ref=e146]:
            - generic [ref=e149]:
              - generic "Access pass 2" [ref=e150]
              - generic "Could not verify user access" [ref=e151]
              - generic [ref=e152]: Error
        - button "Expand Access pass 2" [ref=e154]
      - generic [ref=e158] [cursor=pointer]:
        - heading [level=3] [ref=e159]:
          - button "Private Zeninstaller GA Build the backend Ready" [ref=e160]:
            - generic [ref=e163]:
              - generic "Private Zeninstaller GA" [ref=e164]
              - generic "Build the backend" [ref=e165]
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
      - generic [ref=e186] [cursor=pointer]:
        - heading [level=3] [ref=e187]:
          - button "PAW Golden Image Deployed Complete" [ref=e188]:
            - generic [ref=e191]:
              - generic "PAW Golden Image" [ref=e192]
              - generic "Deployed" [ref=e193]
              - generic [ref=e194]: Complete
        - button "Expand PAW Golden Image" [ref=e196]
      - generic [ref=e199]:
        - generic [ref=e200] [cursor=pointer]:
          - heading [level=3] [ref=e201]:
            - button "PAW Azure Virtual Desktop Deployed Complete" [expanded] [ref=e202]:
              - generic [ref=e205]:
                - generic "PAW Azure Virtual Desktop" [ref=e206]
                - generic "Deployed" [ref=e207]
                - generic [ref=e208]: Complete
          - generic [ref=e209]:
            - link "Open latest deploy workflow run (opens in new tab)" [ref=e211]:
              - /url: https://github.com/mock-user/mock-private/actions/runs/202
              - generic [ref=e212]: Open latest deploy workflow run
            - button "Collapse PAW Azure Virtual Desktop" [expanded] [ref=e216]
        - region "PAW Azure Virtual Desktop Deployed Complete" [ref=e222]:
          - generic [ref=e223]:
            - paragraph [ref=e224]: Deploys the Azure Virtual Desktop host pool and session host from the newest image version replicated to the region.
            - generic [ref=e225]:
              - generic [ref=e226]:
                - button "Re-deploy" [ref=e227] [cursor=pointer]
                - button "Refresh" [ref=e229] [cursor=pointer]
              - paragraph [ref=e238]: Runs with your own Azure permissions. Once the runner connects, open the sign-in link in the terminal below and enter its code.
              - generic [ref=e239]:
                - status [ref=e240]:
                  - paragraph [ref=e242]: Connected — waiting for the runner
                  - paragraph [ref=e243]: 53dd1faf
                  - button "End terminal session" [ref=e244] [cursor=pointer]: End session
                - generic [ref=e248]:
                  - generic:
                    - textbox "Terminal input"
              - region "Resources" [ref=e271]:
                - generic [ref=e272]:
                  - generic [ref=e273]: Resources
                  - paragraph [ref=e274]: 1 group, 13 items (groups themselves not counted)
                  - button "Collapse all" [ref=e275] [cursor=pointer]
                - generic [ref=e276]:
                  - generic [ref=e277] [cursor=pointer]:
                    - button "paw-hostpool-rg" [expanded] [ref=e278]
                    - paragraph [ref=e281]:
                      - link "paw-hostpool-rg (opens in new tab)" [ref=e282]:
                        - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/overview
                        - text: paw-hostpool-rg
                        - generic [ref=e283]: (opens in new tab)
                    - paragraph [ref=e284]: 13 items
                  - region "paw-hostpool-rg" [ref=e288]:
                    - table [ref=e289]:
                      - rowgroup [ref=e290]:
                        - row [ref=e291]:
                          - columnheader "Resource type" [ref=e292]
                          - columnheader "Resource name" [ref=e293]
                          - columnheader "Status" [ref=e294]
                      - rowgroup [ref=e295]:
                        - row [ref=e296]:
                          - cell "Host pool" [ref=e297]
                          - cell [ref=e298]:
                            - paragraph [ref=e300]:
                              - link "paw-hostpool (opens in new tab)" [ref=e301] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/hostpools/paw-hostpool/overview
                                - text: paw-hostpool
                                - generic [ref=e302]: (opens in new tab)
                          - cell "Exists" [ref=e303]
                        - row [ref=e308]:
                          - cell "Workspace" [ref=e309]
                          - cell [ref=e310]:
                            - paragraph [ref=e312]:
                              - link "privavd-workspace (opens in new tab)" [ref=e313] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/workspaces/privavd-workspace/overview
                                - text: privavd-workspace
                                - generic [ref=e314]: (opens in new tab)
                          - cell "Exists" [ref=e315]
                        - row [ref=e320]:
                          - cell "Desktop application group" [ref=e321]
                          - cell [ref=e322]:
                            - paragraph [ref=e324]:
                              - link "paw-hostpool-Desktop (opens in new tab)" [ref=e325] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/applicationgroups/paw-hostpool-Desktop/overview
                                - text: paw-hostpool-Desktop
                                - generic [ref=e326]: (opens in new tab)
                          - cell "Exists" [ref=e327]
                        - row [ref=e332]:
                          - cell "RemoteApp application group" [ref=e333]
                          - cell [ref=e334]:
                            - paragraph [ref=e336]:
                              - link "paw-hostpool-RemoteApps (opens in new tab)" [ref=e337] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/applicationgroups/paw-hostpool-RemoteApps/overview
                                - text: paw-hostpool-RemoteApps
                                - generic [ref=e338]: (opens in new tab)
                          - cell "Exists" [ref=e339]
                        - row [ref=e344]:
                          - cell "Scaling plan" [ref=e345]
                          - cell [ref=e346]:
                            - paragraph [ref=e348]:
                              - link "paw-hostpool-scaling (opens in new tab)" [ref=e349] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/scalingPlans/paw-hostpool-scaling/overview
                                - text: paw-hostpool-scaling
                                - generic [ref=e350]: (opens in new tab)
                          - cell "Exists" [ref=e351]
                        - row [ref=e356]:
                          - cell "Virtual network" [ref=e357]
                          - cell [ref=e358]:
                            - paragraph [ref=e360]:
                              - link "paw-hostpool-vnet (opens in new tab)" [ref=e361] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/virtualNetworks/paw-hostpool-vnet/overview
                                - text: paw-hostpool-vnet
                                - generic [ref=e362]: (opens in new tab)
                          - cell "Exists" [ref=e363]
                        - row [ref=e368]:
                          - cell "Network security group" [ref=e369]
                          - cell [ref=e370]:
                            - paragraph [ref=e372]:
                              - link "paw-hostpool-session-hosts-nsg (opens in new tab)" [ref=e373] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/networkSecurityGroups/paw-hostpool-session-hosts-nsg/overview
                                - text: paw-hostpool-session-hosts-nsg
                                - generic [ref=e374]: (opens in new tab)
                          - cell "Exists" [ref=e375]
                        - row [ref=e380]:
                          - cell "Private endpoint" [ref=e381]
                          - cell [ref=e382]:
                            - paragraph [ref=e384]:
                              - link "paw-hostpool-connection-pe (opens in new tab)" [ref=e385] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/privateEndpoints/paw-hostpool-connection-pe/overview
                                - text: paw-hostpool-connection-pe
                                - generic [ref=e386]: (opens in new tab)
                          - cell "Exists" [ref=e387]
                        - row [ref=e392]:
                          - cell "Private DNS zone" [ref=e393]
                          - cell [ref=e394]:
                            - paragraph [ref=e396]:
                              - link "privatelink.wvd.microsoft.com (opens in new tab)" [ref=e397] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/privateDnsZones/privatelink.wvd.microsoft.com/overview
                                - text: privatelink.wvd.microsoft.com
                                - generic [ref=e398]: (opens in new tab)
                          - cell "Exists" [ref=e399]
                        - row [ref=e404]:
                          - cell "Session host" [ref=e405]
                          - cell [ref=e406]:
                            - paragraph [ref=e408]:
                              - link "paw-hostpool-1 (opens in new tab)" [ref=e409] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Compute/virtualMachines/paw-hostpool-1/overview
                                - text: paw-hostpool-1
                                - generic [ref=e410]: (opens in new tab)
                          - cell "Exists" [ref=e411]
                        - row [ref=e416]:
                          - cell "Session host OS disk" [ref=e417]
                          - cell [ref=e418]:
                            - paragraph [ref=e420]:
                              - link "paw-hostpool-1-os (opens in new tab)" [ref=e421] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Compute/disks/paw-hostpool-1-os/overview
                                - text: paw-hostpool-1-os
                                - generic [ref=e422]: (opens in new tab)
                          - cell "Exists" [ref=e423]
                        - row [ref=e428]:
                          - cell "Session host network interface" [ref=e429]
                          - cell [ref=e430]:
                            - paragraph [ref=e432]:
                              - link "paw-hostpool-nic-1 (opens in new tab)" [ref=e433] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/networkInterfaces/paw-hostpool-nic-1/overview
                                - text: paw-hostpool-nic-1
                                - generic [ref=e434]: (opens in new tab)
                          - cell "Exists" [ref=e435]
                        - row [ref=e440]:
                          - cell "Session host public IP" [ref=e441]
                          - cell [ref=e442]:
                            - paragraph [ref=e444]:
                              - link "paw-hostpool-pip-1 (opens in new tab)" [ref=e445] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/publicIPAddresses/paw-hostpool-pip-1/overview
                                - text: paw-hostpool-pip-1
                                - generic [ref=e446]: (opens in new tab)
                          - cell "Exists" [ref=e447]
              - generic [ref=e452]:
                - text: Last Deploy
                - generic [ref=e453]:
                  - paragraph [ref=e456]: Deploy succeeded
                  - paragraph [ref=e457]: 1/15/2027, 6:00:00 PM
                  - link "View run on GitHub Actions (opens in new tab)" [ref=e458] [cursor=pointer]:
                    - /url: https://github.com/mock-user/mock-private/actions/runs/202
                    - generic [ref=e459]: View run on GitHub Actions
            - button "View results" [ref=e464] [cursor=pointer]:
              - paragraph [ref=e466]: view results
      - generic [ref=e471] [cursor=pointer]:
        - heading [level=3] [ref=e472]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e473]:
            - generic [ref=e476]:
              - generic "AWS App Registration" [ref=e477]
              - generic "Create admin users (create_admin_users_v2)" [ref=e478]
              - generic [ref=e479]: Blocked
        - button "Expand AWS App Registration" [ref=e481]
      - generic [ref=e485] [cursor=pointer]:
        - heading [level=3] [ref=e486]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e487]:
            - generic [ref=e490]:
              - generic "AWS Single Sign-on Stack" [ref=e491]
              - generic "Create admin users (create_admin_users_v2)" [ref=e492]
              - generic [ref=e493]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e495]
      - generic [ref=e499] [cursor=pointer]:
        - heading [level=3] [ref=e500]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e501]:
            - generic [ref=e504]:
              - generic "Azure Subscription Budget GA" [ref=e505]
              - generic "CONTACT_EMAILS not set" [ref=e506]
              - generic [ref=e507]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e509]
      - generic [ref=e513] [cursor=pointer]:
        - heading [level=3] [ref=e514]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=e515]:
            - generic [ref=e518]:
              - generic "AWS CloudFront GA" [ref=e519]
              - generic "Create admin users (create_admin_users_v2)" [ref=e520]
              - generic [ref=e521]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e523]
  - contentinfo [ref=e526]:
    - generic [ref=e528]:
      - button "View keyboard shortcuts" [ref=e530] [cursor=pointer]
      - paragraph [ref=e532]: Terms of use coming soon.
      - link "Privacy policy" [ref=e534] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e536] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawDeployV2.spec.mts-snapshots\snapshots\PawDeployV2\Desktop-light\Happy-path-end-win32.png, writing actual.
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