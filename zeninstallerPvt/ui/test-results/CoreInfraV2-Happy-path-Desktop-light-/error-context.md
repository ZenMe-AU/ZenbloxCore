# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop-light\Happy-path-not-setup-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop-light\Happy-path-provisioned-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop-light\Happy-path-end-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop-light\Happy-path-rerun-complete-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=f1e4]:
  - link "Skip to main content" [ref=f1e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f1e6]:
    - generic [aria-hidden] [ref=f1e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=f1e8]
    - 'generic "Color scheme: Light. Switch to dark mode." [ref=f1e10]':
      - 'button "Color scheme: Light. Switch to dark mode." [ref=f1e11] [cursor=pointer]'
  - main [ref=f1e14]:
    - generic [ref=f1e15]:
      - paragraph [ref=f1e16]: "ZenInstaller helps you set up cloud resources for your organisation. Before you start, prepare:"
      - list [ref=f1e17]:
        - listitem [ref=f1e18]: A personal email address.
        - listitem [ref=f1e19]: A GitHub account with permission to create a repository in the account or organisation that will own it.
        - listitem [ref=f1e20]:
          - text: An organisation name and domain. You can register the domain with
          - link "GoDaddy (opens in new tab)" [ref=f1e21] [cursor=pointer]:
            - /url: https://www.godaddy.com/
            - text: GoDaddy
          - text: or another provider.
      - paragraph [ref=f1e22]: Complete the cards below in any order; each shows what it needs before it can run.
    - region "Deployment setup progress" [ref=f1e24]:
      - generic [ref=f1e25]:
        - generic [ref=f1e26]:
          - heading "Deployment setup progress" [level=2] [ref=f1e27]
          - 'button "Next step: Verify DNS domain 2" [ref=f1e28] [cursor=pointer]'
        - progressbar "Deployment setup progress" [ref=f1e29]
      - generic [ref=f1e32] [cursor=pointer]:
        - heading [level=3] [ref=f1e33]:
          - button "GitHub Login Signed in as mock-user Complete" [ref=f1e34]:
            - generic [ref=f1e37]:
              - generic "GitHub Login" [ref=f1e38]
              - generic "Signed in as mock-user" [ref=f1e39]
              - generic [ref=f1e40]: Complete
        - button "Expand GitHub Login" [ref=f1e42]
      - generic [ref=f1e46] [cursor=pointer]:
        - heading [level=3] [ref=f1e47]:
          - button "Repository & environment mock-user/mock-core-infra-desktop-light · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-core-infra-desktop-light · PROD" [ref=f1e53]
              - generic [ref=f1e54]: Complete
        - button "Expand Repository & environment" [ref=f1e56]
      - generic [ref=f1e60] [cursor=pointer]:
        - heading [level=3] [ref=f1e61]:
          - button "Azure Login mock-user@example.com · Mock tenant Complete" [ref=f1e62]:
            - generic [ref=f1e65]:
              - generic "Azure Login" [ref=f1e66]
              - generic "mock-user@example.com · Mock tenant" [ref=f1e67]
              - generic [ref=f1e68]: Complete
        - button "Expand Azure Login" [ref=f1e70]
      - generic [ref=f1e74] [cursor=pointer]:
        - heading [level=3] [ref=f1e75]:
          - button "Azure subscription Mock subscription Complete" [ref=f1e76]:
            - generic [ref=f1e79]:
              - generic "Azure subscription" [ref=f1e80]
              - generic "Mock subscription" [ref=f1e81]
              - generic [ref=f1e82]: Complete
        - button "Expand Azure subscription" [ref=f1e84]
      - generic [ref=f1e88] [cursor=pointer]:
        - heading [level=3] [ref=f1e89]:
          - button "GitHub Azure App Registration App registration ready Complete" [ref=f1e90]:
            - generic [ref=f1e93]:
              - generic "GitHub Azure App Registration" [ref=f1e94]
              - generic "App registration ready" [ref=f1e95]
              - generic [ref=f1e96]: Complete
        - button "Expand GitHub Azure App Registration" [ref=f1e98]
      - generic [ref=f1e101]:
        - generic [ref=f1e102] [cursor=pointer]:
          - heading [level=3] [ref=f1e103]:
            - button "Private Zeninstaller environment Complete Complete" [expanded] [ref=f1e104]:
              - generic [ref=f1e107]:
                - generic "Private Zeninstaller environment" [ref=f1e108]
                - generic "Complete" [ref=f1e109]
                - generic [ref=f1e110]: Complete
          - button "Collapse Private Zeninstaller environment" [expanded] [ref=f1e112]
        - region "Private Zeninstaller environment Complete Complete" [ref=f1e118]:
          - generic [ref=f1e119]:
            - paragraph [ref=f1e120]: "Sets up the core environment for private hosting: Terraform state, your domain, and the private ZenInstaller site with its deployment terminal, all created with one button."
            - region "Core environment" [ref=f1e121]:
              - generic [ref=f1e122]:
                - button "collapse" [expanded] [ref=f1e123] [cursor=pointer]:
                  - paragraph [ref=f1e125]: hide prerequisites
                - region "Prerequisites" [ref=f1e132]:
                  - generic [ref=f1e133]:
                    - generic [ref=f1e134]:
                      - generic [ref=f1e135]: Prerequisites
                      - button "Refresh" [ref=f1e138] [cursor=pointer]
                    - generic [ref=f1e143]:
                      - generic [ref=f1e144]:
                        - generic [ref=f1e145]:
                          - generic [ref=f1e146]: COMPANY_SHORT_CODE
                          - generic [ref=f1e149]:
                            - textbox "COMPANY_SHORT_CODE" [ref=f1e150]:
                              - /placeholder: not set
                              - text: pwtests
                            - button "Clear COMPANY_SHORT_CODE" [ref=f1e152] [cursor=pointer]
                            - group [aria-hidden]
                        - paragraph [ref=f1e156]: Used to build Azure resource names, for example acme-law and acmepvt.
                      - generic [ref=f1e158]:
                        - generic [ref=f1e159]: DNS Domain
                        - generic [ref=f1e162]:
                          - textbox "DNS Domain" [ref=f1e163]:
                            - /placeholder: not set
                            - text: pwtests.example.com
                          - button "Clear DNS Domain" [ref=f1e165] [cursor=pointer]
                          - group [aria-hidden]
                    - generic [ref=f1e168]:
                      - generic [ref=f1e169]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=f1e170] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-core-infra-desktop-light/settings/environments/1001/edit
                        - generic [ref=f1e171]: Manage on GitHub
            - region "Create" [ref=f1e175]:
              - generic [ref=f1e176]:
                - button "Re-run" [ref=f1e177] [cursor=pointer]
                - paragraph [ref=f1e178]: "Location: Australia East"
                - button "↩ Start over" [ref=f1e179] [cursor=pointer]
            - region "Resources" [ref=f1e180]:
              - generic [ref=f1e181]:
                - generic [ref=f1e182]: Resources
                - paragraph [ref=f1e183]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=f1e184] [cursor=pointer]
              - generic [ref=f1e185]:
                - generic [ref=f1e186] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=f1e187]
                  - paragraph [ref=f1e190]:
                    - link "zbcore-pwtests-rg (opens in new tab)" [ref=f1e191]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/overview
                      - text: zbcore-pwtests-rg
                      - generic [ref=f1e192]: (opens in new tab)
                  - paragraph [ref=f1e193]: 4 items
                - region "zbcore-pwtests-rg" [ref=f1e197]:
                  - table [ref=f1e198]:
                    - rowgroup [ref=f1e199]:
                      - row [ref=f1e200]:
                        - columnheader "Resource type" [ref=f1e201]
                        - columnheader "Resource name" [ref=f1e202]
                        - columnheader "Status" [ref=f1e203]
                    - rowgroup [ref=f1e204]:
                      - row [ref=f1e205]:
                        - cell "Log Analytics" [ref=f1e206]
                        - cell [ref=f1e207]:
                          - paragraph [ref=f1e209]:
                            - link "zbcore-pwtests-law (opens in new tab)" [ref=f1e210] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.OperationalInsights/workspaces/zbcore-pwtests-law/overview
                              - text: zbcore-pwtests-law
                              - generic [ref=f1e211]: (opens in new tab)
                        - cell "Already exists" [ref=f1e212]
                      - row [ref=f1e217]:
                        - cell "Storage account" [ref=f1e218]
                        - cell [ref=f1e219]:
                          - paragraph [ref=f1e221]:
                            - link "zbcorepwtestsstor (opens in new tab)" [ref=f1e222] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/overview
                              - text: zbcorepwtestsstor
                              - generic [ref=f1e223]: (opens in new tab)
                        - cell "Already exists" [ref=f1e224]
                      - row [ref=f1e229]:
                        - cell "State container" [ref=f1e230]
                        - cell [ref=f1e231]:
                          - paragraph [ref=f1e233]:
                            - link "terraformstate (opens in new tab)" [ref=f1e234] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/containersList
                              - text: terraformstate
                              - generic [ref=f1e235]: (opens in new tab)
                        - cell "Already exists" [ref=f1e236]
                      - row [ref=f1e241]:
                        - cell "DNS zone" [ref=f1e242]
                        - cell [ref=f1e243]:
                          - paragraph [ref=f1e245]:
                            - link "pwtests.example.com (opens in new tab)" [ref=f1e246] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/pwtests.example.com/overview
                              - text: pwtests.example.com
                              - generic [ref=f1e247]: (opens in new tab)
                        - cell "Already exists" [ref=f1e248]
              - generic [ref=f1e253]:
                - generic [ref=f1e254] [cursor=pointer]:
                  - button "zeninstaller-private-rg" [expanded] [ref=f1e255]
                  - paragraph [ref=f1e258]:
                    - link "zeninstaller-private-rg (opens in new tab)" [ref=f1e259]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/overview
                      - text: zeninstaller-private-rg
                      - generic [ref=f1e260]: (opens in new tab)
                  - paragraph [ref=f1e261]: 6 items
                - region "zeninstaller-private-rg" [ref=f1e265]:
                  - table [ref=f1e266]:
                    - rowgroup [ref=f1e267]:
                      - row [ref=f1e268]:
                        - columnheader "Resource type" [ref=f1e269]
                        - columnheader "Resource name" [ref=f1e270]
                        - columnheader "Status" [ref=f1e271]
                    - rowgroup [ref=f1e272]:
                      - row [ref=f1e273]:
                        - cell "Log Analytics" [ref=f1e274]
                        - cell [ref=f1e275]:
                          - paragraph [ref=f1e277]:
                            - link "zeninstaller-private-law (opens in new tab)" [ref=f1e278] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.OperationalInsights/workspaces/zeninstaller-private-law/overview
                              - text: zeninstaller-private-law
                              - generic [ref=f1e279]: (opens in new tab)
                        - cell "Already exists" [ref=f1e280]
                      - row [ref=f1e285]:
                        - cell "Application Insights" [ref=f1e286]
                        - cell [ref=f1e287]:
                          - paragraph [ref=f1e289]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=f1e290] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=f1e291]: (opens in new tab)
                        - cell "Already exists" [ref=f1e292]
                      - row [ref=f1e297]:
                        - cell "Site storage account" [ref=f1e298]
                        - cell [ref=f1e299]:
                          - paragraph [ref=f1e301]:
                            - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=f1e302] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                              - text: zeninstallerpvtwebmocksu
                              - generic [ref=f1e303]: (opens in new tab)
                        - cell "Already exists" [ref=f1e304]
                      - row [ref=f1e309]:
                        - cell "API storage account" [ref=f1e310]
                        - cell [ref=f1e311]:
                          - paragraph [ref=f1e313]:
                            - link "zeninstallerpvtapimocksu (opens in new tab)" [ref=f1e314] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtapimocksu/overview
                              - text: zeninstallerpvtapimocksu
                              - generic [ref=f1e315]: (opens in new tab)
                        - cell "Already exists" [ref=f1e316]
                      - row [ref=f1e321]:
                        - cell "Web PubSub" [ref=f1e322]
                        - cell [ref=f1e323]:
                          - paragraph [ref=f1e325]:
                            - link "zeninstaller-private-wpubsub-mocksu (opens in new tab)" [ref=f1e326] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.SignalRService/webPubSub/zeninstaller-private-wpubsub-mocksu/overview
                              - text: zeninstaller-private-wpubsub-mocksu
                              - generic [ref=f1e327]: (opens in new tab)
                        - cell "Already exists" [ref=f1e328]
                      - row [ref=f1e333]:
                        - cell "Function App" [ref=f1e334]
                        - cell [ref=f1e335]:
                          - paragraph [ref=f1e337]:
                            - link "zeninstaller-private-app-mocksu (opens in new tab)" [ref=f1e338] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Web/sites/zeninstaller-private-app-mocksu/overview
                              - text: zeninstaller-private-app-mocksu
                              - generic [ref=f1e339]: (opens in new tab)
                        - cell "Already exists" [ref=f1e340]
              - generic [ref=f1e345]:
                - generic [ref=f1e346] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=f1e347]
                  - paragraph [ref=f1e350]: Microsoft Entra ID
                  - paragraph [ref=f1e351]: 3 items
                - region "Microsoft Entra ID" [ref=f1e355]:
                  - table [ref=f1e356]:
                    - rowgroup [ref=f1e357]:
                      - row [ref=f1e358]:
                        - columnheader "Resource type" [ref=f1e359]
                        - columnheader "Resource name" [ref=f1e360]
                        - columnheader "Status" [ref=f1e361]
                    - rowgroup [ref=f1e362]:
                      - row [ref=f1e363]:
                        - cell "Custom domain" [ref=f1e364]
                        - cell [ref=f1e365]:
                          - paragraph [ref=f1e367]:
                            - link "pwtests.example.com (opens in new tab)" [ref=f1e368] [cursor=pointer]:
                              - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/DomainsManagementMenuBlade/~/CustomDomainNames
                              - text: pwtests.example.com
                              - generic [ref=f1e369]: (opens in new tab)
                        - cell "Already added — not yet verified" [ref=f1e370]
                      - row [ref=f1e375]:
                        - cell "Sign-in app registration" [ref=f1e376]
                        - cell [ref=f1e377]:
                          - paragraph [ref=f1e379]:
                            - link "Zeninstaller Private (opens in new tab)" [ref=f1e380] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: Zeninstaller Private
                              - generic [ref=f1e381]: (opens in new tab)
                        - cell "Created" [ref=f1e382]
                      - row [ref=f1e387]:
                        - cell "Web PubSub app registration" [ref=f1e388]
                        - cell [ref=f1e389]:
                          - paragraph [ref=f1e391]:
                            - link "zeninstaller-private-pipeline (opens in new tab)" [ref=f1e392] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: zeninstaller-private-pipeline
                              - generic [ref=f1e393]: (opens in new tab)
                        - cell "Already exists" [ref=f1e394]
            - region "Deployment details" [ref=f1e399]:
              - button "Deployment details" [expanded] [ref=f1e400] [cursor=pointer]
              - generic [ref=f1e407]:
                - button [ref=f1e409] [cursor=pointer]:
                  - paragraph [ref=f1e412]: Core infrastructure
                  - paragraph [ref=f1e413]: 9/9
                  - paragraph [ref=f1e414]: Completed
                - button [ref=f1e418] [cursor=pointer]:
                  - paragraph [ref=f1e421]: DNS & custom domain
                  - paragraph [ref=f1e422]: 5/5
                  - paragraph [ref=f1e423]: Completed
                - button [ref=f1e427] [cursor=pointer]:
                  - paragraph [ref=f1e430]: Frontend hosting
                  - paragraph [ref=f1e431]: 9/9
                  - paragraph [ref=f1e432]: Completed
                - button [ref=f1e436] [cursor=pointer]:
                  - paragraph [ref=f1e439]: Backend infrastructure
                  - paragraph [ref=f1e440]: 15/15
                  - paragraph [ref=f1e441]: Completed
                - note [ref=f1e444]:
                  - generic [ref=f1e447]: If one or more steps fail, try running the process again.
            - generic [ref=f1e448]:
              - button [expanded] [ref=f1e449] [cursor=pointer]:
                - paragraph [ref=f1e451]: hide results
              - region "Results saved to GitHub" [ref=f1e455]:
                - generic [ref=f1e458]:
                  - generic [ref=f1e459]:
                    - generic [ref=f1e460]:
                      - generic [ref=f1e461]: Results saved to GitHub
                      - status [ref=f1e462]:
                        - paragraph [ref=f1e465]: 1 not configured
                    - button "Refresh" [ref=f1e467] [cursor=pointer]
                  - generic [ref=f1e472]:
                    - generic [ref=f1e474]:
                      - generic [ref=f1e475]: ZenInstaller Private App Client ID
                      - generic [ref=f1e478]:
                        - textbox "ZenInstaller Private App Client ID" [ref=f1e479]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear ZenInstaller Private App Client ID" [ref=f1e481] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e485]:
                      - generic [ref=f1e486]: Web PubSub Endpoint
                      - generic [ref=f1e489]:
                        - textbox "Web PubSub Endpoint" [ref=f1e490]:
                          - /placeholder: not set
                          - text: zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com
                        - button "Clear Web PubSub Endpoint" [ref=f1e492] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e496]:
                      - generic [ref=f1e497]: Web PubSub Client ID
                      - generic [ref=f1e500]:
                        - textbox "Web PubSub Client ID" [ref=f1e501]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear Web PubSub Client ID" [ref=f1e503] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e507]:
                      - generic [ref=f1e508]: Web PubSub Tenant ID
                      - generic [ref=f1e511]:
                        - textbox "Web PubSub Tenant ID" [ref=f1e512]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000001
                        - button "Clear Web PubSub Tenant ID" [ref=f1e514] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e518]:
                      - generic [ref=f1e519]: API URL
                      - generic [ref=f1e522]:
                        - textbox "API URL" [ref=f1e523]:
                          - /placeholder: not set
                          - text: https://zeninstaller-private-app-mocksu.azurewebsites.net
                        - button "Clear API URL" [ref=f1e525] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e529]:
                      - generic [ref=f1e530]: App Insights Connection String
                      - generic [ref=f1e533]:
                        - textbox "App Insights Connection String" [ref=f1e534]:
                          - /placeholder: not set
                        - group [aria-hidden]
                  - generic [ref=f1e535]:
                    - generic [ref=f1e536]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=f1e537] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-core-infra-desktop-light/settings/environments/1001/edit
                      - generic [ref=f1e538]: Manage on GitHub
      - generic [ref=f1e543] [cursor=pointer]:
        - heading [level=3] [ref=f1e544]:
          - button "Verify DNS domain Verification required Ready" [ref=f1e545]:
            - generic [ref=f1e548]:
              - generic "Verify DNS domain" [ref=f1e549]
              - generic "Verification required" [ref=f1e550]
              - generic [ref=f1e551]: Ready
        - button "Expand Verify DNS domain" [ref=f1e553]
      - generic [ref=f1e556]:
        - generic [ref=f1e557] [cursor=pointer]:
          - heading [level=3] [ref=f1e558]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=f1e559]:
              - generic [ref=f1e562]:
                - generic "Create admin users" [ref=f1e563]
                - generic "3 of 3 groups missing" [ref=f1e564]
                - generic [ref=f1e565]: Ready
          - button "Expand Create admin users" [ref=f1e567]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e571] [cursor=pointer]:
        - heading [level=3] [ref=f1e572]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e573]:
            - generic [ref=f1e576]:
              - generic "Access pass 2" [ref=f1e577]
              - generic "Could not verify user access" [ref=f1e578]
              - generic [ref=f1e579]: Error
        - button "Expand Access pass 2" [ref=f1e581]
      - generic [ref=f1e585] [cursor=pointer]:
        - heading [level=3] [ref=f1e586]:
          - button "Private Zeninstaller GA Build status unavailable Error" [ref=f1e587]:
            - generic [ref=f1e590]:
              - generic "Private Zeninstaller GA" [ref=f1e591]
              - generic "Build status unavailable" [ref=f1e592]
              - generic [ref=f1e593]: Error
        - button "Expand Private Zeninstaller GA" [ref=f1e595]
      - generic [ref=f1e599] [cursor=pointer]:
        - heading [level=3] [ref=f1e600]:
          - button "PAW Image Gallery deployments.map is not a function Error" [ref=f1e601]:
            - generic [ref=f1e604]:
              - generic "PAW Image Gallery" [ref=f1e605]
              - generic "deployments.map is not a function" [ref=f1e606]
              - generic [ref=f1e607]: Error
        - button "Expand PAW Image Gallery" [ref=f1e609]
      - generic [ref=f1e613] [cursor=pointer]:
        - heading [level=3] [ref=f1e614]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e615]:
            - generic [ref=f1e618]:
              - generic "PAW Golden Image" [ref=f1e619]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e620]
              - generic [ref=f1e621]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e623]
      - generic [ref=f1e627] [cursor=pointer]:
        - heading [level=3] [ref=f1e628]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e629]:
            - generic [ref=f1e632]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e633]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e634]
              - generic [ref=f1e635]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e637]
      - generic [ref=f1e641] [cursor=pointer]:
        - heading [level=3] [ref=f1e642]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=f1e643]:
            - generic [ref=f1e646]:
              - generic "AWS App Registration" [ref=f1e647]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e648]
              - generic [ref=f1e649]: Blocked
        - button "Expand AWS App Registration" [ref=f1e651]
      - generic [ref=f1e655] [cursor=pointer]:
        - heading [level=3] [ref=f1e656]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=f1e657]:
            - generic [ref=f1e660]:
              - generic "AWS Single Sign-on Stack" [ref=f1e661]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e662]
              - generic [ref=f1e663]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e665]
      - generic [ref=f1e669] [cursor=pointer]:
        - heading [level=3] [ref=f1e670]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=f1e671]:
            - generic [ref=f1e674]:
              - generic "Azure Subscription Budget GA" [ref=f1e675]
              - generic "CONTACT_EMAILS not set" [ref=f1e676]
              - generic [ref=f1e677]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=f1e679]
      - generic [ref=f1e683] [cursor=pointer]:
        - heading [level=3] [ref=f1e684]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=f1e685]:
            - generic [ref=f1e688]:
              - generic "AWS CloudFront GA" [ref=f1e689]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e690]
              - generic [ref=f1e691]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e693]
  - contentinfo [ref=f1e696]:
    - generic [ref=f1e698]:
      - button "View keyboard shortcuts" [ref=f1e700] [cursor=pointer]
      - paragraph [ref=f1e702]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e704] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e706] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop-light\Happy-path-rerun-complete-win32.png, writing actual.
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