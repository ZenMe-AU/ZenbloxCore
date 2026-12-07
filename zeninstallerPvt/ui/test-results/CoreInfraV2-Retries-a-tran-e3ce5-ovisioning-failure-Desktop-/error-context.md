# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Retries a transient resource-group provisioning failure [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop\resource-group-retry-win32.png, writing actual.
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
          - button "Repository & environment mock-user/mock-core-infra-desktop · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-core-infra-desktop · PROD" [ref=e53]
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
                    - generic [ref=e143]:
                      - generic [ref=e144]:
                        - generic [ref=e145]:
                          - generic [ref=e146]: COMPANY_SHORT_CODE
                          - generic [ref=e149]:
                            - textbox "COMPANY_SHORT_CODE" [ref=e150]:
                              - /placeholder: not set
                              - text: pwtests
                            - button "Clear COMPANY_SHORT_CODE" [ref=e152] [cursor=pointer]
                            - group [aria-hidden]
                        - paragraph [ref=e156]: Used to build Azure resource names, for example acme-law and acmepvt.
                      - generic [ref=e158]:
                        - generic [ref=e159]: DNS Domain
                        - generic [ref=e162]:
                          - textbox "DNS Domain" [ref=e163]:
                            - /placeholder: not set
                            - text: pwtests.example.com
                          - button "Clear DNS Domain" [ref=e165] [cursor=pointer]
                          - group [aria-hidden]
                    - generic [ref=e168]:
                      - generic [ref=e169]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=e170] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-core-infra-desktop/settings/environments/1001/edit
                        - generic [ref=e171]: Manage on GitHub
            - region "Create" [ref=e175]:
              - generic [ref=e176]:
                - button "Re-run" [ref=e177] [cursor=pointer]
                - paragraph [ref=e178]: "Location: Australia East"
                - button "↩ Start over" [ref=e179] [cursor=pointer]
            - region "Resources" [ref=e180]:
              - generic [ref=e181]:
                - generic [ref=e182]: Resources
                - paragraph [ref=e183]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=e184] [cursor=pointer]
              - generic [ref=e185]:
                - generic [ref=e186] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=e187]
                  - paragraph [ref=e190]:
                    - link "zbcore-pwtests-rg (opens in new tab)" [ref=e191]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/overview
                      - text: zbcore-pwtests-rg
                      - generic [ref=e192]: (opens in new tab)
                  - paragraph [ref=e193]: 4 items
                - region "zbcore-pwtests-rg" [ref=e197]:
                  - table [ref=e198]:
                    - rowgroup [ref=e199]:
                      - row [ref=e200]:
                        - columnheader "Resource type" [ref=e201]
                        - columnheader "Resource name" [ref=e202]
                        - columnheader "Status" [ref=e203]
                    - rowgroup [ref=e204]:
                      - row [ref=e205]:
                        - cell "Log Analytics" [ref=e206]
                        - cell [ref=e207]:
                          - paragraph [ref=e209]:
                            - link "zbcore-pwtests-law (opens in new tab)" [ref=e210] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.OperationalInsights/workspaces/zbcore-pwtests-law/overview
                              - text: zbcore-pwtests-law
                              - generic [ref=e211]: (opens in new tab)
                        - cell "Created" [ref=e212]
                      - row [ref=e217]:
                        - cell "Storage account" [ref=e218]
                        - cell [ref=e219]:
                          - paragraph [ref=e221]:
                            - link "zbcorepwtestsstor (opens in new tab)" [ref=e222] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/overview
                              - text: zbcorepwtestsstor
                              - generic [ref=e223]: (opens in new tab)
                        - cell "Created" [ref=e224]
                      - row [ref=e229]:
                        - cell "State container" [ref=e230]
                        - cell [ref=e231]:
                          - paragraph [ref=e233]:
                            - link "terraformstate (opens in new tab)" [ref=e234] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/containersList
                              - text: terraformstate
                              - generic [ref=e235]: (opens in new tab)
                        - cell "Created" [ref=e236]
                      - row [ref=e241]:
                        - cell "DNS zone" [ref=e242]
                        - cell [ref=e243]:
                          - paragraph [ref=e245]:
                            - link "pwtests.example.com (opens in new tab)" [ref=e246] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/pwtests.example.com/overview
                              - text: pwtests.example.com
                              - generic [ref=e247]: (opens in new tab)
                        - cell "Created" [ref=e248]
              - generic [ref=e253]:
                - generic [ref=e254] [cursor=pointer]:
                  - button "zeninstaller-private-rg" [expanded] [ref=e255]
                  - paragraph [ref=e258]:
                    - link "zeninstaller-private-rg (opens in new tab)" [ref=e259]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/overview
                      - text: zeninstaller-private-rg
                      - generic [ref=e260]: (opens in new tab)
                  - paragraph [ref=e261]: 6 items
                - region "zeninstaller-private-rg" [ref=e265]:
                  - table [ref=e266]:
                    - rowgroup [ref=e267]:
                      - row [ref=e268]:
                        - columnheader "Resource type" [ref=e269]
                        - columnheader "Resource name" [ref=e270]
                        - columnheader "Status" [ref=e271]
                    - rowgroup [ref=e272]:
                      - row [ref=e273]:
                        - cell "Log Analytics" [ref=e274]
                        - cell [ref=e275]:
                          - paragraph [ref=e277]:
                            - link "zeninstaller-private-law (opens in new tab)" [ref=e278] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.OperationalInsights/workspaces/zeninstaller-private-law/overview
                              - text: zeninstaller-private-law
                              - generic [ref=e279]: (opens in new tab)
                        - cell "Already exists" [ref=e280]
                      - row [ref=e285]:
                        - cell "Application Insights" [ref=e286]
                        - cell [ref=e287]:
                          - paragraph [ref=e289]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=e290] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=e291]: (opens in new tab)
                        - cell "Already exists" [ref=e292]
                      - row [ref=e297]:
                        - cell "Site storage account" [ref=e298]
                        - cell [ref=e299]:
                          - paragraph [ref=e301]:
                            - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=e302] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                              - text: zeninstallerpvtwebmocksu
                              - generic [ref=e303]: (opens in new tab)
                        - cell "Already exists" [ref=e304]
                      - row [ref=e309]:
                        - cell "API storage account" [ref=e310]
                        - cell [ref=e311]:
                          - paragraph [ref=e313]:
                            - link "zeninstallerpvtapimocksu (opens in new tab)" [ref=e314] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtapimocksu/overview
                              - text: zeninstallerpvtapimocksu
                              - generic [ref=e315]: (opens in new tab)
                        - cell "Already exists" [ref=e316]
                      - row [ref=e321]:
                        - cell "Web PubSub" [ref=e322]
                        - cell [ref=e323]:
                          - paragraph [ref=e325]:
                            - link "zeninstaller-private-wpubsub-mocksu (opens in new tab)" [ref=e326] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.SignalRService/webPubSub/zeninstaller-private-wpubsub-mocksu/overview
                              - text: zeninstaller-private-wpubsub-mocksu
                              - generic [ref=e327]: (opens in new tab)
                        - cell "Already exists" [ref=e328]
                      - row [ref=e333]:
                        - cell "Function App" [ref=e334]
                        - cell [ref=e335]:
                          - paragraph [ref=e337]:
                            - link "zeninstaller-private-app-mocksu (opens in new tab)" [ref=e338] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Web/sites/zeninstaller-private-app-mocksu/overview
                              - text: zeninstaller-private-app-mocksu
                              - generic [ref=e339]: (opens in new tab)
                        - cell "Already exists" [ref=e340]
              - generic [ref=e345]:
                - generic [ref=e346] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=e347]
                  - paragraph [ref=e350]: Microsoft Entra ID
                  - paragraph [ref=e351]: 3 items
                - region "Microsoft Entra ID" [ref=e355]:
                  - table [ref=e356]:
                    - rowgroup [ref=e357]:
                      - row [ref=e358]:
                        - columnheader "Resource type" [ref=e359]
                        - columnheader "Resource name" [ref=e360]
                        - columnheader "Status" [ref=e361]
                    - rowgroup [ref=e362]:
                      - row [ref=e363]:
                        - cell "Custom domain" [ref=e364]
                        - cell [ref=e365]:
                          - paragraph [ref=e367]:
                            - link "pwtests.example.com (opens in new tab)" [ref=e368] [cursor=pointer]:
                              - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/DomainsManagementMenuBlade/~/CustomDomainNames
                              - text: pwtests.example.com
                              - generic [ref=e369]: (opens in new tab)
                        - cell "Created" [ref=e370]
                      - row [ref=e375]:
                        - cell "Sign-in app registration" [ref=e376]
                        - cell [ref=e377]:
                          - paragraph [ref=e379]:
                            - link "Zeninstaller Private (opens in new tab)" [ref=e380] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: Zeninstaller Private
                              - generic [ref=e381]: (opens in new tab)
                        - cell "Created" [ref=e382]
                      - row [ref=e387]:
                        - cell "Web PubSub app registration" [ref=e388]
                        - cell [ref=e389]:
                          - paragraph [ref=e391]:
                            - link "zeninstaller-private-pipeline (opens in new tab)" [ref=e392] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: zeninstaller-private-pipeline
                              - generic [ref=e393]: (opens in new tab)
                        - cell "Already exists" [ref=e394]
            - region "Deployment details" [ref=e399]:
              - button "Deployment details" [expanded] [ref=e400] [cursor=pointer]
              - generic [ref=e407]:
                - generic [ref=e408]:
                  - button [expanded] [active] [ref=e409] [cursor=pointer]:
                    - paragraph [ref=e412]: Core infrastructure
                    - paragraph [ref=e413]: 9/9
                    - paragraph [ref=e414]: Completed
                  - region "Core infrastructure" [ref=e420]:
                    - generic [ref=e425]:
                      - paragraph [ref=e426]:
                        - text: Create resource group zbcore-pwtests-rg
                        - generic [ref=e427]: · Done · 0s · attempt 2 · 1 automatic retry
                      - paragraph [ref=e428]: Shared with DNS & custom domain; runs once
                    - generic [ref=e433]:
                      - paragraph [ref=e434]:
                        - text: Create Log Analytics workspace zbcore-pwtests-law
                        - generic [ref=e435]: · Done · 0s
                      - paragraph [ref=e436]: Shared with DNS & custom domain; runs once
                    - generic [ref=e441]:
                      - paragraph [ref=e442]:
                        - text: Grant GitHub Actions access to the resource group
                        - generic [ref=e443]: · Done · 0s
                      - paragraph [ref=e444]: Reader
                    - generic [ref=e449]:
                      - paragraph [ref=e450]:
                        - text: Configure subscription activity-log diagnostics
                        - generic [ref=e451]: · Done · 0s
                      - paragraph [ref=e452]: Shared with Frontend hosting; runs once
                    - paragraph [ref=e458]:
                      - text: Create storage account zbcorepwtestsstor
                      - generic [ref=e459]: · Done · 0s
                    - paragraph [ref=e465]:
                      - text: Create terraformstate container
                      - generic [ref=e466]: · Done · 0s
                    - generic [ref=e471]:
                      - paragraph [ref=e472]:
                        - text: Lock the storage account against deletion
                        - generic [ref=e473]: · Done · 0s
                      - paragraph [ref=e474]: CanNotDelete
                    - generic [ref=e479]:
                      - paragraph [ref=e480]:
                        - text: Send state writes and deletes to the workspace
                        - generic [ref=e481]: · Done · 0s
                      - paragraph [ref=e482]: StorageWrite, StorageDelete
                    - generic [ref=e487]:
                      - paragraph [ref=e488]:
                        - text: Grant GitHub Actions access to Terraform state
                        - generic [ref=e489]: · Done · 0s
                      - paragraph [ref=e490]: Storage Blob Data Contributor
                - button [ref=e492] [cursor=pointer]:
                  - paragraph [ref=e495]: DNS & custom domain
                  - paragraph [ref=e496]: 5/5
                  - paragraph [ref=e497]: Completed
                - button [ref=e501] [cursor=pointer]:
                  - paragraph [ref=e504]: Frontend hosting
                  - paragraph [ref=e505]: 9/9
                  - paragraph [ref=e506]: Completed
                - button [ref=e510] [cursor=pointer]:
                  - paragraph [ref=e513]: Backend infrastructure
                  - paragraph [ref=e514]: 15/15
                  - paragraph [ref=e515]: Completed
                - note [ref=e518]:
                  - generic [ref=e521]: If one or more steps fail, try running the process again.
            - generic [ref=e522]:
              - button [expanded] [ref=e523] [cursor=pointer]:
                - paragraph [ref=e525]: hide results
              - region "Results saved to GitHub" [ref=e529]:
                - generic [ref=e532]:
                  - generic [ref=e533]:
                    - generic [ref=e534]:
                      - generic [ref=e535]: Results saved to GitHub
                      - status [ref=e536]:
                        - paragraph [ref=e539]: 1 not configured
                    - button "Refresh" [ref=e541] [cursor=pointer]
                  - generic [ref=e546]:
                    - generic [ref=e548]:
                      - generic [ref=e549]: ZenInstaller Private App Client ID
                      - generic [ref=e552]:
                        - textbox "ZenInstaller Private App Client ID" [ref=e553]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear ZenInstaller Private App Client ID" [ref=e555] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e558]: just updated
                    - generic [ref=e560]:
                      - generic [ref=e561]: Web PubSub Endpoint
                      - generic [ref=e564]:
                        - textbox "Web PubSub Endpoint" [ref=e565]:
                          - /placeholder: not set
                          - text: zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com
                        - button "Clear Web PubSub Endpoint" [ref=e567] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e570]: just updated
                    - generic [ref=e572]:
                      - generic [ref=e573]: Web PubSub Client ID
                      - generic [ref=e576]:
                        - textbox "Web PubSub Client ID" [ref=e577]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear Web PubSub Client ID" [ref=e579] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e582]: just updated
                    - generic [ref=e584]:
                      - generic [ref=e585]: Web PubSub Tenant ID
                      - generic [ref=e588]:
                        - textbox "Web PubSub Tenant ID" [ref=e589]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000001
                        - button "Clear Web PubSub Tenant ID" [ref=e591] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e594]: just updated
                    - generic [ref=e596]:
                      - generic [ref=e597]: API URL
                      - generic [ref=e600]:
                        - textbox "API URL" [ref=e601]:
                          - /placeholder: not set
                          - text: https://zeninstaller-private-app-mocksu.azurewebsites.net
                        - button "Clear API URL" [ref=e603] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e606]: just updated
                    - generic [ref=e608]:
                      - generic [ref=e609]: App Insights Connection String
                      - generic [ref=e612]:
                        - textbox "App Insights Connection String" [ref=e613]:
                          - /placeholder: not set
                        - group [aria-hidden]
                  - generic [ref=e614]:
                    - generic [ref=e615]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=e616] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-core-infra-desktop/settings/environments/1001/edit
                      - generic [ref=e617]: Manage on GitHub
      - generic [ref=e622] [cursor=pointer]:
        - heading [level=3] [ref=e623]:
          - button "Verify DNS domain Verification required Ready" [ref=e624]:
            - generic [ref=e627]:
              - generic "Verify DNS domain" [ref=e628]
              - generic "Verification required" [ref=e629]
              - generic [ref=e630]: Ready
        - button "Expand Verify DNS domain" [ref=e632]
      - generic [ref=e635]:
        - generic [ref=e636] [cursor=pointer]:
          - heading [level=3] [ref=e637]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e638]:
              - generic [ref=e641]:
                - generic "Create admin users" [ref=e642]
                - generic "3 of 3 groups missing" [ref=e643]
                - generic [ref=e644]: Ready
          - button "Expand Create admin users" [ref=e646]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e650] [cursor=pointer]:
        - heading [level=3] [ref=e651]:
          - button "Access pass 2 Could not verify user access Error" [ref=e652]:
            - generic [ref=e655]:
              - generic "Access pass 2" [ref=e656]
              - generic "Could not verify user access" [ref=e657]
              - generic [ref=e658]: Error
        - button "Expand Access pass 2" [ref=e660]
      - generic [ref=e664] [cursor=pointer]:
        - heading [level=3] [ref=e665]:
          - button "Private Zeninstaller GA Build status unavailable Error" [ref=e666]:
            - generic [ref=e669]:
              - generic "Private Zeninstaller GA" [ref=e670]
              - generic "Build status unavailable" [ref=e671]
              - generic [ref=e672]: Error
        - button "Expand Private Zeninstaller GA" [ref=e674]
      - generic [ref=e678] [cursor=pointer]:
        - heading [level=3] [ref=e679]:
          - button "PAW Image Gallery deployments.map is not a function Error" [ref=e680]:
            - generic [ref=e683]:
              - generic "PAW Image Gallery" [ref=e684]
              - generic "deployments.map is not a function" [ref=e685]
              - generic [ref=e686]: Error
        - button "Expand PAW Image Gallery" [ref=e688]
      - generic [ref=e692] [cursor=pointer]:
        - heading [level=3] [ref=e693]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e694]:
            - generic [ref=e697]:
              - generic "PAW Golden Image" [ref=e698]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e699]
              - generic [ref=e700]: Blocked
        - button "Expand PAW Golden Image" [ref=e702]
      - generic [ref=e706] [cursor=pointer]:
        - heading [level=3] [ref=e707]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e708]:
            - generic [ref=e711]:
              - generic "PAW Azure Virtual Desktop" [ref=e712]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e713]
              - generic [ref=e714]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e716]
      - generic [ref=e720] [cursor=pointer]:
        - heading [level=3] [ref=e721]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e722]:
            - generic [ref=e725]:
              - generic "AWS App Registration" [ref=e726]
              - generic "Create admin users (create_admin_users_v2)" [ref=e727]
              - generic [ref=e728]: Blocked
        - button "Expand AWS App Registration" [ref=e730]
      - generic [ref=e734] [cursor=pointer]:
        - heading [level=3] [ref=e735]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e736]:
            - generic [ref=e739]:
              - generic "AWS Single Sign-on Stack" [ref=e740]
              - generic "Create admin users (create_admin_users_v2)" [ref=e741]
              - generic [ref=e742]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e744]
      - generic [ref=e748] [cursor=pointer]:
        - heading [level=3] [ref=e749]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e750]:
            - generic [ref=e753]:
              - generic "Azure Subscription Budget GA" [ref=e754]
              - generic "CONTACT_EMAILS not set" [ref=e755]
              - generic [ref=e756]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e758]
      - generic [ref=e762] [cursor=pointer]:
        - heading [level=3] [ref=e763]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=e764]:
            - generic [ref=e767]:
              - generic "AWS CloudFront GA" [ref=e768]
              - generic "Create admin users (create_admin_users_v2)" [ref=e769]
              - generic [ref=e770]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e772]
  - contentinfo [ref=e775]:
    - generic [ref=e777]:
      - button "View keyboard shortcuts" [ref=e779] [cursor=pointer]
      - paragraph [ref=e781]: Terms of use coming soon.
      - link "Privacy policy" [ref=e783] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e785] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop\resource-group-retry-win32.png, writing actual.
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