# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Branch creation failure can be retried [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#card-repo_v2').getByText('Pick the environment to configure.')
Expected: visible
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('#card-repo_v2').getByText('Pick the environment to configure.') with timeout 500000ms
  - waiting for locator('#card-repo_v2').getByText('Pick the environment to configure.')
  - Test timeout of 30000ms exceeded.

```

```yaml
- link "Skip to main content":
  - /url: "#main-content"
- banner:
  - heading "Zenblox Core Environment Installer" [level=1]
  - 'button "Color scheme: System. Switch to light mode."'
- main:
  - paragraph: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
  - list:
    - listitem: A personal email address.
    - listitem: A GitHub account with permission to create a repository in the account or organisation that will own it.
    - listitem:
      - text: An organisation name and domain. You can register the domain with
      - link "GoDaddy (opens in new tab)":
        - /url: https://www.godaddy.com/
        - text: GoDaddy
      - text: or another provider.
  - paragraph: Complete the cards below in any order; each shows what it needs before it can run.
  - region "Deployment setup progress":
    - heading "Deployment setup progress" [level=2]
    - 'button "Next step: Repository & environment 2"'
    - progressbar "Deployment setup progress"
    - heading "GitHub Login Signed in as mock-user Complete" [level=3]:
      - button "GitHub Login Signed in as mock-user Complete"
    - button "Expand GitHub Login"
    - heading "Repository & environment Select or clone a supported template repository Ready" [level=3]:
      - button "Repository & environment Select or clone a supported template repository Ready" [expanded]
    - button "Collapse Repository & environment" [expanded]
    - region "Repository & environment Select or clone a supported template repository Ready":
      - paragraph: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
      - button "Refresh List"
      - combobox: mock-user
      - combobox "Select or type repo name...": mock-retry-desktop
      - button "Open"
      - paragraph: Clone from template
      - paragraph: ZenMe-AU/ZenbloxCore
      - switch "Private repository" [checked]
      - paragraph: Private repository
      - switch "Clone all branches"
      - paragraph: Clone all branches
      - switch "Create environments" [checked]
      - paragraph: Create environments
      - paragraph: A private repository is visible only to people with access. “Clone all branches” copies every template branch; otherwise only the default branch is copied. “Create environments” adds PROD and TEST to the new repository.
      - button "Clone Repository"
    - heading "Azure Login Sign in to Azure Ready" [level=3]:
      - button "Azure Login Sign in to Azure Ready"
    - button "Expand Azure Login"
    - heading "Azure subscription Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "Azure subscription Azure Login (azure_login_v2) Blocked"
    - button "Expand Azure subscription"
    - heading "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked"
    - button "Expand GitHub Azure App Registration"
    - heading "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked"
    - button "Expand Private Zeninstaller environment"
    - heading "Verify DNS domain Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "Verify DNS domain Azure Login (azure_login_v2) Blocked"
    - button "Expand Verify DNS domain"
    - heading "Create admin users Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "Create admin users Azure Login (azure_login_v2) Blocked"
    - button "Expand Create admin users"
    - heading "Access pass 2 Sign in with Azure login 2 Blocked" [level=3]:
      - button "Access pass 2 Sign in with Azure login 2 Blocked"
    - button "Expand Access pass 2"
    - heading "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked"
    - button "Expand Private Zeninstaller GA"
    - heading "PAW Image Gallery Repository & environment (repo_v2) Blocked" [level=3]:
      - button "PAW Image Gallery Repository & environment (repo_v2) Blocked"
    - button "Expand PAW Image Gallery"
    - heading "PAW Golden Image Repository & environment (repo_v2) Blocked" [level=3]:
      - button "PAW Golden Image Repository & environment (repo_v2) Blocked"
    - button "Expand PAW Golden Image"
    - heading "PAW Azure Virtual Desktop Repository & environment (repo_v2) Blocked" [level=3]:
      - button "PAW Azure Virtual Desktop Repository & environment (repo_v2) Blocked"
    - button "Expand PAW Azure Virtual Desktop"
    - heading "AWS App Registration Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "AWS App Registration Azure Login (azure_login_v2) Blocked"
    - button "Expand AWS App Registration"
    - heading "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [level=3]:
      - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked"
    - button "Expand AWS Single Sign-on Stack"
    - heading "Azure Subscription Budget GA Repository & environment (repo_v2) Blocked" [level=3]:
      - button "Azure Subscription Budget GA Repository & environment (repo_v2) Blocked"
    - button "Expand Azure Subscription Budget GA"
    - heading "AWS CloudFront GA Repository & environment (repo_v2) Blocked" [level=3]:
      - button "AWS CloudFront GA Repository & environment (repo_v2) Blocked"
    - button "Expand AWS CloudFront GA"
- contentinfo:
  - button "View keyboard shortcuts"
  - paragraph: Terms of use coming soon.
  - link "Privacy policy":
    - /url: http://localhost:5173/Privacy_Policy
  - link "Support documentation":
    - /url: http://localhost:5173/
```

# Test source

```ts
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
  86  |     await expect(locator).toHaveScreenshot(relativeSnapshotPath, {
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
> 115 |     await expect(locator).toBeVisible({ timeout: timeoutMs });
      |                           ^ Error: expect(locator).toBeVisible() failed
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