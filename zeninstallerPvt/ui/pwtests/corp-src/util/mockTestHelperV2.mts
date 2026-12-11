/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";
import { AZURE_MANAGEMENT_URL, CORP_URL, GITHUB_API_URL, MICROSOFT_GRAPH_URL, MOCK_BACKEND_URL } from "../../testInit";

const mockUser = { login: "mock-user", id: 12345 };
const mockTenantId = "00000000-0000-0000-0000-000000000001";
const mockSecondTenantId = "00000000-0000-0000-0000-000000000005";
export const mockMsaTenantId = "9188040d-6c67-4c5b-b112-36a304b66dad";
const mockSubscriptionId = "mock-subscription";
const mockSecondSubscriptionId = "mock-subscription-second";
const mockAppId = "00000000-0000-0000-0000-000000000002";
const mockAppObjectId = "00000000-0000-0000-0000-000000000003";
export const mockServicePrincipalId = "00000000-0000-0000-0000-000000000004";
const mockSpObjectId = mockServicePrincipalId;
export const mockReaderRoleId = "acdd72a7-3385-48ef-bd42-f606fba81ae7";
export const mockAppRegistrationEntraActions = [
  "microsoft.directory/applications/create",
  "microsoft.directory/servicePrincipals/create",
  "microsoft.directory/applications/credentials/update",
];

export type MockAzureTenant = { tenantId: string; displayName: string };
export type MockAzureSubscription = { subscriptionId: string; displayName: string; tenantId: string; state: string };
export type MockAzureRoleAssignmentWrite = { url: string; scope: string; roleDefinitionId: string; principalId: string; principalType?: string };
export type MockAzureFederatedCredentialWrite = { url: string; name: string; issuer: string; subject: string; audiences: string[] };

type MockGitHubOptions = {
	initialVariables?: Record<string, string>;
	repositoryName?: string;
	branches?: string[];
};

export type MockGitHubState = {
  variables: Record<string, string>;
  repositoryName: string | null;
  branches: Set<string>;
  oidcSubjectUpdates: Array<{ url: string; use_default: boolean; include_claim_keys: string[]; use_immutable_subject: boolean }>;
};

export type MockAzureState = {
  appDisplayName: string | null;
  servicePrincipalCreated: boolean;
  federatedSubjects: Set<string>;
  rbacAssigned: boolean;
  tenants: MockAzureTenant[];
  subscriptions: MockAzureSubscription[];
  subscriptionResponseStatus: number;
  roleAssignmentWrites: MockAzureRoleAssignmentWrite[];
  federatedCredentialWrites: MockAzureFederatedCredentialWrite[];
  applicationCreationFailuresRemaining: number;
  applicationLookupFailureStatus: number | null;
  entraRoleActions: string[];
};

export type CreateDomainAzureMockState = {
	domainExists: boolean;
	domainVerified: boolean;
	domainPrimary: boolean;
	dnsZoneExists: boolean;
	dnsTxtExists: boolean;
	adminConsentGranted: boolean;
};

async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

export function coreInfraStepLabels(companyShortCode: string) {
  const slug = companyShortCode.toLowerCase().replace(/[^a-z0-9]/g, "-");
  const storage = `zbcore${companyShortCode.toLowerCase().replace(/[^a-z0-9]/g, "")}stor`;
  return [
    "Confirm Microsoft permissions",
    "Register required Azure resource providers",
    `Create resource group zbcore-${slug}-rg`,
    "Grant GitHub Actions access to the resource group",
    `Create Log Analytics workspace zbcore-${slug}-law`,
    "Configure subscription activity-log diagnostics",
    `Create storage account ${storage}`,
    "Create terraformstate container",
    "Lock the storage account against deletion",
    "Send state writes and deletes to the workspace",
    "Grant GitHub Actions access to Terraform state",
  ];
}

export async function expectSuccessfulSteps(card: Locator, labels: string[]) {
  for (const label of labels) {
    const row = card.getByText(label, { exact: true }).locator("../..");
    await expect(row.locator('svg[data-testid="CheckCircleOutlineIcon"], svg[data-testid="RemoveCircleOutlineIcon"]')).toHaveCount(1);
    await expect(row.locator('svg[data-testid="ErrorOutlineIcon"]')).toHaveCount(0);
    await expect(row.getByRole("progressbar")).toHaveCount(0);
  }
}

