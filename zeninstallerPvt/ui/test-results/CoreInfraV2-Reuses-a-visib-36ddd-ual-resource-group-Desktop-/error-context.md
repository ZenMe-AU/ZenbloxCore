# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Reuses a visible storage account in its actual resource group [Desktop]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop\existing-storage-group-win32.png, writing actual.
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
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/existing-state-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/overview
                              - text: zbcorepwtestsstor
                              - generic [ref=e223]: (opens in new tab)
                        - cell "Already exists" [ref=e224]
                      - row [ref=e229]:
                        - cell "State container" [ref=e230]
                        - cell [ref=e231]:
                          - paragraph [ref=e233]:
                            - link "terraformstate (opens in new tab)" [ref=e234] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/existing-state-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/containersList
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
                - button [ref=e409] [cursor=pointer]:
                  - paragraph [ref=e412]: Core infrastructure
                  - paragraph [ref=e413]: 9/9
                  - paragraph [ref=e414]: Completed
                - button [ref=e418] [cursor=pointer]:
                  - paragraph [ref=e421]: DNS & custom domain
                  - paragraph [ref=e422]: 5/5
                  - paragraph [ref=e423]: Completed
                - button [ref=e427] [cursor=pointer]:
                  - paragraph [ref=e430]: Frontend hosting
                  - paragraph [ref=e431]: 9/9
                  - paragraph [ref=e432]: Completed
                - button [ref=e436] [cursor=pointer]:
                  - paragraph [ref=e439]: Backend infrastructure
                  - paragraph [ref=e440]: 15/15
                  - paragraph [ref=e441]: Completed
                - note [ref=e444]:
                  - generic [ref=e447]: If one or more steps fail, try running the process again.
            - generic [ref=e448]:
              - button [expanded] [ref=e449] [cursor=pointer]:
                - paragraph [ref=e451]: hide results
              - region "Results saved to GitHub" [ref=e455]:
                - generic [ref=e458]:
                  - generic [ref=e459]:
                    - generic [ref=e460]:
                      - generic [ref=e461]: Results saved to GitHub
                      - status [ref=e462]:
                        - paragraph [ref=e465]: 1 not configured
                    - button "Refresh" [ref=e467] [cursor=pointer]
                  - generic [ref=e472]:
                    - generic [ref=e474]:
                      - generic [ref=e475]: ZenInstaller Private App Client ID
                      - generic [ref=e478]:
                        - textbox "ZenInstaller Private App Client ID" [ref=e479]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear ZenInstaller Private App Client ID" [ref=e481] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e484]: just updated
                    - generic [ref=e486]:
                      - generic [ref=e487]: Web PubSub Endpoint
                      - generic [ref=e490]:
                        - textbox "Web PubSub Endpoint" [ref=e491]:
                          - /placeholder: not set
                          - text: zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com
                        - button "Clear Web PubSub Endpoint" [ref=e493] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e496]: just updated
                    - generic [ref=e498]:
                      - generic [ref=e499]: Web PubSub Client ID
                      - generic [ref=e502]:
                        - textbox "Web PubSub Client ID" [ref=e503]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear Web PubSub Client ID" [ref=e505] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e508]: just updated
                    - generic [ref=e510]:
                      - generic [ref=e511]: Web PubSub Tenant ID
                      - generic [ref=e514]:
                        - textbox "Web PubSub Tenant ID" [ref=e515]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000001
                        - button "Clear Web PubSub Tenant ID" [ref=e517] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e520]: just updated
                    - generic [ref=e522]:
                      - generic [ref=e523]: API URL
                      - generic [ref=e526]:
                        - textbox "API URL" [ref=e527]:
                          - /placeholder: not set
                          - text: https://zeninstaller-private-app-mocksu.azurewebsites.net
                        - button "Clear API URL" [ref=e529] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=e532]: just updated
                    - generic [ref=e534]:
                      - generic [ref=e535]: App Insights Connection String
                      - generic [ref=e538]:
                        - textbox "App Insights Connection String" [ref=e539]:
                          - /placeholder: not set
                        - group [aria-hidden]
                  - generic [ref=e540]:
                    - generic [ref=e541]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=e542] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-core-infra-desktop/settings/environments/1001/edit
                      - generic [ref=e543]: Manage on GitHub
      - generic [ref=e548] [cursor=pointer]:
        - heading [level=3] [ref=e549]:
          - button "Verify DNS domain Verification required Ready" [ref=e550]:
            - generic [ref=e553]:
              - generic "Verify DNS domain" [ref=e554]
              - generic "Verification required" [ref=e555]
              - generic [ref=e556]: Ready
        - button "Expand Verify DNS domain" [ref=e558]
      - generic [ref=e561]:
        - generic [ref=e562] [cursor=pointer]:
          - heading [level=3] [ref=e563]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=e564]:
              - generic [ref=e567]:
                - generic "Create admin users" [ref=e568]
                - generic "3 of 3 groups missing" [ref=e569]
                - generic [ref=e570]: Ready
          - button "Expand Create admin users" [ref=e572]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e576] [cursor=pointer]:
        - heading [level=3] [ref=e577]:
          - button "Access pass 2 Could not verify user access Error" [ref=e578]:
            - generic [ref=e581]:
              - generic "Access pass 2" [ref=e582]
              - generic "Could not verify user access" [ref=e583]
              - generic [ref=e584]: Error
        - button "Expand Access pass 2" [ref=e586]
      - generic [ref=e590] [cursor=pointer]:
        - heading [level=3] [ref=e591]:
          - button "Private Zeninstaller GA Build status unavailable Error" [ref=e592]:
            - generic [ref=e595]:
              - generic "Private Zeninstaller GA" [ref=e596]
              - generic "Build status unavailable" [ref=e597]
              - generic [ref=e598]: Error
        - button "Expand Private Zeninstaller GA" [ref=e600]
      - generic [ref=e604] [cursor=pointer]:
        - heading [level=3] [ref=e605]:
          - button "PAW Image Gallery deployments.map is not a function Error" [ref=e606]:
            - generic [ref=e609]:
              - generic "PAW Image Gallery" [ref=e610]
              - generic "deployments.map is not a function" [ref=e611]
              - generic [ref=e612]: Error
        - button "Expand PAW Image Gallery" [ref=e614]
      - generic [ref=e618] [cursor=pointer]:
        - heading [level=3] [ref=e619]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e620]:
            - generic [ref=e623]:
              - generic "PAW Golden Image" [ref=e624]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e625]
              - generic [ref=e626]: Blocked
        - button "Expand PAW Golden Image" [ref=e628]
      - generic [ref=e632] [cursor=pointer]:
        - heading [level=3] [ref=e633]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e634]:
            - generic [ref=e637]:
              - generic "PAW Azure Virtual Desktop" [ref=e638]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e639]
              - generic [ref=e640]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e642]
      - generic [ref=e646] [cursor=pointer]:
        - heading [level=3] [ref=e647]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=e648]:
            - generic [ref=e651]:
              - generic "AWS App Registration" [ref=e652]
              - generic "Create admin users (create_admin_users_v2)" [ref=e653]
              - generic [ref=e654]: Blocked
        - button "Expand AWS App Registration" [ref=e656]
      - generic [ref=e660] [cursor=pointer]:
        - heading [level=3] [ref=e661]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=e662]:
            - generic [ref=e665]:
              - generic "AWS Single Sign-on Stack" [ref=e666]
              - generic "Create admin users (create_admin_users_v2)" [ref=e667]
              - generic [ref=e668]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e670]
      - generic [ref=e674] [cursor=pointer]:
        - heading [level=3] [ref=e675]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e676]:
            - generic [ref=e679]:
              - generic "Azure Subscription Budget GA" [ref=e680]
              - generic "CONTACT_EMAILS not set" [ref=e681]
              - generic [ref=e682]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e684]
      - generic [ref=e688] [cursor=pointer]:
        - heading [level=3] [ref=e689]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=e690]:
            - generic [ref=e693]:
              - generic "AWS CloudFront GA" [ref=e694]
              - generic "Create admin users (create_admin_users_v2)" [ref=e695]
              - generic [ref=e696]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e698]
  - contentinfo [ref=e701]:
    - generic [ref=e703]:
      - button "View keyboard shortcuts" [ref=e705] [cursor=pointer]
      - paragraph [ref=e707]: Terms of use coming soon.
      - link "Privacy policy" [ref=e709] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e711] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Desktop\existing-storage-group-win32.png, writing actual.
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