# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: RepoV2.spec.mts >> Repository list refresh reports failures and recovers [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#card-repo_v2').getByRole('button', { name: 'Failed', exact: true })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('#card-repo_v2').getByRole('button', { name: 'Failed', exact: true }) with timeout 5000ms
  - waiting for locator('#card-repo_v2').getByRole('button', { name: 'Failed', exact: true })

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
    - heading "Repository & environment Select repository and environment Ready" [level=3]:
      - button "Repository & environment Select repository and environment Ready" [expanded]
    - button "Collapse Repository & environment" [expanded]
    - region "Repository & environment Select repository and environment Ready":
      - paragraph: GitHub stores your configuration and settings. New repositories must be cloned from the supported template. GitHub Actions creates Terraform plans for review; deployment is applied through the remote terminal. Select a GitHub account and repository to continue.
      - button "Refresh List" [disabled]:
        - progressbar:
          - img
        - text: Refresh List
      - combobox: mock-user
      - combobox "Select or type repo name..."
      - button "Open"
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
  7   | import { expect } from "@playwright/test";
  8   | import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
  9   | import { CORP_URL, GITHUB_API_URL, GITHUB_API_URL_REGEX } from "../../testInit";
  10  | import {
  11  |   checkRepoExists,
  12  |   chooseExistingRepo,
  13  |   createNewRepo,
  14  |   selectCloneOption,
  15  |   selectEnvironmentWithMissingBranch,
  16  |   waitForMainBranch,
  17  | } from "../util/testHelperV2.mts";
  18  | import { expectSnapshot, expectVisibleWithin, logMockAPI } from "../../../../../.playwright/testHelper.js";
  19  | import { installMockGitHubV2, installRelayNetworkGuard } from "../util/mockTestHelperV2.mts";
  20  | import { expandRepoCardV2 as expandRepoCard } from "../util/cardHelperV2.mts";
  21  | 
  22  | const unexpectedByPage = new WeakMap<import("@playwright/test").Page, string[]>();
  23  | 
  24  | test.beforeEach(async ({ page, context }) => {
  25  |   unexpectedByPage.set(page, await installRelayNetworkGuard(context));
  26  |   await installMockGitHubV2(page, context);
  27  |   await page.goto(CORP_URL);
  28  | });
  29  | 
  30  | test.afterEach(async ({ page }) => {
  31  |   expect(unexpectedByPage.get(page), "No unexpected external requests").toEqual([]);
  32  | });
  33  | 
  34  | test("Happy path", async ({ page }, testInfo) => {
  35  |   await runHappyPath({ page }, testInfo);
  36  | });
  37  | 
  38  | test("Clones a fresh repository without creating environments", async ({ page }, testInfo) => {
  39  |   const viewportName = getViewportName(testInfo);
  40  |   const name = `mock-no-env-${viewportName.toLowerCase()}`;
  41  |   const environmentWrites: string[] = [];
  42  |   let cloned = false;
  43  |   await page.route(`${GITHUB_API_URL}/repos/ZenMe-AU/ZenbloxCore/generate`, async (route) => {
  44  |     expect(route.request().postDataJSON()).toMatchObject({ name, private: true, include_all_branches: false });
  45  |     cloned = true;
  46  |     await route.fulfill({ status: 201, json: { id: 987654325, name } });
  47  |   });
  48  |   await page.route(new RegExp(`${GITHUB_API_URL_REGEX}/repos/[^/]+/${name}/environments(?:/[^/?]+)?(?:\\?.*)?$`), async (route) => {
  49  |     if (route.request().method() !== "GET") {
  50  |       environmentWrites.push(route.request().method());
  51  |       return route.fulfill({ json: {} });
  52  |     }
  53  |     return route.fulfill({ json: { total_count: 0, environments: [] } });
  54  |   });
  55  |   const card = await expandRepoCard(page);
  56  |   const clone = await selectCloneOption(page, card, name);
  57  |   await card.getByRole("switch", { name: "Create environments", exact: true }).uncheck();
  58  |   await clone.click();
  59  |   await expect(card.getByText("Valid", { exact: true })).toBeVisible();
  60  |   await expect(card.getByText(/^No PROD or TEST environment was found/)).toBeVisible();
  61  |   expect(cloned).toBe(true);
  62  |   expect(environmentWrites).toEqual([]);
  63  |   await expectSnapshot(page, card, testInfo, "fresh-clone-no-env", viewportName);
  64  | });
  65  | 
  66  | test("Branch creation failure can be retried", async ({ page }, testInfo) => {
  67  |   const viewportName = getViewportName(testInfo);
  68  |   const name = `mock-retry-${viewportName.toLowerCase()}`;
  69  |   const card = await expandRepoCard(page);
  70  |   await createNewRepo(page, card, name);
  71  |   let attempts = 0;
  72  |   await page.route(new RegExp(`${GITHUB_API_URL_REGEX}/repos/[^/]+/${name}/git/refs(?:\\?.*)?$`), async (route) => {
  73  |     attempts++;
  74  |     expect(route.request().postDataJSON()).toEqual({ ref: "refs/heads/PROD", sha: "main-mock-sha" });
  75  |     return route.fulfill({
  76  |       status: attempts === 1 ? 403 : 201,
  77  |       json: attempts === 1 ? { message: "Permission denied" } : { ref: "refs/heads/PROD", object: { sha: "main-mock-sha" } },
  78  |     });
  79  |   });
  80  |   await card.getByText("PROD", { exact: true }).click();
  81  |   const create = card.getByRole("button", { name: "Create New Branch: PROD", exact: true });
  82  |   const branchError = card.getByRole("alert").filter({ hasText: /^Failed to create branch: .*Permission denied$/ });
  83  |   await create.click();
  84  |   await expect(branchError).toBeVisible();
  85  |   await expect(create).toBeEnabled();
  86  |   await create.click();
  87  |   await expect(create).toBeHidden();
  88  |   await expect(branchError).toHaveCount(0);
  89  |   expect(attempts).toBe(2);
  90  |   await expectSnapshot(page, card, testInfo, "branch-recovered", viewportName);
  91  | });
  92  | 
  93  | test("Repository list refresh reports failures and recovers", async ({ page }, testInfo) => {
  94  |   const viewportName = getViewportName(testInfo);
  95  |   const card = await expandRepoCard(page);
  96  |   await expect(card.getByRole("combobox").first()).toContainText("mock-user");
  97  |   await expect(card.getByRole("button", { name: "Refresh List", exact: true })).toBeEnabled();
  98  |   let fail = true;
  99  |   let releaseRefresh!: () => void;
  100 |   const refreshed = new Promise<void>((resolve) => { releaseRefresh = resolve; });
  101 |   await page.route(new RegExp(`${GITHUB_API_URL_REGEX}/user/repos(?:\\?.*)?$`), async (route) => {
  102 |     if (!fail) await refreshed;
  103 |     await route.fulfill({ status: fail ? 500 : 200, json: fail ? { message: "Unavailable" } : [{ id: 888, name: "refreshed-repo", owner: { type: "User" } }] });
  104 |   });
  105 |   const refresh = card.getByRole("button", { name: "Refresh List", exact: true });
  106 |   await refresh.click();
> 107 |   await expect(card.getByRole("button", { name: "Failed", exact: true })).toBeVisible();
      |                                                                           ^ Error: expect(locator).toBeVisible() failed
  108 |   fail = false;
  109 |   await refresh.click();
  110 |   try {
  111 |     await expect(refresh).toBeDisabled();
  112 |   } finally {
  113 |     releaseRefresh();
  114 |   }
  115 |   await expect(card.getByRole("button", { name: "Done", exact: true })).toBeVisible();
  116 |   await expect(card.getByRole("button", { name: "Refresh List", exact: true })).toBeEnabled({ timeout: 5_000 });
  117 |   await card.getByRole("combobox", { name: "Select or type repo name..." }).click();
  118 |   await expect(page.getByRole("option", { name: /refreshed-repo/ })).toBeVisible();
  119 |   await page.keyboard.press("Escape");
  120 |   await expectSnapshot(page, card, testInfo, "list-refreshed", viewportName);
  121 | });
  122 | 
  123 | test("Shows an error when cloning the template fails", async ({ page }, testInfo) => {
  124 |   const viewportName = getViewportName(testInfo);
  125 |   const repoName = `mock-clone-failure-${viewportName.toLowerCase()}`;
  126 |   let cloneRequests = 0;
  127 |   await page.route(`${GITHUB_API_URL}/repos/ZenMe-AU/ZenbloxCore/generate`, async (route) => {
  128 |     cloneRequests++;
  129 |     expect(route.request().method()).toBe("POST");
  130 |     expect(route.request().postDataJSON()).toMatchObject({
  131 |       name: repoName,
  132 |       private: true,
  133 |       include_all_branches: false,
  134 |     });
  135 |     await route.fulfill({
  136 |       status: 500,
  137 |       contentType: "application/json",
  138 |       body: JSON.stringify({ message: "Mock template generation failure" }),
  139 |     });
  140 |   });
  141 |   const repoCard = await expandRepoCard(page);
  142 |   const repoInput = repoCard.getByRole("combobox", { name: "Select or type repo name..." });
  143 |   await repoInput.click();
  144 |   await repoInput.fill(repoName);
  145 |   const cloneOption = page.getByRole("option", {
  146 |     name: new RegExp(`^Clone as ["'“‘]${repoName}["'”’]$`),
  147 |   });
  148 |   await expect(cloneOption).toBeVisible();
  149 |   await cloneOption.click();
  150 |   await expect(cloneOption).toBeHidden();
  151 |   const cloneButton = repoCard.getByRole("button", { name: "Clone Repository", exact: true });
  152 |   await cloneButton.click();
  153 |   await expect(repoCard.getByRole("alert").and(repoCard.getByText(/^Clone failed: .*Mock template generation failure$/))).toBeVisible();
  154 |   await expect(cloneButton).toBeEnabled();
  155 |   expect(cloneRequests).toBe(1);
  156 |   await expectSnapshot(page, repoCard, testInfo, "clone-failed", viewportName);
  157 | });
  158 | 
  159 | test("Creates PROD branch, then creates TEST from PROD", async ({ page }, testInfo) => {
  160 |   const viewportName = getViewportName(testInfo);
  161 |   const repoName = "mock-branch-test";
  162 |   const repoId = 987654324;
  163 |   const mainSha = "main-commit-sha";
  164 |   const prodSha = "prod-commit-sha";
  165 |   const repoListPattern = new RegExp(`${GITHUB_API_URL_REGEX}/(?:user/repos|orgs/[^/]+/repos)(?:\\?.*)?$`);
  166 |   const createdBranches: Array<{ ref: string; sha: string }> = [];
  167 |   let branchRequests = 0;
  168 |   await page.route(repoListPattern, async (route) => {
  169 |     const ownerType = route.request().url().includes("/orgs/") ? "Organization" : "User";
  170 |     await route.fulfill({
  171 |       status: 200,
  172 |       contentType: "application/json",
  173 |       body: JSON.stringify([{ id: repoId, name: repoName, owner: { type: ownerType } }]),
  174 |     });
  175 |   });
  176 |   await page.route(new RegExp(`${GITHUB_API_URL_REGEX}/repos/[^/]+/${repoName}(?:\\?.*)?$`), async (route) => {
  177 |     await route.fulfill({
  178 |       status: 200,
  179 |       contentType: "application/json",
  180 |       body: JSON.stringify({
  181 |         id: repoId,
  182 |         name: repoName,
  183 |         template_repository: { full_name: "ZenMe-AU/ZenbloxCore" },
  184 |       }),
  185 |     });
  186 |   });
  187 |   await page.route(new RegExp(`${GITHUB_API_URL_REGEX}/repos/[^/]+/${repoName}/branches(?:\\?.*)?$`), async (route) => {
  188 |     branchRequests++;
  189 |     await route.fulfill({
  190 |       status: 200,
  191 |       contentType: "application/json",
  192 |       body: JSON.stringify(
  193 |         branchRequests <= 2
  194 |           ? []
  195 |           : [
  196 |               { name: "main", commit: { sha: mainSha }, protected: true },
  197 |               ...createdBranches.map(({ ref, sha }) => ({ name: ref.replace("refs/heads/", ""), commit: { sha }, protected: false })),
  198 |             ]
  199 |       ),
  200 |     });
  201 |   });
  202 |   await page.route(new RegExp(`${GITHUB_API_URL_REGEX}/repos/[^/]+/${repoName}/environments(?:\\?.*)?$`), async (route) => {
  203 |     await route.fulfill({
  204 |       status: 200,
  205 |       contentType: "application/json",
  206 |       body: JSON.stringify({
  207 |         total_count: 2,
```