export type CoreInfraAzureMockState = {
  createdResources: Set<string>;
  roleAssignments: Map<string, Set<string>>;
};

export async function installCoreInfraAzureMock(page: Page): Promise<CoreInfraAzureMockState> {
  const state: CoreInfraAzureMockState = {
    createdResources: new Set(),
    roleAssignments: new Map(),
  };

  const resourceKey = (path: string) => {
    if (/^\/subscriptions\/[^/]+\/resourcegroups\/zbcore-pwtests-rg$/i.test(path)) return "resource-group";
    if (/\/workspaces\/zbcore-pwtests-law$/i.test(path)) return "log-analytics";
    if (/\/storageaccounts\/zbcorepwtestsstor\/blobservices\/default\/providers\/microsoft\.insights\/diagnosticsettings\/standard-diagnostics-setting$/i.test(path)) return "blob-diagnostics";
    if (/^\/subscriptions\/[^/]+\/providers\/microsoft\.insights\/diagnosticsettings\/standard-diagnostics-setting$/i.test(path)) return "diagnostics";
    if (/\/storageaccounts\/zbcorepwtestsstor$/i.test(path)) return "storage-account";
    if (/\/storageaccounts\/zbcorepwtestsstor\/providers\/microsoft\.authorization\/locks\/tfstate-cannot-delete$/i.test(path)) return "storage-lock";
    if (/\/containers\/terraformstate$/i.test(path)) return "storage-container";
    if (/\/locks\/tfstate-cannot-delete$/i.test(path)) return "storage-lock";
    return null;
  };

  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const normalizedPath = path.toLowerCase();
    const method = request.method();

    if (normalizedPath.endsWith("/locations") && method === "GET") {
      return json(route, {
        value: [{ name: "australiaeast", displayName: "Australia East", metadata: { regionType: "Physical" } }],
      });
    }

    if (/^\/subscriptions\/[^/]+\/providers\/microsoft\.[^/]+$/i.test(path)) {
      return json(route, { registrationState: "Registered" });
    }

    if (normalizedPath.endsWith("/checknameavailability") && method === "POST") {
      return json(route, { nameAvailable: true });
    }
    if (/^\/subscriptions\/[^/]+\/providers\/microsoft.storage\/storageaccounts$/i.test(path) && method === "GET") {
      return json(route, { value: state.createdResources.has("storage-account") ? [{
        id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor`,
        name: "zbcorepwtestsstor",
      }] : [] });
    }

		const roleAssignmentsMarker = "/providers/microsoft.authorization/roleassignments";
		const roleAssignmentsIndex = normalizedPath.indexOf(roleAssignmentsMarker);
		if (roleAssignmentsIndex >= 0) {
			const scope = normalizedPath.slice(0, roleAssignmentsIndex);
			const isCoreInfraScope =
				/\/resourcegroups\/zbcore-pwtests-rg$/i.test(scope) || /\/storageaccounts\/zbcorepwtestsstor$/i.test(scope);
				/\/resourcegroups\/zbcore-pwtests-rg$/i.test(scope) || /\/storageaccounts\/zbcorepwtestsstor$/i.test(scope);
			if (!isCoreInfraScope) return route.fallback();

			if (method === "GET") {
				const roleIds = state.roleAssignments.get(scope) ?? new Set<string>();
				return json(route, {
					value: [...roleIds].map((roleId) => ({
						properties: { roleDefinitionId: `/providers/Microsoft.Authorization/roleDefinitions/${roleId}` },
					})),
				});
			}
			if (method === "PUT") {
				const body = request.postDataJSON() as { properties?: { roleDefinitionId?: string } };
				const roleId = body.properties?.roleDefinitionId?.split("/").pop()?.toLowerCase();
				if (roleId) {
					const roleIds = state.roleAssignments.get(scope) ?? new Set<string>();
					roleIds.add(roleId);
					state.roleAssignments.set(scope, roleIds);
				}
				return json(route, {});
			}
		}

    if (/^\/subscriptions\/[^/]+\/providers\/microsoft\.storage\/storageaccounts$/i.test(path) && method === "GET") {
      const subscription = path.split("/")[2];
      return json(route, {
        value: state.createdResources.has("storage-account")
          ? [{ name: "zbcorepwtestsstor", id: `/subscriptions/${subscription}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor` }]
          : [],
      });
    }

    const key = resourceKey(normalizedPath);
    if (key) {
      if (method === "GET") {
        if (!state.createdResources.has(key)) {
          return json(route, { error: { code: "ResourceNotFound" } }, 404);
        }
        return json(route, { id: path, properties: { provisioningState: "Succeeded" } });
      }
      if (method === "PUT") {
        state.createdResources.add(key);
        return json(route, { id: path, properties: { provisioningState: "Succeeded" } });
      }
    }

    return route.fallback();
  });

  return state;
}

export async function installMockGitHub(page: Page, context: BrowserContext, options: MockGitHubOptions = {}): Promise<MockGitHubState> {
  await context.addInitScript(() => {
    sessionStorage.setItem("zeninstaller_github_auth", JSON.stringify({ mode: "direct", token: "ghp_mock" }));
  });

	const state: MockGitHubState = {
		variables: { ...options.initialVariables },
		repositoryName: options.repositoryName ?? null,
		branches: new Set(options.branches ?? ["main"]),
		oidcSubjectUpdates: [],
	};

  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (["HEAD", "OPTIONS"].includes(request.method())) {
      await route.continue();
      return;
    }

    if (path === "/user" && request.method() === "GET") return json(route, mockUser);
    if (path === "/user/orgs" && request.method() === "GET") return json(route, []);
    if (/^\/(?:user\/repos|orgs\/[^/]+\/repos)$/.test(path) && request.method() === "GET") {
      const repositories = [{ id: 111111, name: "existing-unrelated-repo", owner: { type: "User" } }];
      if (state.repositoryName) {
        repositories.push({
          id: 987654321,
          name: state.repositoryName,
          owner: { type: "User" },
        });
      }
      return json(route, repositories);
    }
    if (path === "/repos/ZenMe-AU/ZenbloxCore/generate" && request.method() === "POST") {
      const body = request.postDataJSON() as { name: string };
      state.repositoryName = body.name;
      return json(route, { id: 987654321, name: body.name }, 201);
    }
    const variableMatch = path.match(/^\/repos\/[^/]+\/[^/]+\/environments\/[^/]+\/variables(?:\/([^/]+))?$/);
    if (variableMatch) {
      const variableName = variableMatch[1];
      if (request.method() === "GET") {
        return json(route, {
          total_count: Object.keys(state.variables).length,
          variables: Object.entries(state.variables).map(([name, value]) => ({ name, value })),
        });
      }
      if (request.method() === "POST") {
        const body = request.postDataJSON() as { name: string; value: string };
        state.variables[body.name] = body.value;
        return json(route, {}, 201);
      }
      if (request.method() === "PATCH" && variableName) {
        const body = request.postDataJSON() as { value: string };
        state.variables[variableName] = body.value;
        return json(route, {});
      }
      if (request.method() === "DELETE" && variableName) {
        delete state.variables[variableName];
        return route.fulfill({ status: 204 });
      }
    }
    if (path.includes("/environments") && request.method() === "GET") {
      return json(route, {
        total_count: 2,
        environments: [
          { name: "PROD", id: 1001 },
          { name: "TEST", id: 1002 },
        ],
      });
    }
    if (/\/environments\/(?:PROD|TEST)$/.test(path) && request.method() === "PUT") return json(route, {});
    if (path.endsWith("/branches") && request.method() === "GET") {
      return json(
        route,
        Array.from(state.branches, (name) => ({
          name,
          commit: { sha: `${name.toLowerCase()}-mock-sha` },
          protected: name === "main",
        }))
      );
    }
    if (/\/git\/ref\/heads\/[^/]+$/.test(path) && request.method() === "GET") {
      const branch = path.split("/").pop() ?? "main";
      return json(route, { object: { sha: `${branch.toLowerCase()}-mock-sha` } });
    }
    if (path.endsWith("/git/refs") && request.method() === "POST") {
      const body = request.postDataJSON() as { ref: string };
      state.branches.add(body.ref.replace("refs/heads/", ""));
      return json(route, {}, 201);
    }
    if (path.endsWith("/actions/oidc/customization/sub") && request.method() === "PUT") {
      const body = request.postDataJSON() as {
        use_default: boolean;
        include_claim_keys: string[];
        use_immutable_subject: boolean;
      };
      state.oidcSubjectUpdates.push({ url: request.url(), ...body });
      return json(route, {});
    }
    if (request.method() === "GET" && path.startsWith("/repos/")) {
      return json(route, {
        id: 987654321,
        name: state.repositoryName ?? path.split("/")[3],
        template_repository: { full_name: "ZenMe-AU/ZenbloxCore" },
      });
    }
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
      throw new Error(`Unexpected GitHub write request blocked: ${request.method()} ${request.url()}`);
    }
    await route.abort("blockedbyclient");
  });

  return state;
}

export async function installMockGitHubV2(page: Page, context: BrowserContext, options: MockGitHubOptions = {}): Promise<MockGitHubState> {
  const state = await installMockGitHub(page, context, options);
  await context.addInitScript(() => {
    sessionStorage.setItem("github_login_v2_auth", JSON.stringify({ mode: "direct", token: "ghp_mock" }));
  });
  return state;
}

export async function installMockBackend(page: Page, context?: BrowserContext) {
  if (context) {
    await context.addInitScript(() => {
      sessionStorage.setItem("zeninstaller_github_auth", JSON.stringify({ mode: "backend" }));
    });
  }
  const variables: Record<string, string> = {};
  await page.route(`${MOCK_BACKEND_URL}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/getUser") return json(route, { user: mockUser });
    if (path === "/getOrgs") return json(route, { orgList: [] });
    if (path === "/getRepos") return json(route, { repoList: [] });
    if (path === "/checkTemplate") return json(route, { isTemplate: true, templateName: "ZenMe-AU/ZenbloxCore" });
    if (path === "/getBranches") return json(route, { branches: [] });
    if (path === "/generateRepo") {
      return json(
        route,
        {
          data: { id: 987654321, name: "mock-repository" },
          envSuccess: true,
          results: { envs: [] },
        },
        200
      );
    }
    if (path === "/createBranch") return json(route, { branch: { name: "PROD", commit: "mock-sha", protected: false } });
    if (path === "/getVariables") return json(route, { variables });
    if (path === "/createVariable" || path === "/updateVariable") {
      const body = request.postDataJSON() as { name: string; value: string };
      variables[body.name] = body.value;
      return json(route, {});
    }
    if (path === "/deleteVariable") {
      const body = request.postDataJSON() as { name: string };
      delete variables[body.name];
      return json(route, {});
    }
    if (path === "/logout") return json(route, {});
    return json(route, {});
  });
}

export async function installMockAzure(page: Page, initialState: Partial<MockAzureState> = {}): Promise<MockAzureState> {
  const roleAssignmentWrites: MockAzureRoleAssignmentWrite[] = initialState.rbacAssigned
    ? [
        {
          url: `${AZURE_MANAGEMENT_URL}/subscriptions/${mockSubscriptionId}/providers/Microsoft.Authorization/roleAssignments/mock-existing`,
          scope: `/subscriptions/${mockSubscriptionId}`,
          roleDefinitionId: `/providers/Microsoft.Authorization/roleDefinitions/${mockReaderRoleId}`,
          principalId: mockSpObjectId,
          principalType: "ServicePrincipal",
        },
      ]
    : [];
  const state: MockAzureState = {
    appDisplayName: initialState.appDisplayName ?? null,
    servicePrincipalCreated: initialState.servicePrincipalCreated ?? false,
    federatedSubjects: initialState.federatedSubjects ?? new Set(),
    rbacAssigned: initialState.rbacAssigned ?? false,
    tenants: initialState.tenants ?? [{ tenantId: mockTenantId, displayName: "Mock tenant" }],
    subscriptions: initialState.subscriptions ?? [
      { subscriptionId: mockSubscriptionId, displayName: "Mock subscription", tenantId: mockTenantId, state: "Enabled" },
    ],
    subscriptionResponseStatus: initialState.subscriptionResponseStatus ?? 200,
    roleAssignmentWrites,
    federatedCredentialWrites: initialState.federatedCredentialWrites ?? [],
    applicationCreationFailuresRemaining: initialState.applicationCreationFailuresRemaining ?? 0,
    applicationLookupFailureStatus: initialState.applicationLookupFailureStatus ?? null,
    entraRoleActions: initialState.entraRoleActions ?? [],
  };

  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path.endsWith("/subscriptions") && request.method() === "GET") {
      if (state.subscriptionResponseStatus !== 200) {
        return json(route, { error: { code: "MockSubscriptionError", message: "Mock subscription request failed" } }, state.subscriptionResponseStatus);
      }
      return json(route, { value: state.subscriptions });
    }
    if (path.endsWith("/tenants") && request.method() === "GET") return json(route, { value: state.tenants });
    if (/\/providers\/Microsoft.Authorization\/permissions$/i.test(path) && request.method() === "GET") {
      return json(route, { value: [{ actions: ["*"], notActions: [] }] });
    }
    if (/\/roleAssignments$/i.test(path) && request.method() === "GET") {
      const scope = path.slice(0, path.toLowerCase().indexOf("/providers/microsoft.authorization/roleassignments"));
      const principalMatch = url.searchParams.get("$filter")?.match(/assignedTo\('([^']+)'\)/i);
      return json(route, {
        value: roleAssignmentWrites
          .filter(
            (assignment) =>
              assignment.scope.toLowerCase() === scope.toLowerCase() &&
              (!principalMatch || assignment.principalId.toLowerCase() === principalMatch[1].toLowerCase())
          )
          .map((assignment) => ({
            properties: {
              roleDefinitionId: assignment.roleDefinitionId,
              principalId: assignment.principalId,
              principalType: assignment.principalType,
            },
          })),
      });
    }
    if (/\/roleAssignments\/[^/]+$/i.test(path) && request.method() === "PUT") {
      const body = request.postDataJSON() as {
        properties?: { roleDefinitionId?: string; principalId?: string; principalType?: string };
      };
      const scope = path.slice(0, path.toLowerCase().indexOf("/providers/microsoft.authorization/roleassignments"));
      const assignment: MockAzureRoleAssignmentWrite = {
        url: request.url(),
        scope,
        roleDefinitionId: body.properties?.roleDefinitionId ?? "",
        principalId: body.properties?.principalId ?? "",
        principalType: body.properties?.principalType,
      };
      roleAssignmentWrites.push(assignment);
      state.rbacAssigned =
        scope.toLowerCase() === `/subscriptions/${mockSubscriptionId}`.toLowerCase() &&
        assignment.roleDefinitionId.toLowerCase().endsWith(mockReaderRoleId) &&
        assignment.principalId === mockSpObjectId &&
        assignment.principalType === "ServicePrincipal";
      return json(route, {});
    }
    return json(route, {});
  });
  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path === "/v1.0/me/transitiveMemberOf/microsoft.graph.directoryRole" && request.method() === "GET") {
      return json(route, { value: state.entraRoleActions.length ? [{ roleTemplateId: "mock-app-registration-role" }] : [] });
    }
    if (path === "/v1.0/roleManagement/directory/roleDefinitions" && request.method() === "GET") {
      return json(route, { value: [
        { templateId: "mock-app-registration-role", displayName: "Mock signed-in role", isBuiltIn: false, rolePermissions: [{ allowedResourceActions: state.entraRoleActions }] },
        { templateId: "mock-application-administrator", displayName: "Application Administrator", isBuiltIn: true, rolePermissions: [{ allowedResourceActions: mockAppRegistrationEntraActions }] },
      ] });
    }
    if (path === "/v1.0/applications" && request.method() === "GET") {
      if (state.applicationLookupFailureStatus !== null) {
        return json(route, { error: { message: "Mock Graph permission denied" } }, state.applicationLookupFailureStatus);
      }
      const filter = url.searchParams.get("$filter") ?? "";
      if (filter.startsWith("displayName eq")) return json(route, { value: state.appDisplayName ? [{ appId: mockAppId, id: mockAppObjectId }] : [] });
      if (filter.startsWith("appId eq")) return json(route, { value: state.appDisplayName ? [{ displayName: state.appDisplayName }] : [] });
    }
    if (path === "/v1.0/applications" && request.method() === "POST") {
      if (state.applicationCreationFailuresRemaining > 0) {
        state.applicationCreationFailuresRemaining -= 1;
        return json(route, { error: { message: "Mock app creation failed" } }, 500);
      }
      const body = request.postDataJSON() as { displayName: string };
      state.appDisplayName = body.displayName;
      return json(route, { appId: mockAppId, id: mockAppObjectId }, 201);
    }
    if (path === "/v1.0/servicePrincipals" && request.method() === "GET")
      return json(route, { value: state.servicePrincipalCreated ? [{ id: mockSpObjectId }] : [] });
    if (path === "/v1.0/servicePrincipals" && request.method() === "POST") {
      state.servicePrincipalCreated = true;
      return json(route, { id: mockSpObjectId }, 201);
    }
    if (path.endsWith("/federatedIdentityCredentials") && request.method() === "GET")
      return json(route, { value: Array.from(state.federatedSubjects, (subject) => ({ subject })) });
    if (path.endsWith("/federatedIdentityCredentials") && request.method() === "POST") {
      const body = request.postDataJSON() as { name: string; issuer: string; subject: string; audiences: string[] };
      state.federatedSubjects.add(body.subject);
      state.federatedCredentialWrites.push({ url: request.url(), ...body });
      return json(route, {}, 201);
    }
    if (request.method() === "GET") return json(route, { value: [] });
    return json(route, {}, 201);
  });

  return state;
}

