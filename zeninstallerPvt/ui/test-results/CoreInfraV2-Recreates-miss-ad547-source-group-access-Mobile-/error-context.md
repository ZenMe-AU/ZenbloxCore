# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Recreates missing infrastructure and repairs revoked resource-group access [Mobile]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile\resource-recovery-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=f1e4]:
  - link "Skip to main content" [ref=f1e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f1e6]:
    - generic [aria-hidden] [ref=f1e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=f1e8]
    - 'generic "Color scheme: Dark. Switch to system mode." [ref=f1e10]':
      - 'button "Color scheme: Dark. Switch to system mode." [ref=f1e11] [cursor=pointer]'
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
          - button "Repository & environment mock-user/mock-core-infra-mobile · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-core-infra-mobile · PROD" [ref=f1e53]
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
              - button "open prerequisites" [ref=f1e123] [cursor=pointer]:
                - paragraph [ref=f1e125]: view prerequisites
            - region "Create" [ref=f1e129]:
              - generic [ref=f1e130]:
                - button "Re-run" [ref=f1e131] [cursor=pointer]
                - paragraph [ref=f1e132]: "Location: Australia East"
                - button "↩ Start over" [ref=f1e133] [cursor=pointer]
            - region "Resources" [ref=f1e134]:
              - generic [ref=f1e135]:
                - generic [ref=f1e136]: Resources
                - paragraph [ref=f1e137]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=f1e138] [cursor=pointer]
              - generic [ref=f1e139]:
                - generic [ref=f1e140] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=f1e141]
                  - paragraph [ref=f1e144]:
                    - link "zbcore-pwtests-rg (opens in new tab)" [ref=f1e145]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/overview
                      - text: zbcore-pwtests-rg
                      - generic [ref=f1e146]: (opens in new tab)
                  - paragraph [ref=f1e147]: 4 items
                - region "zbcore-pwtests-rg" [ref=f1e151]:
                  - table [ref=f1e152]:
                    - rowgroup [ref=f1e153]:
                      - row [ref=f1e154]:
                        - columnheader "Resource type" [ref=f1e155]
                        - columnheader "Resource name" [ref=f1e156]
                        - columnheader "Status" [ref=f1e157]
                    - rowgroup [ref=f1e158]:
                      - row [ref=f1e159]:
                        - cell "Log Analytics" [ref=f1e160]
                        - cell [ref=f1e161]:
                          - paragraph [ref=f1e163]:
                            - link "zbcore-pwtests-law (opens in new tab)" [ref=f1e164] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.OperationalInsights/workspaces/zbcore-pwtests-law/overview
                              - text: zbcore-pwtests-law
                              - generic [ref=f1e165]: (opens in new tab)
                        - cell "Already exists" [ref=f1e166]
                      - row [ref=f1e171]:
                        - cell "Storage account" [ref=f1e172]
                        - cell [ref=f1e173]:
                          - paragraph [ref=f1e175]:
                            - link "zbcorepwtestsstor (opens in new tab)" [ref=f1e176] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/overview
                              - text: zbcorepwtestsstor
                              - generic [ref=f1e177]: (opens in new tab)
                        - cell "Already exists" [ref=f1e178]
                      - row [ref=f1e183]:
                        - cell "State container" [ref=f1e184]
                        - cell [ref=f1e185]:
                          - paragraph [ref=f1e187]:
                            - link "terraformstate (opens in new tab)" [ref=f1e188] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/containersList
                              - text: terraformstate
                              - generic [ref=f1e189]: (opens in new tab)
                        - cell "Created" [ref=f1e190]
                      - row [ref=f1e195]:
                        - cell "DNS zone" [ref=f1e196]
                        - cell [ref=f1e197]:
                          - paragraph [ref=f1e199]:
                            - link "pwtests.example.com (opens in new tab)" [ref=f1e200] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/pwtests.example.com/overview
                              - text: pwtests.example.com
                              - generic [ref=f1e201]: (opens in new tab)
                        - cell "Already exists" [ref=f1e202]
              - generic [ref=f1e207]:
                - generic [ref=f1e208] [cursor=pointer]:
                  - button "zeninstaller-private-rg" [expanded] [ref=f1e209]
                  - paragraph [ref=f1e212]:
                    - link "zeninstaller-private-rg (opens in new tab)" [ref=f1e213]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/overview
                      - text: zeninstaller-private-rg
                      - generic [ref=f1e214]: (opens in new tab)
                  - paragraph [ref=f1e215]: 6 items
                - region "zeninstaller-private-rg" [ref=f1e219]:
                  - table [ref=f1e220]:
                    - rowgroup [ref=f1e221]:
                      - row [ref=f1e222]:
                        - columnheader "Resource type" [ref=f1e223]
                        - columnheader "Resource name" [ref=f1e224]
                        - columnheader "Status" [ref=f1e225]
                    - rowgroup [ref=f1e226]:
                      - row [ref=f1e227]:
                        - cell "Log Analytics" [ref=f1e228]
                        - cell [ref=f1e229]:
                          - paragraph [ref=f1e231]:
                            - link "zeninstaller-private-law (opens in new tab)" [ref=f1e232] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.OperationalInsights/workspaces/zeninstaller-private-law/overview
                              - text: zeninstaller-private-law
                              - generic [ref=f1e233]: (opens in new tab)
                        - cell "Already exists" [ref=f1e234]
                      - row [ref=f1e239]:
                        - cell "Application Insights" [ref=f1e240]
                        - cell [ref=f1e241]:
                          - paragraph [ref=f1e243]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=f1e244] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=f1e245]: (opens in new tab)
                        - cell "Already exists" [ref=f1e246]
                      - row [ref=f1e251]:
                        - cell "Site storage account" [ref=f1e252]
                        - cell [ref=f1e253]:
                          - paragraph [ref=f1e255]:
                            - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=f1e256] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                              - text: zeninstallerpvtwebmocksu
                              - generic [ref=f1e257]: (opens in new tab)
                        - cell "Already exists" [ref=f1e258]
                      - row [ref=f1e263]:
                        - cell "API storage account" [ref=f1e264]
                        - cell [ref=f1e265]:
                          - paragraph [ref=f1e267]:
                            - link "zeninstallerpvtapimocksu (opens in new tab)" [ref=f1e268] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtapimocksu/overview
                              - text: zeninstallerpvtapimocksu
                              - generic [ref=f1e269]: (opens in new tab)
                        - cell "Already exists" [ref=f1e270]
                      - row [ref=f1e275]:
                        - cell "Web PubSub" [ref=f1e276]
                        - cell [ref=f1e277]:
                          - paragraph [ref=f1e279]:
                            - link "zeninstaller-private-wpubsub-mocksu (opens in new tab)" [ref=f1e280] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.SignalRService/webPubSub/zeninstaller-private-wpubsub-mocksu/overview
                              - text: zeninstaller-private-wpubsub-mocksu
                              - generic [ref=f1e281]: (opens in new tab)
                        - cell "Already exists" [ref=f1e282]
                      - row [ref=f1e287]:
                        - cell "Function App" [ref=f1e288]
                        - cell [ref=f1e289]:
                          - paragraph [ref=f1e291]:
                            - link "zeninstaller-private-app-mocksu (opens in new tab)" [ref=f1e292] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Web/sites/zeninstaller-private-app-mocksu/overview
                              - text: zeninstaller-private-app-mocksu
                              - generic [ref=f1e293]: (opens in new tab)
                        - cell "Already exists" [ref=f1e294]
              - generic [ref=f1e299]:
                - generic [ref=f1e300] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=f1e301]
                  - paragraph [ref=f1e304]: Microsoft Entra ID
                  - paragraph [ref=f1e305]: 3 items
                - region "Microsoft Entra ID" [ref=f1e309]:
                  - table [ref=f1e310]:
                    - rowgroup [ref=f1e311]:
                      - row [ref=f1e312]:
                        - columnheader "Resource type" [ref=f1e313]
                        - columnheader "Resource name" [ref=f1e314]
                        - columnheader "Status" [ref=f1e315]
                    - rowgroup [ref=f1e316]:
                      - row [ref=f1e317]:
                        - cell "Custom domain" [ref=f1e318]
                        - cell [ref=f1e319]:
                          - paragraph [ref=f1e321]:
                            - link "pwtests.example.com (opens in new tab)" [ref=f1e322] [cursor=pointer]:
                              - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/DomainsManagementMenuBlade/~/CustomDomainNames
                              - text: pwtests.example.com
                              - generic [ref=f1e323]: (opens in new tab)
                        - cell "Already added — not yet verified" [ref=f1e324]
                      - row [ref=f1e329]:
                        - cell "Sign-in app registration" [ref=f1e330]
                        - cell [ref=f1e331]:
                          - paragraph [ref=f1e333]:
                            - link "Zeninstaller Private (opens in new tab)" [ref=f1e334] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: Zeninstaller Private
                              - generic [ref=f1e335]: (opens in new tab)
                        - cell "Created" [ref=f1e336]
                      - row [ref=f1e341]:
                        - cell "Web PubSub app registration" [ref=f1e342]
                        - cell [ref=f1e343]:
                          - paragraph [ref=f1e345]:
                            - link "zeninstaller-private-pipeline (opens in new tab)" [ref=f1e346] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: zeninstaller-private-pipeline
                              - generic [ref=f1e347]: (opens in new tab)
                        - cell "Already exists" [ref=f1e348]
            - region "Deployment details" [ref=f1e353]:
              - button "Deployment details" [expanded] [ref=f1e354] [cursor=pointer]
              - generic [ref=f1e361]:
                - button [ref=f1e363] [cursor=pointer]:
                  - paragraph [ref=f1e366]: Core infrastructure
                  - paragraph [ref=f1e367]: 9/9
                  - paragraph [ref=f1e368]: Completed
                - button [ref=f1e372] [cursor=pointer]:
                  - paragraph [ref=f1e375]: DNS & custom domain
                  - paragraph [ref=f1e376]: 5/5
                  - paragraph [ref=f1e377]: Completed
                - button [ref=f1e381] [cursor=pointer]:
                  - paragraph [ref=f1e384]: Frontend hosting
                  - paragraph [ref=f1e385]: 9/9
                  - paragraph [ref=f1e386]: Completed
                - button [ref=f1e390] [cursor=pointer]:
                  - paragraph [ref=f1e393]: Backend infrastructure
                  - paragraph [ref=f1e394]: 15/15
                  - paragraph [ref=f1e395]: Completed
                - note [ref=f1e398]:
                  - generic [ref=f1e401]: If one or more steps fail, try running the process again.
            - generic [ref=f1e402]:
              - button [expanded] [ref=f1e403] [cursor=pointer]:
                - paragraph [ref=f1e405]: hide results
              - region "Results saved to GitHub" [ref=f1e409]:
                - generic [ref=f1e412]:
                  - generic [ref=f1e413]:
                    - generic [ref=f1e414]:
                      - generic [ref=f1e415]: Results saved to GitHub
                      - status [ref=f1e416]:
                        - paragraph [ref=f1e419]: 1 not configured
                    - button "Refresh" [ref=f1e421] [cursor=pointer]
                  - generic [ref=f1e425]:
                    - generic [ref=f1e427]:
                      - generic [ref=f1e428]: ZenInstaller Private App Client ID
                      - generic [ref=f1e431]:
                        - textbox "ZenInstaller Private App Client ID" [ref=f1e432]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear ZenInstaller Private App Client ID" [ref=f1e434] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e438]:
                      - generic [ref=f1e439]: Web PubSub Endpoint
                      - generic [ref=f1e442]:
                        - textbox "Web PubSub Endpoint" [ref=f1e443]:
                          - /placeholder: not set
                          - text: zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com
                        - button "Clear Web PubSub Endpoint" [ref=f1e445] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e449]:
                      - generic [ref=f1e450]: Web PubSub Client ID
                      - generic [ref=f1e453]:
                        - textbox "Web PubSub Client ID" [ref=f1e454]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear Web PubSub Client ID" [ref=f1e456] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=f1e459]: just updated
                    - generic [ref=f1e461]:
                      - generic [ref=f1e462]: Web PubSub Tenant ID
                      - generic [ref=f1e465]:
                        - textbox "Web PubSub Tenant ID" [ref=f1e466]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000001
                        - button "Clear Web PubSub Tenant ID" [ref=f1e468] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=f1e471]: just updated
                    - generic [ref=f1e473]:
                      - generic [ref=f1e474]: API URL
                      - generic [ref=f1e477]:
                        - textbox "API URL" [ref=f1e478]:
                          - /placeholder: not set
                          - text: https://zeninstaller-private-app-mocksu.azurewebsites.net
                        - button "Clear API URL" [ref=f1e480] [cursor=pointer]
                        - group [aria-hidden]
                      - status [ref=f1e483]: just updated
                    - generic [ref=f1e485]:
                      - generic [ref=f1e486]: App Insights Connection String
                      - generic [ref=f1e489]:
                        - textbox "App Insights Connection String" [ref=f1e490]:
                          - /placeholder: not set
                        - group [aria-hidden]
                  - generic [ref=f1e491]:
                    - generic [ref=f1e492]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=f1e493] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-core-infra-mobile/settings/environments/1001/edit
      - generic [ref=f1e498] [cursor=pointer]:
        - heading [level=3] [ref=f1e499]:
          - button "Verify DNS domain Verification required Ready" [ref=f1e500]:
            - generic [ref=f1e503]:
              - generic "Verify DNS domain" [ref=f1e504]
              - generic "Verification required" [ref=f1e505]
              - generic [ref=f1e506]: Ready
        - button "Expand Verify DNS domain" [ref=f1e508]
      - generic [ref=f1e511]:
        - generic [ref=f1e512] [cursor=pointer]:
          - heading [level=3] [ref=f1e513]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=f1e514]:
              - generic [ref=f1e517]:
                - generic "Create admin users" [ref=f1e518]
                - generic "3 of 3 groups missing" [ref=f1e519]
                - generic [ref=f1e520]: Ready
          - button "Expand Create admin users" [ref=f1e522]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e526] [cursor=pointer]:
        - heading [level=3] [ref=f1e527]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e528]:
            - generic [ref=f1e531]:
              - generic "Access pass 2" [ref=f1e532]
              - generic "Could not verify user access" [ref=f1e533]
              - generic [ref=f1e534]: Error
        - button "Expand Access pass 2" [ref=f1e536]
      - generic [ref=f1e540] [cursor=pointer]:
        - heading [level=3] [ref=f1e541]:
          - button "Private Zeninstaller GA Build status unavailable Error" [ref=f1e542]:
            - generic [ref=f1e545]:
              - generic "Private Zeninstaller GA" [ref=f1e546]
              - generic "Build status unavailable" [ref=f1e547]
              - generic [ref=f1e548]: Error
        - button "Expand Private Zeninstaller GA" [ref=f1e550]
      - generic [ref=f1e554] [cursor=pointer]:
        - heading [level=3] [ref=f1e555]:
          - button "PAW Image Gallery deployments.map is not a function Error" [ref=f1e556]:
            - generic [ref=f1e559]:
              - generic "PAW Image Gallery" [ref=f1e560]
              - generic "deployments.map is not a function" [ref=f1e561]
              - generic [ref=f1e562]: Error
        - button "Expand PAW Image Gallery" [ref=f1e564]
      - generic [ref=f1e568] [cursor=pointer]:
        - heading [level=3] [ref=f1e569]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e570]:
            - generic [ref=f1e573]:
              - generic "PAW Golden Image" [ref=f1e574]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e575]
              - generic [ref=f1e576]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e578]
      - generic [ref=f1e582] [cursor=pointer]:
        - heading [level=3] [ref=f1e583]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e584]:
            - generic [ref=f1e587]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e588]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e589]
              - generic [ref=f1e590]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e592]
      - generic [ref=f1e596] [cursor=pointer]:
        - heading [level=3] [ref=f1e597]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=f1e598]:
            - generic [ref=f1e601]:
              - generic "AWS App Registration" [ref=f1e602]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e603]
              - generic [ref=f1e604]: Blocked
        - button "Expand AWS App Registration" [ref=f1e606]
      - generic [ref=f1e610] [cursor=pointer]:
        - heading [level=3] [ref=f1e611]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=f1e612]:
            - generic [ref=f1e615]:
              - generic "AWS Single Sign-on Stack" [ref=f1e616]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e617]
              - generic [ref=f1e618]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e620]
      - generic [ref=f1e624] [cursor=pointer]:
        - heading [level=3] [ref=f1e625]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=f1e626]:
            - generic [ref=f1e629]:
              - generic "Azure Subscription Budget GA" [ref=f1e630]
              - generic "CONTACT_EMAILS not set" [ref=f1e631]
              - generic [ref=f1e632]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=f1e634]
      - generic [ref=f1e638] [cursor=pointer]:
        - heading [level=3] [ref=f1e639]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=f1e640]:
            - generic [ref=f1e643]:
              - generic "AWS CloudFront GA" [ref=f1e644]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e645]
              - generic [ref=f1e646]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e648]
  - contentinfo [ref=f1e651]:
    - generic [ref=f1e653]:
      - button "View keyboard shortcuts" [ref=f1e655] [cursor=pointer]
      - paragraph [ref=f1e657]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e659] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e661] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile\resource-recovery-win32.png, writing actual.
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