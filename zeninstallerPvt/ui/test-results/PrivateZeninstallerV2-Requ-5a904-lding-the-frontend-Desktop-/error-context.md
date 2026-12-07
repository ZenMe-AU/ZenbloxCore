# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: PrivateZeninstallerV2.spec.mts >> Requires the GitHub OAuth client ID before building the frontend [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PrivateZeninstallerV2.spec.mts-snapshots\snapshots\PrivateZeninstallerV2\Desktop\missing-oauth-client-win32.png, writing actual.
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
      - generic [ref=e157]:
        - generic [ref=e158] [cursor=pointer]:
          - heading [level=3] [ref=e159]:
            - button "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [expanded] [ref=e160]:
              - generic [ref=e163]:
                - generic "Private Zeninstaller GA" [ref=e164]
                - generic "VITE_GITHUB_CLIENT_ID not set" [ref=e165]
                - generic [ref=e166]: Ready
          - button "Collapse Private Zeninstaller GA" [expanded] [active] [ref=e168]
        - region "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [ref=e174]:
          - generic [ref=e175]:
            - region [ref=e176]:
              - generic [ref=e177]:
                - heading "Backend Build the backend" [level=4] [ref=e178]:
                  - generic [ref=e183]: Backend
                  - generic [ref=e184]: Build the backend
                - link "Open backend workflow in GitHub (opens in new tab)" [ref=e185] [cursor=pointer]:
                  - /url: https://github.com/mock-user/mock-private/actions/workflows/buildBackend.yml
                  - generic [ref=e186]: Open backend workflow in GitHub
              - generic [ref=e190]:
                - paragraph [ref=e191]:
                  - text: GitHub Actions builds the ZenInstaller backend. ZenInstaller downloads that build and deploys it from this browser to
                  - code [ref=e192]: zeninstaller-private-app-mocksu
                  - text: . You can check which build is live before deploying an update.
                - generic [ref=e193]:
                  - text: Versions
                  - generic [ref=e194]:
                    - paragraph [ref=e195]: "Latest build: none yet"
                    - paragraph [ref=e196]: "Live on the app: nothing deployed"
                - generic [ref=e197]:
                  - button "Build" [ref=e198] [cursor=pointer]
                  - button "Deploy" [disabled]
            - region [ref=e199]:
              - generic [ref=e200]:
                - heading "Frontend VITE_GITHUB_CLIENT_ID not set" [level=4] [ref=e201]:
                  - generic [ref=e206]: Frontend
                  - generic [ref=e207]: VITE_GITHUB_CLIENT_ID not set
                - link "Open frontend workflow in GitHub (opens in new tab)" [ref=e208] [cursor=pointer]:
                  - /url: https://github.com/mock-user/mock-private/actions/workflows/buildFrontend.yml
                  - generic [ref=e209]: Open frontend workflow in GitHub
              - generic [ref=e213]:
                - paragraph [ref=e214]: GitHub Actions builds the ZenInstaller frontend. ZenInstaller downloads the build and uploads its files from this browser to the $web container in zeninstallerpvtwebmocksu. Build and deploy are separate, so you can review a build before publishing it.
                - generic [ref=e215]:
                  - generic [ref=e216]:
                    - generic [ref=e217]:
                      - generic [ref=e218]: Build settings
                      - status [ref=e219]:
                        - paragraph [ref=e222]: 1 not configured
                    - button "Refresh" [ref=e224] [cursor=pointer]
                  - generic [ref=e230]:
                    - generic [ref=e231]:
                      - generic [ref=e232]: OAuth App Client ID
                      - generic [ref=e235]:
                        - textbox "OAuth App Client ID" [ref=e236]:
                          - /placeholder: not set
                        - group [aria-hidden]
                    - generic [ref=e238]:
                      - paragraph [ref=e239]:
                        - text: We do not need your GitHub client secret, we only need a Client ID from an OAuth app. To create it, use
                        - code [ref=e240]: http://localhost:5174
                        - text: for both the Homepage URL and Authorization callback URL. Copy the generated Client ID into the field above.
                      - generic [ref=e241]:
                        - link "Create a GitHub OAuth app (opens in new tab)" [ref=e242] [cursor=pointer]:
                          - /url: https://github.com/settings/applications/new
                          - text: Create the OAuth app
                        - paragraph [ref=e243]: ·
                        - link "Detailed GitHub OAuth app instructions (opens in new tab)" [ref=e244] [cursor=pointer]:
                          - /url: http://localhost:5173/Allow_access_to_GitHub
                          - text: Detailed instructions
                  - generic [ref=e245]:
                    - generic [ref=e246]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=e247] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-private/settings/environments/1001/edit
                      - generic [ref=e248]: Manage on GitHub
                - status [ref=e252]:
                  - paragraph [ref=e256]: Set VITE_GITHUB_CLIENT_ID on this environment first — the build bakes it in.
                - generic [ref=e257]:
                  - text: Versions
                  - generic [ref=e258]:
                    - paragraph [ref=e259]: "Latest build: none yet"
                    - paragraph [ref=e260]: "Live on the site: nothing deployed"
                - generic [ref=e261]:
                  - button "Build" [disabled]
                  - button "Deploy" [disabled]
                - generic [ref=e262]:
                  - paragraph [ref=e263]: "The private Zeninstaller endpoint is available at:"
                  - link "Zeninstaller Private site (opens in new tab)" [ref=e264] [cursor=pointer]:
                    - /url: https://zeninstallerpvtwebmocksu.z1.web.core.windows.net/?account=mock-user&repo=mock-private&env=PROD&tenant=00000000-0000-0000-0000-000000000001&subscription=mock-subscription
                    - text: https://zeninstallerpvtwebmocksu.z1.web.core.windows.net/?account=mock-user&repo=mock-private&env=PROD&tenant=00000000-0000-0000-0000-000000000001&subscription=mock-subscription
      - generic [ref=e266] [cursor=pointer]:
        - heading [level=3] [ref=e267]:
          - button "PAW Image Gallery Deployed Complete" [ref=e268]:
            - generic [ref=e271]:
              - generic "PAW Image Gallery" [ref=e272]
              - generic "Deployed" [ref=e273]
              - generic [ref=e274]: Complete
        - button "Expand PAW Image Gallery" [ref=e276]
      - generic [ref=e280] [cursor=pointer]:
        - heading [level=3] [ref=e281]:
          - button "PAW Golden Image Deployed Complete" [ref=e282]:
            - generic [ref=e285]:
              - generic "PAW Golden Image" [ref=e286]
              - generic "Deployed" [ref=e287]
              - generic [ref=e288]: Complete
        - button "Expand PAW Golden Image" [ref=e290]
      - generic [ref=e294] [cursor=pointer]:
        - heading [level=3] [ref=e295]:
          - button "PAW Azure Virtual Desktop Not deployed Ready" [ref=e296]:
            - generic [ref=e299]:
              - generic "PAW Azure Virtual Desktop" [ref=e300]
              - generic "Not deployed" [ref=e301]
              - generic [ref=e302]: Ready
        - button "Expand PAW Azure Virtual Desktop" [ref=e304]
      - generic [ref=e308] [cursor=pointer]:
        - heading [level=3] [ref=e309]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e310]:
            - generic [ref=e313]:
              - generic "AWS App Registration" [ref=e314]
              - generic "Create admin users (create_admin_users_v2)" [ref=e315]
              - generic [ref=e316]: Blocked
        - button "Expand AWS App Registration" [ref=e318]
      - generic [ref=e322] [cursor=pointer]:
        - heading [level=3] [ref=e323]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e324]:
            - generic [ref=e327]:
              - generic "AWS Single Sign-on Stack" [ref=e328]
              - generic "Create admin users (create_admin_users_v2)" [ref=e329]
              - generic [ref=e330]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e332]
      - generic [ref=e336] [cursor=pointer]:
        - heading [level=3] [ref=e337]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e338]:
            - generic [ref=e341]:
              - generic "Azure Subscription Budget GA" [ref=e342]
              - generic "CONTACT_EMAILS not set" [ref=e343]
              - generic [ref=e344]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e346]
      - generic [ref=e350] [cursor=pointer]:
        - heading [level=3] [ref=e351]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=e352]:
            - generic [ref=e355]:
              - generic "AWS CloudFront GA" [ref=e356]
              - generic "Create admin users (create_admin_users_v2)" [ref=e357]
              - generic [ref=e358]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e360]
  - contentinfo [ref=e363]:
    - generic [ref=e365]:
      - button "View keyboard shortcuts" [ref=e367] [cursor=pointer]
      - paragraph [ref=e369]: Terms of use coming soon.
      - link "Privacy policy" [ref=e371] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e373] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\PrivateZeninstallerV2.spec.mts-snapshots\snapshots\PrivateZeninstallerV2\Desktop\missing-oauth-client-win32.png, writing actual.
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