export async function installCreateDomainAzureMock(
	page: Page,
	domainName: string,
	initialState: Partial<CreateDomainAzureMockState> = {},
): Promise<CreateDomainAzureMockState> {
	const state: CreateDomainAzureMockState = {
		domainExists: initialState.domainExists ?? false,
		domainVerified: initialState.domainVerified ?? false,
		domainPrimary: initialState.domainPrimary ?? false,
		dnsZoneExists: initialState.dnsZoneExists ?? false,
		dnsTxtExists: initialState.dnsTxtExists ?? false,
		adminConsentGranted: initialState.adminConsentGranted ?? false,
	};
	const nameServers = ["ns1.mock.azure-dns.com.", "ns2.mock.azure-dns.net."];
	const verificationToken = "MS=ms12345678";

	await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
		const request = route.request();
		const path = new URL(request.url()).pathname;
		const normalizedPath = path.toLowerCase();
		const zonePath = `/providers/microsoft.network/dnszones/${domainName.toLowerCase()}`;
		if (/^\/subscriptions\/[^/]+\/providers\/microsoft.network\/dnszones$/i.test(path) && request.method() === "GET") {
			return json(route, { value: state.dnsZoneExists ? [{
				id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/${domainName}`,
				name: domainName, properties: { nameServers },
			}] : [] });
		}

		if (normalizedPath.endsWith(zonePath)) {
			if (request.method() === "GET") {
				return state.dnsZoneExists
					? json(route, { id: path, properties: { nameServers } })
					: json(route, { error: { code: "ResourceNotFound" } }, 404);
			}
			if (request.method() === "PUT") {
				state.dnsZoneExists = true;
				return json(route, { id: path, properties: { nameServers } });
			}
		}

		if (normalizedPath.endsWith(`${zonePath}/txt/@`)) {
			if (request.method() === "GET") {
				return state.dnsTxtExists
					? json(route, { properties: { TXTRecords: [{ value: [verificationToken] }] } })
					: json(route, { error: { code: "ResourceNotFound" } }, 404);
			}
			if (request.method() === "PUT") {
				state.dnsTxtExists = true;
				return json(route, {});
			}
		}

		return route.fallback();
	});

	await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
		const request = route.request();
		const path = new URL(request.url()).pathname;
		const domainPath = `/v1.0/domains/${domainName}`;

		if (path === "/v1.0/domains" && request.method() === "GET") {
			return json(route, {
				value: state.domainExists && state.domainVerified
					? [{ id: domainName, isVerified: true, isDefault: state.domainPrimary, isInitial: false }]
					: [],
			});
		}
		if (path === "/v1.0/domains" && request.method() === "POST") {
			state.domainExists = true;
			return json(route, { id: domainName, isVerified: false, isDefault: false }, 201);
		}
		if (path === domainPath && request.method() === "GET") {
			return state.domainExists
				? json(route, { id: domainName, isVerified: state.domainVerified, isDefault: state.domainPrimary })
				: json(route, { error: { code: "Request_ResourceNotFound" } }, 404);
		}
		if (path === `${domainPath}/verificationDnsRecords` && request.method() === "GET") {
			return json(route, { value: [{ recordType: "Txt", text: verificationToken }] });
		}
		if (path === `${domainPath}/verify` && request.method() === "POST") {
			state.domainVerified = true;
			return json(route, { id: domainName, isVerified: true, isDefault: state.domainPrimary });
		}
		if (path === domainPath && request.method() === "PATCH") {
			state.domainPrimary = true;
			return json(route, {});
		}
		if (path.endsWith("/appRoleAssignments") && request.method() === "POST") {
			state.adminConsentGranted = true;
			return json(route, {}, 201);
		}
		if (path.endsWith("/appRoleAssignments") && request.method() === "GET") {
			return json(route, { value: state.adminConsentGranted ? [
				{ appRoleId: "7e05723c-0bb0-42da-be95-ae9f08a6e53c" },
			] : [] });
		}

		return route.fallback();
	});

	return state;
}

export { mockSubscriptionId, mockTenantId, mockSecondTenantId, mockSecondSubscriptionId };

export const savedAzureVariables = {
  AZURE_TENANT_ID: mockTenantId,
  AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
  VITE_AZURE_TENANT_ID: mockTenantId,
};

export async function prepareGithubLoginMock(page: Page, context: BrowserContext, backendAvailable = true) {
  const unexpectedRequests = await installRelayNetworkGuard(context);
  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    expect(route.request().method(), "Authentication fixtures must never write to GitHub").toBe("GET");
    if (path === "/user") {
      expect(route.request().headers().authorization).toBe("Bearer ghp_mock");
      return route.fulfill({ json: { login: "mock-user", id: 12345 } });
    }
    if (path === "/user/orgs" || path === "/user/repos") return route.fulfill({ json: [] });
    unexpectedRequests.push(`${route.request().method()} ${route.request().url()}`);
    await route.abort("blockedbyclient");
  });
  await installMockBackend(page);
  await page.route(/\/corp-src\/api\/backend\.ts(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    const configuration = "const url = import.meta.env.VITE_API_URL;";
    expect(source).toContain(configuration);
    await route.fulfill({
      response,
      body: source.replace(configuration, `const url = ${backendAvailable ? JSON.stringify(MOCK_BACKEND_URL) : "undefined"};`),
    });
  });
  await page.goto(CORP_URL);
  return { unexpectedRequests };
}

export async function installGithubOAuthCallback(page: Page) {
  const exchanges: Record<string, string>[] = [];
  const authorizations: URL[] = [];
  await page.route("https://github.com/login/oauth/authorize?**", async (route) => {
    const url = new URL(route.request().url());
    authorizations.push(url);
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get("scope")).toContain("repo");
    const callback = new URL(CORP_URL);
    callback.searchParams.set("code", "mock-oauth-code");
    callback.searchParams.set("state", url.searchParams.get("state") ?? "");
    await route.fulfill({ status: 302, headers: { location: callback.toString() }, body: "" });
  });
  await page.route(`${MOCK_BACKEND_URL}/getGhToken`, async (route) => {
    expect(route.request().method()).toBe("POST");
    const body = route.request().postDataJSON() as Record<string, string>;
    expect(body.code).toBe("mock-oauth-code");
    expect(body.redirect_uri).toBe(CORP_URL);
    expect(body.code_verifier).toMatch(/^[A-Za-z0-9._~-]{43,128}$/);
    exchanges.push(body);
    await route.fulfill({ json: { access_token: "mock-oauth-token" } });
  });
  await page.route(`${GITHUB_API_URL}/user`, (route) => {
    expect(route.request().headers().authorization).toBe("Bearer mock-oauth-token");
    return route.fulfill({ json: { login: "mock-user", id: 12345 } });
  });
  return { exchanges, authorizations };
}



export async function installRelayNetworkGuard(context: BrowserContext) {
	const unexpectedRequests: string[] = [];
	await context.route("**/*", async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		if (url.origin === new URL(CORP_URL).origin) return route.continue();

		unexpectedRequests.push(`${request.method()} ${request.url()}`);
		await route.abort("blockedbyclient");
	});
	await context.route("https://js.monitor.azure.com/scripts/b/ai.config.1.cfg.json", (route) =>
		route.fulfill({ json: { enabled: false } }));
	await context.route("https://australiaeast-1.in.applicationinsights.azure.com/v2/track", (route) =>
		route.fulfill({ json: { itemsReceived: 0, itemsAccepted: 0, errors: [] } }));
	return unexpectedRequests;
}
