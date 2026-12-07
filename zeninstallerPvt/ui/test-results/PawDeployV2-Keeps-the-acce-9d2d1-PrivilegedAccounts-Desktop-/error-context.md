# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: PawDeployV2.spec.mts >> Keeps the access group fixed to PrivilegedAccounts [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawDeployV2.spec.mts-snapshots\snapshots\PawDeployV2\Desktop\access-group-fixed-win32.png, writing actual.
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
            - button "PAW Azure Virtual Desktop Not deployed Ready" [expanded] [ref=e202]:
              - generic [ref=e205]:
                - generic "PAW Azure Virtual Desktop" [ref=e206]
                - generic "Not deployed" [ref=e207]
                - generic [ref=e208]: Ready
          - generic [ref=e209]:
            - link "Open deploy workflow in GitHub (opens in new tab)" [ref=e211]:
              - /url: https://github.com/mock-user/mock-private/actions/workflows/deployPrivAvd.yml
              - generic [ref=e212]: Open deploy workflow in GitHub
            - button "Collapse PAW Azure Virtual Desktop" [expanded] [active] [ref=e216]
        - region "PAW Azure Virtual Desktop Not deployed Ready" [ref=e222]:
          - generic [ref=e223]:
            - paragraph [ref=e224]: Deploys the Azure Virtual Desktop host pool and session host from the newest image version replicated to the region.
            - generic [ref=e225]:
              - generic [ref=e226]:
                - button "Deploy" [ref=e227] [cursor=pointer]
                - button "Refresh" [ref=e229] [cursor=pointer]
              - paragraph [ref=e238]: Runs with your own Azure permissions. Once the runner connects, open the sign-in link in the terminal below and enter its code.
              - region "Resources to be created" [ref=e239]:
                - generic [ref=e240]:
                  - generic [ref=e241]: Resources to be created
                  - paragraph [ref=e242]: 1 group, 13 items (groups themselves not counted)
                  - button "Collapse all" [ref=e243] [cursor=pointer]
                - generic [ref=e244]:
                  - generic [ref=e245] [cursor=pointer]:
                    - button "paw-hostpool-rg" [expanded] [ref=e246]
                    - paragraph [ref=e249]:
                      - link "paw-hostpool-rg (opens in new tab)" [ref=e250]:
                        - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/overview
                        - text: paw-hostpool-rg
                        - generic [ref=e251]: (opens in new tab)
                    - paragraph [ref=e252]: 13 items
                  - region "paw-hostpool-rg" [ref=e256]:
                    - table [ref=e257]:
                      - rowgroup [ref=e258]:
                        - row [ref=e259]:
                          - columnheader "Resource type" [ref=e260]
                          - columnheader "Resource name" [ref=e261]
                          - columnheader "Status" [ref=e262]
                      - rowgroup [ref=e263]:
                        - row [ref=e264]:
                          - cell "Host pool" [ref=e265]
                          - cell [ref=e266]:
                            - paragraph [ref=e268]:
                              - link "paw-hostpool (opens in new tab)" [ref=e269] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/hostpools/paw-hostpool/overview
                                - text: paw-hostpool
                                - generic [ref=e270]: (opens in new tab)
                          - cell "Exists" [ref=e271]
                        - row [ref=e276]:
                          - cell "Workspace" [ref=e277]
                          - cell [ref=e278]:
                            - paragraph [ref=e280]:
                              - link "privavd-workspace (opens in new tab)" [ref=e281] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/workspaces/privavd-workspace/overview
                                - text: privavd-workspace
                                - generic [ref=e282]: (opens in new tab)
                          - cell "Exists" [ref=e283]
                        - row [ref=e288]:
                          - cell "Desktop application group" [ref=e289]
                          - cell [ref=e290]:
                            - paragraph [ref=e292]:
                              - link "paw-hostpool-Desktop (opens in new tab)" [ref=e293] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/applicationgroups/paw-hostpool-Desktop/overview
                                - text: paw-hostpool-Desktop
                                - generic [ref=e294]: (opens in new tab)
                          - cell "Exists" [ref=e295]
                        - row [ref=e300]:
                          - cell "RemoteApp application group" [ref=e301]
                          - cell [ref=e302]:
                            - paragraph [ref=e304]:
                              - link "paw-hostpool-RemoteApps (opens in new tab)" [ref=e305] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/applicationgroups/paw-hostpool-RemoteApps/overview
                                - text: paw-hostpool-RemoteApps
                                - generic [ref=e306]: (opens in new tab)
                          - cell "Exists" [ref=e307]
                        - row [ref=e312]:
                          - cell "Scaling plan" [ref=e313]
                          - cell [ref=e314]:
                            - paragraph [ref=e316]:
                              - link "paw-hostpool-scaling (opens in new tab)" [ref=e317] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.DesktopVirtualization/scalingPlans/paw-hostpool-scaling/overview
                                - text: paw-hostpool-scaling
                                - generic [ref=e318]: (opens in new tab)
                          - cell "Exists" [ref=e319]
                        - row [ref=e324]:
                          - cell "Virtual network" [ref=e325]
                          - cell [ref=e326]:
                            - paragraph [ref=e328]:
                              - link "paw-hostpool-vnet (opens in new tab)" [ref=e329] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/virtualNetworks/paw-hostpool-vnet/overview
                                - text: paw-hostpool-vnet
                                - generic [ref=e330]: (opens in new tab)
                          - cell "Exists" [ref=e331]
                        - row [ref=e336]:
                          - cell "Network security group" [ref=e337]
                          - cell [ref=e338]:
                            - paragraph [ref=e340]:
                              - link "paw-hostpool-session-hosts-nsg (opens in new tab)" [ref=e341] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/networkSecurityGroups/paw-hostpool-session-hosts-nsg/overview
                                - text: paw-hostpool-session-hosts-nsg
                                - generic [ref=e342]: (opens in new tab)
                          - cell "Exists" [ref=e343]
                        - row [ref=e348]:
                          - cell "Private endpoint" [ref=e349]
                          - cell [ref=e350]:
                            - paragraph [ref=e352]:
                              - link "paw-hostpool-connection-pe (opens in new tab)" [ref=e353] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/privateEndpoints/paw-hostpool-connection-pe/overview
                                - text: paw-hostpool-connection-pe
                                - generic [ref=e354]: (opens in new tab)
                          - cell "Exists" [ref=e355]
                        - row [ref=e360]:
                          - cell "Private DNS zone" [ref=e361]
                          - cell [ref=e362]:
                            - paragraph [ref=e364]:
                              - link "privatelink.wvd.microsoft.com (opens in new tab)" [ref=e365] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/privateDnsZones/privatelink.wvd.microsoft.com/overview
                                - text: privatelink.wvd.microsoft.com
                                - generic [ref=e366]: (opens in new tab)
                          - cell "Exists" [ref=e367]
                        - row [ref=e372]:
                          - cell "Session host" [ref=e373]
                          - cell [ref=e374]:
                            - paragraph [ref=e376]:
                              - link "paw-hostpool-1 (opens in new tab)" [ref=e377] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Compute/virtualMachines/paw-hostpool-1/overview
                                - text: paw-hostpool-1
                                - generic [ref=e378]: (opens in new tab)
                          - cell "Exists" [ref=e379]
                        - row [ref=e384]:
                          - cell "Session host OS disk" [ref=e385]
                          - cell [ref=e386]:
                            - paragraph [ref=e388]:
                              - link "paw-hostpool-1-os (opens in new tab)" [ref=e389] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Compute/disks/paw-hostpool-1-os/overview
                                - text: paw-hostpool-1-os
                                - generic [ref=e390]: (opens in new tab)
                          - cell "Exists" [ref=e391]
                        - row [ref=e396]:
                          - cell "Session host network interface" [ref=e397]
                          - cell [ref=e398]:
                            - paragraph [ref=e400]:
                              - link "paw-hostpool-nic-1 (opens in new tab)" [ref=e401] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/networkInterfaces/paw-hostpool-nic-1/overview
                                - text: paw-hostpool-nic-1
                                - generic [ref=e402]: (opens in new tab)
                          - cell "Exists" [ref=e403]
                        - row [ref=e408]:
                          - cell "Session host public IP" [ref=e409]
                          - cell [ref=e410]:
                            - paragraph [ref=e412]:
                              - link "paw-hostpool-pip-1 (opens in new tab)" [ref=e413] [cursor=pointer]:
                                - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/paw-hostpool-rg/providers/Microsoft.Network/publicIPAddresses/paw-hostpool-pip-1/overview
                                - text: paw-hostpool-pip-1
                                - generic [ref=e414]: (opens in new tab)
                          - cell "Exists" [ref=e415]
            - button "View results" [ref=e421] [cursor=pointer]:
              - paragraph [ref=e423]: view results
      - generic [ref=e428] [cursor=pointer]:
        - heading [level=3] [ref=e429]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e430]:
            - generic [ref=e433]:
              - generic "AWS App Registration" [ref=e434]
              - generic "Create admin users (create_admin_users_v2)" [ref=e435]
              - generic [ref=e436]: Blocked
        - button "Expand AWS App Registration" [ref=e438]
      - generic [ref=e442] [cursor=pointer]:
        - heading [level=3] [ref=e443]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e444]:
            - generic [ref=e447]:
              - generic "AWS Single Sign-on Stack" [ref=e448]
              - generic "Create admin users (create_admin_users_v2)" [ref=e449]
              - generic [ref=e450]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e452]
      - generic [ref=e456] [cursor=pointer]:
        - heading [level=3] [ref=e457]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e458]:
            - generic [ref=e461]:
              - generic "Azure Subscription Budget GA" [ref=e462]
              - generic "CONTACT_EMAILS not set" [ref=e463]
              - generic [ref=e464]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e466]
      - generic [ref=e470] [cursor=pointer]:
        - heading [level=3] [ref=e471]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=e472]:
            - generic [ref=e475]:
              - generic "AWS CloudFront GA" [ref=e476]
              - generic "Create admin users (create_admin_users_v2)" [ref=e477]
              - generic [ref=e478]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e480]
  - contentinfo [ref=e483]:
    - generic [ref=e485]:
      - button "View keyboard shortcuts" [ref=e487] [cursor=pointer]
      - paragraph [ref=e489]: Terms of use coming soon.
      - link "Privacy policy" [ref=e491] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e493] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PawDeployV2.spec.mts-snapshots\snapshots\PawDeployV2\Desktop\access-group-fixed-win32.png, writing actual.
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