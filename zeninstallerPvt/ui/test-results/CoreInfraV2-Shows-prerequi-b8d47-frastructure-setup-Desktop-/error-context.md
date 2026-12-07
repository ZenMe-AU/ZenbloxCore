# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Shows prerequisites before infrastructure setup [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#card-core_infra_v2').getByRole('button', { name: 'Azure login 2 (azure_login_v2)', exact: true })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('#card-core_infra_v2').getByRole('button', { name: 'Azure login 2 (azure_login_v2)', exact: true }) with timeout 5000ms
  - waiting for locator('#card-core_infra_v2').getByRole('button', { name: 'Azure login 2 (azure_login_v2)', exact: true })

```

```yaml
- link "Skip to main content":
  - /url: "#main-content"
- banner:
  - heading "Zenblox Core Environment Installer" [level=1]
  - 'button "Color scheme: Dark. Switch to system mode."'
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
      - button "Repository & environment Select repository and environment Ready"
    - button "Expand Repository & environment"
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
      - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [expanded]
    - button "Collapse Private Zeninstaller environment" [expanded]
    - region "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked":
      - paragraph: "Sets up the core environment for private hosting: Terraform state, your domain, and the private ZenInstaller site with its deployment terminal, all created with one button."
      - paragraph:
        - text: The following prerequisites are incomplete, or
        - button "click here to force unlock this card."
      - button "Azure Login (azure_login_v2)"
      - button "Repository & environment (repo_v2)"
      - button "Azure subscription (azure_subscription_v2)"
      - button "GitHub Azure App Registration (azure_app_registration_v2)"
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
  122 |   await expect(resourceGroupRow).toContainText("1 automatic retry");
  123 |   expect(getResourceGroupPutAttempts()).toBe(2);
  124 |   await expect(azureMock.createdResources).toContain("resource-group");
  125 |   await expectSnapshot(page, card, testInfo, "resource-group-retry", viewportName);
  126 | });
  127 | 
  128 | test("Does not reuse infrastructure status after the subscription target drifts", async ({ page, context }, testInfo) => {
  129 |   const viewportName = getViewportName(testInfo);
  130 |   test.setTimeout(240_000);
  131 |   const { card, prepared, azureMock, unexpectedRequests } = await prepareCoreInfraCard(page, context, viewportName, {
  132 |     includeSecondSubscription: true,
  133 |   });
  134 |   await saveCoreCompanyCode(card);
  135 |   await runCoreInfrastructure(card);
  136 |   expect(azureMock.createdResources).toContain("resource-group");
  137 | 
  138 |   const secondSubscriptionId = `/subscriptions/${mockSecondSubscriptionId}`;
  139 |   await page.route(`${AZURE_MANAGEMENT_URL}${secondSubscriptionId}/providers/Microsoft.Authorization/roleAssignments**`, async (route) => {
  140 |     if (route.request().method() !== "GET") return route.fallback();
  141 |     return route.fulfill({
  142 |       status: 200,
  143 |       contentType: "application/json",
  144 |       body: JSON.stringify({
  145 |         value: [{
  146 |           properties: {
  147 |             roleDefinitionId: "/providers/Microsoft.Authorization/roleDefinitions/acdd72a7-3385-48ef-bd42-f606fba81ae7",
  148 |             principalId: mockServicePrincipalId,
  149 |             principalType: "ServicePrincipal",
  150 |           },
  151 |         }],
  152 |       }),
  153 |     });
  154 |   });
  155 |   await page.route(`${AZURE_MANAGEMENT_URL}${secondSubscriptionId}/resourcegroups/zbcore-pwtests-rg`, async (route) => {
  156 |     if (route.request().method() === "GET") {
  157 |       return route.fulfill({
  158 |         status: 404,
  159 |         contentType: "application/json",
  160 |         body: JSON.stringify({ error: { code: "ResourceNotFound" } }),
  161 |       });
  162 |     }
  163 |     return route.fallback();
  164 |   });
  165 |   prepared.github.variables.AZURE_SUBSCRIPTION_ID = mockSecondSubscriptionId;
  166 |   await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
  167 |     const request = route.request();
  168 |     const path = new URL(request.url()).pathname.toLowerCase();
  169 |     if (request.method() === "GET" && path.endsWith("/resourcegroups/zbcore-pwtests-rg")) {
  170 |       return route.fulfill({
  171 |         status: 404,
  172 |         contentType: "application/json",
  173 |         body: JSON.stringify({ error: { code: "ResourceNotFound" } }),
  174 |       });
  175 |     }
  176 |     return route.fallback();
  177 |   });
  178 |   const driftedUrl = new URL(page.url());
  179 |   driftedUrl.searchParams.set("subscription", mockSecondSubscriptionId);
  180 |   await page.goto(driftedUrl.toString());
  181 |   const driftedCard = page.locator("#card-core_infra_v2");
  182 |   await openCoreInfraCard(driftedCard);
  183 |   await expect(prepared.github.variables.AZURE_SUBSCRIPTION_ID).toBe(mockSecondSubscriptionId);
  184 |   await expect(driftedCard.getByRole("button", { name: "Create private hosting environment" })).toBeEnabled();
  185 |   await expect(driftedCard.getByRole("button", { name: "Re-run" })).toHaveCount(0);
  186 |   await expectSnapshot(page, driftedCard, testInfo, "target-drift", viewportName);
  187 | });
  188 | 
  189 | test("Recreates missing infrastructure and repairs revoked resource-group access", async ({ page, context }, testInfo) => {
  190 |   const viewportName = getViewportName(testInfo);
  191 |   test.setTimeout(240_000);
  192 |   const { card, azureMock, unexpectedRequests } = await prepareCoreInfraCard(page, context, viewportName);
  193 |   await saveCoreCompanyCode(card);
  194 |   await runCoreInfrastructure(card);
  195 |   const groupScope = `/subscriptions/${mockSubscriptionId}/resourcegroups/zbcore-pwtests-rg`;
  196 |   azureMock.createdResources.delete("resource-group");
  197 |   azureMock.createdResources.delete("storage-container");
  198 |   azureMock.roleAssignments.get(groupScope)?.delete("acdd72a7-3385-48ef-bd42-f606fba81ae7");
  199 | 
  200 |   await page.reload();
  201 |   const recoveredCard = page.locator("#card-core_infra_v2");
  202 |   await openCoreInfraCard(recoveredCard);
  203 |   await expect(recoveredCard.getByRole("row").filter({ hasText: "terraformstate" })).toContainText("Not created");
  204 |   await recoveredCard.getByRole("button", { name: "Create private hosting environment" }).click();
  205 |   await expect(recoveredCard.getByText("Running...", { exact: true })).toBeHidden({ timeout: 180_000 });
  206 |   await expectCoreInfraComplete(recoveredCard);
  207 |   expect(azureMock.createdResources).toContain("resource-group");
  208 |   expect(azureMock.createdResources).toContain("storage-container");
  209 |   expect(azureMock.roleAssignments.get(groupScope)).toContain("acdd72a7-3385-48ef-bd42-f606fba81ae7");
  210 |   await expectSnapshot(page, recoveredCard, testInfo, "resource-recovery", viewportName);
  211 | });
  212 | 
  213 | test("Shows prerequisites before infrastructure setup", async ({ page, context }, testInfo) => {
  214 |   const viewportName = getViewportName(testInfo);
  215 |   await installMockGitHubV2(page, context);
  216 |   await page.goto(CORP_URL);
  217 |   const card = page.locator("#card-core_infra_v2");
  218 |   await expandCard(card);
  219 | 
  220 |   await expect(card.getByText("The following prerequisites are incomplete,", { exact: false })).toBeVisible();
  221 |   for (const prerequisite of ["Azure login 2 (azure_login_v2)", "Repository & environment 2 (repo_v2)", "Choose Azure subscription (azure_subscription_v2)", "GitHub Azure App Registration (azure_app_registration_v2)"]) {
> 222 |     await expect(card.getByRole("button", { name: prerequisite, exact: true })).toBeVisible();
      |                                                                                 ^ Error: expect(locator).toBeVisible() failed
  223 |   }
  224 |   await expect(card.getByRole("button", { name: "Create private hosting environment" })).toHaveCount(0);
  225 |   await expectSnapshot(page, card, testInfo, "prerequisites-required", viewportName);
  226 | });
  227 | 
  228 | async function runHappyPath({ page, context }: { page: import("@playwright/test").Page; context: import("@playwright/test").BrowserContext }, testInfo: import("@playwright/test").TestInfo): Promise<void> {
  229 |   const viewportName = getViewportName(testInfo);
  230 |   const companyShortCode = "pwtests";
  231 |   test.setTimeout(240_000);
  232 |   const { card, prepared, azureMock, resourceWrites, unexpectedRequests } = await prepareCoreInfraCard(
  233 |     page,
  234 |     context,
  235 |     viewportName,
  236 |   );
  237 |   await expectSnapshot(page, card, testInfo, "start", viewportName);
  238 | 
  239 |   await test.step("Open backend card where core infrastructure does not exist", async () => {
  240 |     await saveCoreCompanyCode(card);
  241 |     await expect(card.getByRole("button", { name: "Create private hosting environment" })).toBeEnabled();
  242 |     await chooseAustraliaEast(card, page);
  243 |     await confirmStorageName(card);
  244 |     await expectSnapshot(page, card, testInfo, "not-setup-start", viewportName);
  245 |   });
  246 | 
  247 |   await test.step("Provision the Terraform state backend", async () => {
  248 |     await runCoreInfrastructure(card);
  249 |     await expect(card.getByRole("button", { name: "Start over" })).toBeVisible();
  250 |     await expect([...azureMock.createdResources]).toEqual(
  251 |       expect.arrayContaining(["resource-group", "log-analytics", "diagnostics", "storage-account", "storage-container", "storage-lock", "blob-diagnostics"])
  252 |     );
  253 |     expect(azureMock.createdResources).not.toContain("app-insights");
  254 |     const resourceGroupWrite = resourceWrites.find((write) => write.path.endsWith("/resourcegroups/zbcore-pwtests-rg"));
  255 |     expect(resourceGroupWrite?.body).toMatchObject({ location: "australiaeast" });
  256 |     const lockWrite = resourceWrites.find((write) => write.path.includes("/providers/microsoft.authorization/locks/"));
  257 |     expect(lockWrite?.body).toMatchObject({ properties: { level: "CanNotDelete" } });
  258 |     const blobDiagnosticsWrite = resourceWrites.find((write) => write.path.includes("/storageaccounts/zbcorepwtestsstor/blobservices/default/providers/microsoft.insights/diagnosticsettings/"));
  259 |     expect(blobDiagnosticsWrite?.body).toMatchObject({
  260 |       properties: {
  261 |         workspaceId: expect.stringContaining("/workspaces/zbcore-pwtests-law"),
  262 |         logs: [
  263 |           { category: "StorageWrite", enabled: true },
  264 |           { category: "StorageDelete", enabled: true },
  265 |         ],
  266 |       },
  267 |     });
  268 |     await expect.poll(() => prepared.github.variables).toMatchObject({
  269 |       NAME: companyShortCode,
  270 |       AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
  271 |       TF_STATE_RESOURCE_GROUP: "zbcore-pwtests-rg",
  272 |       TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
  273 |       TF_STATE_CONTAINER: "terraformstate",
  274 |     });
  275 |     await expectHiddenBackendVariables(card);
  276 |     await expectSnapshot(page, card, testInfo, "provisioned", viewportName);
  277 |   });
  278 | 
  279 |   await test.step("Verify the completed card state", async () => {
  280 |     await page.reload();
  281 |     const reloadedCard = page.locator("#card-core_infra_v2");
  282 |     await openCoreInfraCard(reloadedCard);
  283 |     const resources = reloadedCard.getByRole("region", { name: "Resources to be created" });
  284 |     await expect(resources).toBeVisible();
  285 |     await expect(resources.getByRole("button", { name: "zbcore-pwtests-rg", exact: true })).toBeVisible();
  286 |     await expect(resources.getByRole("row").filter({ hasText: "zbcorepwtestsstor" })).toContainText("Exists");
  287 |     await expect(resources.getByRole("row").filter({ hasText: "terraformstate" })).toContainText("Exists");
  288 |     await reloadedCard.getByRole("button", { name: "open prerequisites", exact: true }).click();
  289 |     await expect(reloadedCard.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled();
  290 |     await expectHiddenBackendVariables(reloadedCard);
  291 |     await expectSnapshot(page, reloadedCard, testInfo, "end", viewportName);
  292 |   });
  293 | 
  294 |   await test.step("Re-run existing core infrastructure setup", async () => {
  295 |     const reloadedCard = page.locator("#card-core_infra_v2");
  296 |     const resourcesBeforeRerun = [...azureMock.createdResources].sort();
  297 |     const roleAssignmentsBeforeRerun = [...azureMock.roleAssignments.entries()]
  298 |       .map(([scope, roles]) => [scope, [...roles].sort()] as const)
  299 |       .sort(([left], [right]) => left.localeCompare(right));
  300 |     const writesBeforeRerun = resourceWrites.length;
  301 |     await reloadedCard.getByRole("button", { name: /^(?:Create private hosting environment|Re-run)$/ }).click();
  302 |     await expect(reloadedCard.getByText("Running...", { exact: true })).toBeHidden({ timeout: 180_000 });
  303 |     await expectCoreInfraComplete(reloadedCard);
  304 |     await expect(reloadedCard.getByText("Already exists", { exact: true }).first()).toBeVisible();
  305 |     expect(resourceWrites.slice(writesBeforeRerun).filter((write) =>
  306 |       write.path.includes("/resourcegroups/zbcore-pwtests-rg/") ||
  307 |       write.path.endsWith("/resourcegroups/zbcore-pwtests-rg")
  308 |     )).toHaveLength(0);
  309 |     expect([...azureMock.createdResources].sort()).toEqual(resourcesBeforeRerun);
  310 |     expect(
  311 |       [...azureMock.roleAssignments.entries()]
  312 |         .map(([scope, roles]) => [scope, [...roles].sort()] as const)
  313 |         .sort(([left], [right]) => left.localeCompare(right)),
  314 |     ).toEqual(roleAssignmentsBeforeRerun);
  315 |     await expect(reloadedCard.getByRole("button", { name: "Start over" })).toBeVisible();
  316 |     await expectSnapshot(page, reloadedCard, testInfo, "rerun-complete", viewportName);
  317 |   });
  318 | 
  319 |   const readerRoleId = "acdd72a7-3385-48ef-bd42-f606fba81ae7";
  320 |   const storageContributorRoleId = "ba92f5b4-2d11-453d-a403-e96b0029c9fe";
  321 |   expect(azureMock.roleAssignments.get(`/subscriptions/${mockSubscriptionId}/resourcegroups/zbcore-${companyShortCode}-rg`)).toContain(readerRoleId);
  322 |   expect(
```