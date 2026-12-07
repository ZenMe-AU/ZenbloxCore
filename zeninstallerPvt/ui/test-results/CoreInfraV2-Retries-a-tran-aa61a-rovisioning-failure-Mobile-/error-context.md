# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Retries a transient resource-group provisioning failure [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile\resource-group-retry-win32.png, writing actual.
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
          - 'button "Next step: Verify DNS domain 2" [ref=e28] [cursor=pointer]'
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
            - button "Private Zeninstaller environment Complete Complete" [expanded] [ref=e104]:
              - generic [ref=e107]:
                - generic "Private Zeninstaller environment" [ref=e108]
                - generic "Complete" [ref=e109]
                - generic [ref=e110]: Complete
          - button "Collapse Private Zeninstaller environment" [expanded] [ref=e112]
        - region "Private Zeninstaller environment Complete Complete" [ref=e118]:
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
                - button "Re-run" [ref=e175] [cursor=pointer]
                - paragraph [ref=e176]: "Location: Australia East"
                - button "↩ Start over" [ref=e177] [cursor=pointer]
            - region "Resources" [ref=e178]:
              - generic [ref=e179]:
                - generic [ref=e180]: Resources
                - paragraph [ref=e181]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=e182] [cursor=pointer]
              - generic [ref=e183]:
                - generic [ref=e184] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=e185]
                  - paragraph [ref=e188]:
                    - link "zbcore-pwtests-rg (opens in new tab)" [ref=e189]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/overview
                      - text: zbcore-pwtests-rg
                      - generic [ref=e190]: (opens in new tab)
                  - paragraph [ref=e191]: 4 items
                - region "zbcore-pwtests-rg" [ref=e195]:
                  - table [ref=e196]:
                    - rowgroup [ref=e197]:
                      - row [ref=e198]:
                        - columnheader "Resource type" [ref=e199]
                        - columnheader "Resource name" [ref=e200]
                        - columnheader "Status" [ref=e201]
                    - rowgroup [ref=e202]:
                      - row [ref=e203]:
                        - cell "Log Analytics" [ref=e204]
                        - cell [ref=e205]:
                          - paragraph [ref=e207]:
                            - link "zbcore-pwtests-law (opens in new tab)" [ref=e208] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.OperationalInsights/workspaces/zbcore-pwtests-law/overview
                              - text: zbcore-pwtests-law
                              - generic [ref=e209]: (opens in new tab)
                        - cell "Created" [ref=e210]
                      - row [ref=e215]:
                        - cell "Storage account" [ref=e216]
                        - cell [ref=e217]:
                          - paragraph [ref=e219]:
                            - link "zbcorepwtestsstor (opens in new tab)" [ref=e220] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/overview
                              - text: zbcorepwtestsstor
                              - generic [ref=e221]: (opens in new tab)
                        - cell "Created" [ref=e222]
                      - row [ref=e227]:
                        - cell "State container" [ref=e228]
                        - cell [ref=e229]:
                          - paragraph [ref=e231]:
                            - link "terraformstate (opens in new tab)" [ref=e232] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/containersList
                              - text: terraformstate
                              - generic [ref=e233]: (opens in new tab)
                        - cell "Created" [ref=e234]
                      - row [ref=e239]:
                        - cell "DNS zone" [ref=e240]
                        - cell [ref=e241]:
                          - paragraph [ref=e243]:
                            - link "pwtests.example.com (opens in new tab)" [ref=e244] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/pwtests.example.com/overview
                              - text: pwtests.example.com
                              - generic [ref=e245]: (opens in new tab)
                        - cell "Created" [ref=e246]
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
                        - cell "Already exists" [ref=e278]
                      - row [ref=e283]:
                        - cell "Application Insights" [ref=e284]
                        - cell [ref=e285]:
                          - paragraph [ref=e287]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=e288] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=e289]: (opens in new tab)
                        - cell "Already exists" [ref=e290]
                      - row [ref=e295]:
                        - cell "Site storage account" [ref=e296]
                        - cell [ref=e297]:
                          - paragraph [ref=e299]:
                            - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=e300] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                              - text: zeninstallerpvtwebmocksu
                              - generic [ref=e301]: (opens in new tab)
                        - cell "Already exists" [ref=e302]
                      - row [ref=e307]:
                        - cell "API storage account" [ref=e308]
                        - cell [ref=e309]:
                          - paragraph [ref=e311]:
                            - link "zeninstallerpvtapimocksu (opens in new tab)" [ref=e312] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtapimocksu/overview
                              - text: zeninstallerpvtapimocksu
                              - generic [ref=e313]: (opens in new tab)
                        - cell "Already exists" [ref=e314]
                      - row [ref=e319]:
                        - cell "Web PubSub" [ref=e320]
                        - cell [ref=e321]:
                          - paragraph [ref=e323]:
                            - link "zeninstaller-private-wpubsub-mocksu (opens in new tab)" [ref=e324] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.SignalRService/webPubSub/zeninstaller-private-wpubsub-mocksu/overview
                              - text: zeninstaller-private-wpubsub-mocksu
                              - generic [ref=e325]: (opens in new tab)
                        - cell "Already exists" [ref=e326]
                      - row [ref=e331]:
                        - cell "Function App" [ref=e332]
                        - cell [ref=e333]:
                          - paragraph [ref=e335]:
                            - link "zeninstaller-private-app-mocksu (opens in new tab)" [ref=e336] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Web/sites/zeninstaller-private-app-mocksu/overview
                              - text: zeninstaller-private-app-mocksu
                              - generic [ref=e337]: (opens in new tab)
                        - cell "Already exists" [ref=e338]
              - generic [ref=e343]:
                - generic [ref=e344] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=e345]
                  - paragraph [ref=e348]: Microsoft Entra ID
                  - paragraph [ref=e349]: 3 items
                - region "Microsoft Entra ID" [ref=e353]:
                  - table [ref=e354]:
                    - rowgroup [ref=e355]:
                      - row [ref=e356]:
                        - columnheader "Resource type" [ref=e357]
                        - columnheader "Resource name" [ref=e358]
                        - columnheader "Status" [ref=e359]
                    - rowgroup [ref=e360]:
                      - row [ref=e361]:
                        - cell "Custom domain" [ref=e362]
                        - cell [ref=e363]:
                          - paragraph [ref=e365]:
                            - link "pwtests.example.com (opens in new tab)" [ref=e366] [cursor=pointer]:
                              - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/DomainsManagementMenuBlade/~/CustomDomainNames
                              - text: pwtests.example.com
                              - generic [ref=e367]: (opens in new tab)
                        - cell "Created" [ref=e368]
                      - row [ref=e373]:
                        - cell "Sign-in app registration" [ref=e374]
                        - cell [ref=e375]:
                          - paragraph [ref=e377]:
                            - link "Zeninstaller Private (opens in new tab)" [ref=e378] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: Zeninstaller Private
                              - generic [ref=e379]: (opens in new tab)
                        - cell "Created" [ref=e380]
                      - row [ref=e385]:
                        - cell "Web PubSub app registration" [ref=e386]
                        - cell [ref=e387]:
                          - paragraph [ref=e389]:
                            - link "zeninstaller-private-pipeline (opens in new tab)" [ref=e390] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: zeninstaller-private-pipeline
                              - generic [ref=e391]: (opens in new tab)
                        - cell "Already exists" [ref=e392]
            - region "Deployment details" [ref=e397]:
              - button "Deployment details" [expanded] [ref=e398] [cursor=pointer]
              - generic [ref=e405]:
                - generic [ref=e406]:
                  - button [expanded] [active] [ref=e407] [cursor=pointer]:
                    - paragraph [ref=e410]: Core infrastructure
                    - paragraph [ref=e411]: 9/9
                    - paragraph [ref=e412]: Completed
                  - region "Core infrastructure" [ref=e418]:
                    - generic [ref=e423]:
                      - paragraph [ref=e424]:
                        - text: Create resource group zbcore-pwtests-rg
                        - generic [ref=e425]: · Done · 0s · attempt 2 · 1 automatic retry
                      - paragraph [ref=e426]: Shared with DNS & custom domain; runs once
                    - generic [ref=e431]:
                      - paragraph [ref=e432]:
                        - text: Create Log Analytics workspace zbcore-pwtests-law
                        - generic [ref=e433]: · Done · 0s
                      - paragraph [ref=e434]: Shared with DNS & custom domain; runs once
                    - generic [ref=e439]:
                      - paragraph [ref=e440]:
                        - text: Grant GitHub Actions access to the resource group
                        - generic [ref=e441]: · Done · 0s
                      - paragraph [ref=e442]: Reader
                    - generic [ref=e447]:
                      - paragraph [ref=e448]:
                        - text: Configure subscription activity-log diagnostics
                        - generic [ref=e449]: · Done · 0s
                      - paragraph [ref=e450]: Shared with Frontend hosting; runs once
                    - paragraph [ref=e456]:
                      - text: Create storage account zbcorepwtestsstor
                      - generic [ref=e457]: · Done · 0s
                    - paragraph [ref=e463]:
                      - text: Create terraformstate container
                      - generic [ref=e464]: · Done · 0s
                    - generic [ref=e469]:
                      - paragraph [ref=e470]:
                        - text: Lock the storage account against deletion
                        - generic [ref=e471]: · Done · 0s
                      - paragraph [ref=e472]: CanNotDelete
                    - generic [ref=e477]:
                      - paragraph [ref=e478]:
                        - text: Send state writes and deletes to the workspace
                        - generic [ref=e479]: · Done · 0s
                      - paragraph [ref=e480]: StorageWrite, StorageDelete
                    - generic [ref=e485]:
                      - paragraph [ref=e486]:
                        - text: Grant GitHub Actions access to Terraform state
                        - generic [ref=e487]: · Done · 0s
                      - paragraph [ref=e488]: Storage Blob Data Contributor
                - button [ref=e490] [cursor=pointer]:
                  - paragraph [ref=e493]: DNS & custom domain
                  - paragraph [ref=e494]: 5/5
                  - paragraph [ref=e495]: Completed
                - button [ref=e499] [cursor=pointer]:
                  - paragraph [ref=e502]: Frontend hosting
                  - paragraph [ref=e503]: 9/9
                  - paragraph [ref=e504]: Completed
                - button [ref=e508] [cursor=pointer]:
                  - paragraph [ref=e511]: Backend infrastructure
                  - paragraph [ref=e512]: 15/15
                  - paragraph [ref=e513]: Completed
                - note [ref=e516]:
                  - generic [ref=e519]: If one or more steps fail, try running the process again.
            - generic [ref=e520]:
              - button [expanded] [ref=e521] [cursor=pointer]:
                - paragraph [ref=e523]: hide results
              - region "Results saved to GitHub" [ref=e527]:
                - generic [ref=e530]:
                  - generic [ref=e531]:
                    - generic [ref=e532]:
                      - generic [ref=e533]: Results saved to GitHub
                      - status [ref=e534]:
                        - paragraph [ref=e537]: 1 not configured
                    - button "Refresh" [ref=e539] [cursor=pointer]
                  - generic [ref=e543]:
                    - generic [ref=e545]:
                      - generic [ref=e546]: ZenInstaller Private App Client ID
                      - generic [ref=e548]:
                        - textbox "ZenInstaller Private App Client ID" [ref=e549]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear ZenInstaller Private App Client ID" [ref=e551] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e554]: just updated
                    - generic [ref=e556]:
                      - generic [ref=e557]: Web PubSub Endpoint
                      - generic [ref=e560]:
                        - textbox "Web PubSub Endpoint" [ref=e561]:
                          - /placeholder: not set
                          - text: zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com
                        - button "Clear Web PubSub Endpoint" [ref=e563] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e566]: just updated
                    - generic [ref=e568]:
                      - generic [ref=e569]: Web PubSub Client ID
                      - generic [ref=e572]:
                        - textbox "Web PubSub Client ID" [ref=e573]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear Web PubSub Client ID" [ref=e575] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e578]: just updated
                    - generic [ref=e580]:
                      - generic [ref=e581]: Web PubSub Tenant ID
                      - generic [ref=e584]:
                        - textbox "Web PubSub Tenant ID" [ref=e585]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000001
                        - button "Clear Web PubSub Tenant ID" [ref=e587] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e590]: just updated
                    - generic [ref=e592]:
                      - generic [ref=e593]: API URL
                      - generic [ref=e596]:
                        - textbox "API URL" [ref=e597]:
                          - /placeholder: not set
                          - text: https://zeninstaller-private-app-mocksu.azurewebsites.net
                        - button "Clear API URL" [ref=e599] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e602]: just updated
                    - generic [ref=e604]:
                      - generic [ref=e605]: App Insights Connection String
                      - generic [ref=e608]:
                        - textbox "App Insights Connection String" [ref=e609]:
                          - /placeholder: not set
                        - group [aria-hidden]
                  - generic [ref=e610]:
                    - generic [ref=e611]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=e612] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-core-infra-mobile/settings/environments/1001/edit
      - generic [ref=e617] [cursor=pointer]:
        - heading [level=3] [ref=e618]:
          - button "Verify DNS domain Verification required Ready" [ref=e619]:
            - generic [ref=e622]:
              - generic "Verify DNS domain" [ref=e623]
              - generic "Verification required" [ref=e624]
              - generic [ref=e625]: Ready
        - button "Expand Verify DNS domain" [ref=e627]
      - generic [ref=e630]:
        - generic [ref=e631] [cursor=pointer]:
          - heading [level=3] [ref=e632]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e633]:
              - generic [ref=e636]:
                - generic "Create admin users" [ref=e637]
                - generic "3 of 3 groups missing" [ref=e638]
                - generic [ref=e639]: Ready
          - button "Expand Create admin users" [ref=e641]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e645] [cursor=pointer]:
        - heading [level=3] [ref=e646]:
          - button "Access pass 2 Could not verify user access Error" [ref=e647]:
            - generic [ref=e650]:
              - generic "Access pass 2" [ref=e651]
              - generic "Could not verify user access" [ref=e652]
              - generic [ref=e653]: Error
        - button "Expand Access pass 2" [ref=e655]
      - generic [ref=e659] [cursor=pointer]:
        - heading [level=3] [ref=e660]:
          - button "Private Zeninstaller GA Build status unavailable Error" [ref=e661]:
            - generic [ref=e664]:
              - generic "Private Zeninstaller GA" [ref=e665]
              - generic "Build status unavailable" [ref=e666]
              - generic [ref=e667]: Error
        - button "Expand Private Zeninstaller GA" [ref=e669]
      - generic [ref=e673] [cursor=pointer]:
        - heading [level=3] [ref=e674]:
          - button "PAW Image Gallery deployments.map is not a function Error" [ref=e675]:
            - generic [ref=e678]:
              - generic "PAW Image Gallery" [ref=e679]
              - generic "deployments.map is not a function" [ref=e680]
              - generic [ref=e681]: Error
        - button "Expand PAW Image Gallery" [ref=e683]
      - generic [ref=e687] [cursor=pointer]:
        - heading [level=3] [ref=e688]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e689]:
            - generic [ref=e692]:
              - generic "PAW Golden Image" [ref=e693]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e694]
              - generic [ref=e695]: Blocked
        - button "Expand PAW Golden Image" [ref=e697]
      - generic [ref=e701] [cursor=pointer]:
        - heading [level=3] [ref=e702]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e703]:
            - generic [ref=e706]:
              - generic "PAW Azure Virtual Desktop" [ref=e707]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e708]
              - generic [ref=e709]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e711]
      - generic [ref=e715] [cursor=pointer]:
        - heading [level=3] [ref=e716]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e717]:
            - generic [ref=e720]:
              - generic "AWS App Registration" [ref=e721]
              - generic "Create admin users (create_admin_users_v2)" [ref=e722]
              - generic [ref=e723]: Blocked
        - button "Expand AWS App Registration" [ref=e725]
      - generic [ref=e729] [cursor=pointer]:
        - heading [level=3] [ref=e730]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e731]:
            - generic [ref=e734]:
              - generic "AWS Single Sign-on Stack" [ref=e735]
              - generic "Create admin users (create_admin_users_v2)" [ref=e736]
              - generic [ref=e737]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e739]
      - generic [ref=e743] [cursor=pointer]:
        - heading [level=3] [ref=e744]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e745]:
            - generic [ref=e748]:
              - generic "Azure Subscription Budget GA" [ref=e749]
              - generic "CONTACT_EMAILS not set" [ref=e750]
              - generic [ref=e751]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e753]
      - generic [ref=e757] [cursor=pointer]:
        - heading [level=3] [ref=e758]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=e759]:
            - generic [ref=e762]:
              - generic "AWS CloudFront GA" [ref=e763]
              - generic "Create admin users (create_admin_users_v2)" [ref=e764]
              - generic [ref=e765]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e767]
  - contentinfo [ref=e770]:
    - generic [ref=e772]:
      - button "View keyboard shortcuts" [ref=e774] [cursor=pointer]
      - paragraph [ref=e776]: Terms of use coming soon.
      - link "Privacy policy" [ref=e778] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e780] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile\resource-group-retry-win32.png, writing actual.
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