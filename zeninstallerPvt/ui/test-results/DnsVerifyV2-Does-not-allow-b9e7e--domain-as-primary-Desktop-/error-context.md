# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: DnsVerifyV2.spec.mts >> Does not allow setting an unverified domain as primary [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#card-core_infra_v2').getByRole('button', { name: /^Private hosting environment 2 .* Complete$/ })
Expected: visible
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('#card-core_infra_v2').getByRole('button', { name: /^Private hosting environment 2 .* Complete$/ }) with timeout 120000ms
  - waiting for locator('#card-core_infra_v2').getByRole('button', { name: /^Private hosting environment 2 .* Complete$/ })
  - Test timeout of 30000ms exceeded.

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
    - 'button "Next step: Verify DNS domain 2"'
    - progressbar "Deployment setup progress"
    - heading "GitHub Login Signed in as mock-user Complete" [level=3]:
      - button "GitHub Login Signed in as mock-user Complete"
    - button "Expand GitHub Login"
    - heading "Repository & environment mock-user/mock-dns-v2-desktop · PROD Complete" [level=3]:
      - button "Repository & environment mock-user/mock-dns-v2-desktop · PROD Complete"
    - button "Expand Repository & environment"
    - heading "Azure Login operator@example.test · 00000000-0000-0000-0000-000000000001 Complete" [level=3]:
      - button "Azure Login operator@example.test · 00000000-0000-0000-0000-000000000001 Complete"
    - button "Expand Azure Login"
    - heading "Azure subscription Mock subscription Complete" [level=3]:
      - button "Azure subscription Mock subscription Complete"
    - button "Expand Azure subscription"
    - heading "GitHub Azure App Registration App registration ready Complete" [level=3]:
      - button "GitHub Azure App Registration App registration ready Complete"
    - button "Expand GitHub Azure App Registration"
    - heading "Private Zeninstaller environment Complete Complete" [level=3]:
      - button "Private Zeninstaller environment Complete Complete"
    - button "Expand Private Zeninstaller environment"
    - heading "Verify DNS domain Verification required Ready" [level=3]:
      - button "Verify DNS domain Verification required Ready"
    - button "Expand Verify DNS domain"
    - heading "Create admin users 3 of 3 groups missing Ready" [level=3]:
      - button "Create admin users 3 of 3 groups missing Ready"
    - button "Expand Create admin users"
    - heading "Access pass 2 Could not verify user access Error" [level=3]:
      - button "Access pass 2 Could not verify user access Error"
    - button "Expand Access pass 2"
    - heading "Private Zeninstaller GA Build status unavailable Error" [level=3]:
      - button "Private Zeninstaller GA Build status unavailable Error"
    - button "Expand Private Zeninstaller GA"
    - heading "PAW Image Gallery deployments.map is not a function Error" [level=3]:
      - button "PAW Image Gallery deployments.map is not a function Error"
    - button "Expand PAW Image Gallery"
    - heading "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [level=3]:
      - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked"
    - button "Expand PAW Golden Image"
    - heading "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [level=3]:
      - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked"
    - button "Expand PAW Azure Virtual Desktop"
    - heading "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [level=3]:
      - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked"
    - button "Expand AWS App Registration"
    - heading "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [level=3]:
      - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked"
    - button "Expand AWS Single Sign-on Stack"
    - heading "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [level=3]:
      - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready"
    - button "Expand Azure Subscription Budget GA"
    - heading "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [level=3]:
      - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked"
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
  174 |       const match = decodeURIComponent(url.searchParams.get("$filter") ?? "").match(/name eq '([^']+)'/i);
  175 |       const name = match?.[1] ?? "mock-resource";
  176 |       return route.fulfill({
  177 |         json: {
  178 |           value: [
  179 |             {
  180 |               name,
  181 |               id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${privateGroup}/providers/Microsoft.Mock/resources/${name}`,
  182 |             },
  183 |           ],
  184 |         },
  185 |       });
  186 |     }
  187 |     if (lower.endsWith("/providers/microsoft.storage/storageaccounts")) {
  188 |       return route.fulfill({
  189 |         json: {
  190 |           value: [
  191 |             {
  192 |               name: "zbcorepwtestsstor",
  193 |               id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor`,
  194 |             },
  195 |             {
  196 |               name: "mocksite",
  197 |               id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${privateGroup}/providers/Microsoft.Storage/storageAccounts/mocksite`,
  198 |             },
  199 |             {
  200 |               name: "mockapistorage",
  201 |               id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${privateGroup}/providers/Microsoft.Storage/storageAccounts/mockapistorage`,
  202 |             },
  203 |           ],
  204 |         },
  205 |       });
  206 |     }
  207 |     if (request.method() !== "GET") {
  208 |       throw new Error(`Unexpected Azure write request blocked: ${request.method()} ${request.url()}`);
  209 |     }
  210 |     return route.fulfill({
  211 |       json: {
  212 |         id: path,
  213 |         properties: { provisioningState: "Succeeded" },
  214 |         identity: { principalId: "mock-function-principal" },
  215 |       },
  216 |     });
  217 |   });
  218 | 
  219 |   await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
  220 |     const request = route.request();
  221 |     const url = new URL(request.url());
  222 |     const path = url.pathname;
  223 |     if (path === "/v1.0/domains") {
  224 |       return route.fulfill({
  225 |         json: { value: azure.domainVerified ? [{ id: dnsName, isVerified: true, isDefault: azure.domainPrimary, isInitial: false }] : [] },
  226 |       });
  227 |     }
  228 |     if (path === `/v1.0/domains/${dnsName}`) {
  229 |       if (request.method() === "PATCH") {
  230 |         writes.push(`PATCH ${path}`);
  231 |         azure.domainPrimary = true;
  232 |         return route.fulfill({ status: 204 });
  233 |       }
  234 |       return route.fulfill({ json: { id: dnsName, isVerified: azure.domainVerified, isDefault: azure.domainPrimary } });
  235 |     }
  236 |     if (path === `/v1.0/domains/${dnsName}/verificationDnsRecords`) {
  237 |       return route.fulfill({ json: { value: [{ recordType: "Txt", text: "MS=mock-verification" }] } });
  238 |     }
  239 |     if (path === `/v1.0/domains/${dnsName}/verify` && request.method() === "POST") {
  240 |       writes.push(`POST ${path}`);
  241 |       azure.domainVerified = true;
  242 |       return route.fulfill({ json: { id: dnsName, isVerified: true, isDefault: false } });
  243 |     }
  244 |     if (path === "/v1.0/applications") {
  245 |       const filter = url.searchParams.get("$filter") ?? "";
  246 |       if (filter.startsWith("appId eq")) return route.fulfill({ json: { value: [{ displayName: "Mock installer app" }] } });
  247 |       if (filter.startsWith("displayName eq")) return route.fulfill({ json: { value: [{ appId: clientId, id: "mock-app-object" }] } });
  248 |     }
  249 |     if (path === "/v1.0/servicePrincipals") return route.fulfill({ json: { value: [{ id: "mock-principal" }] } });
  250 |     return route.fallback();
  251 |   });
  252 |   await page.route(`${GITHUB_API_URL}/**`, async (route) => {
  253 |     if (["POST", "PUT", "PATCH", "DELETE"].includes(route.request().method())) {
  254 |       throw new Error(`Unexpected GitHub write request blocked: ${route.request().method()} ${route.request().url()}`);
  255 |     }
  256 |     return route.fallback();
  257 |   });
  258 | 
  259 |   const url = new URL(CORP_URL);
  260 |   url.search = new URLSearchParams({
  261 |     account: "mock-user",
  262 |     repo: repoName,
  263 |     env: "PROD",
  264 |     tenant: mockTenantId,
  265 |     subscription: mockSubscriptionId,
  266 |   }).toString();
  267 |   await page.goto(url.toString());
  268 |   const card = page.locator("#card-dns_verify_v2");
  269 |   await expect(page.locator("#card-github_login_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  270 |   await expect(page.locator("#card-repo_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  271 |   await expect(page.locator("#card-azure_login_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  272 |   await expect(page.locator("#card-azure_subscription_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  273 |   await expect(page.locator("#card-azure_app_registration_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
> 274 |   await expect(page.locator("#card-core_infra_v2").getByRole("button", { name: /^Private hosting environment 2 .* Complete$/ })).toBeVisible({
      |                                                                                                                                  ^ Error: expect(locator).toBeVisible() failed
  275 |     timeout: 120_000,
  276 |   });
  277 |   await expandCard(card);
  278 |   await expect(card.getByRole("button", { name: "Verify domain now", exact: true })).toBeVisible({ timeout: 120_000 });
  279 |   if (snapshotStart) await expectSnapshot(page, card, testInfo, "start", viewportName);
  280 |   return { card, viewportName, github, writes, unexpectedRequests, azure };
  281 | }
  282 | 
  283 | async function installAzureAuth(context: BrowserContext) {
  284 |   await context.route("https://login.microsoftonline.com/**", (route) => route.abort());
  285 |   await context.route(/\/corp-src\/auth\/msal\.ts(?:\?.*)?$/, (route) =>
  286 |     route.fulfill({
  287 |       contentType: "application/javascript",
  288 |       body: `
  289 |       export const MSA_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
  290 |       export const PINNED_TENANT_ID = "${mockTenantId}";
  291 |       export const LOGIN_AUTHORITY = "https://login.microsoftonline.com/${mockTenantId}";
  292 |       export const cleanTenantId = tenant => tenant?.trim().toLowerCase();
  293 |       export const isSessionExpired = () => false;
  294 |       export const reportSessionExpired = () => {};
  295 |       export const sessionExpiry = { subscribe: () => () => {}, getSnapshot: () => null };
  296 |       export const renewSession = async () => {};
  297 |       export const hasScopeConsent = async () => true;
  298 |       const account = { homeAccountId: "mock-home", environment: "login.microsoftonline.com",
  299 |         tenantId: "${mockTenantId}", localAccountId: "mock-user", username: "operator@example.test",
  300 |         name: "Mock Operator", tenantProfiles: new Map([["${mockTenantId}", {}]]) };
  301 |       export const getMsal = async () => ({ handleRedirectPromise: async () => null,
  302 |         getAllAccounts: () => [account], acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }),
  303 |         loginRedirect: async () => { throw new Error("Unexpected authentication redirect in DNS mock"); },
  304 |         acquireTokenRedirect: async () => { throw new Error("Unexpected authentication redirect in DNS mock"); },
  305 |         clearCache: async () => {} });
  306 |       export const ensureScopeConsent = async () => false;
  307 |       export const getToken = async () => "mock-token";
  308 |       export const setActiveAzureIdentity = () => {};
  309 |       export const getMsToken = async () => "mock-token";
  310 |       export const requireMsToken = async () => "mock-token";
  311 |     `,
  312 |     })
  313 |   );
  314 | }
  315 | 
```