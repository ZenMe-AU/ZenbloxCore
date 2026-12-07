# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CoreInfraV2.spec.mts >> Happy path [Mobile-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile-light\Happy-path-not-setup-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile-light\Happy-path-provisioned-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile-light\Happy-path-end-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile-light\Happy-path-rerun-complete-win32.png, writing actual.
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
          - button "Repository & environment mock-user/mock-core-infra-mobile-light · PROD Complete" [ref=f1e48]:
            - generic [ref=f1e51]:
              - generic "Repository & environment" [ref=f1e52]
              - generic "mock-user/mock-core-infra-mobile-light · PROD" [ref=f1e53]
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
                    - generic [ref=f1e142]:
                      - generic [ref=f1e143]:
                        - generic [ref=f1e144]:
                          - generic [ref=f1e145]: COMPANY_SHORT_CODE
                          - generic [ref=f1e148]:
                            - textbox "COMPANY_SHORT_CODE" [ref=f1e149]:
                              - /placeholder: not set
                              - text: pwtests
                            - button "Clear COMPANY_SHORT_CODE" [ref=f1e151] [cursor=pointer]
                            - group [aria-hidden]
                        - paragraph [ref=f1e155]: Used to build Azure resource names, for example acme-law and acmepvt.
                      - generic [ref=f1e157]:
                        - generic [ref=f1e158]: DNS Domain
                        - generic [ref=f1e161]:
                          - textbox "DNS Domain" [ref=f1e162]:
                            - /placeholder: not set
                            - text: pwtests.example.com
                          - button "Clear DNS Domain" [ref=f1e164] [cursor=pointer]
                          - group [aria-hidden]
                    - generic [ref=f1e167]:
                      - generic [ref=f1e168]:
                        - button "Save variables" [disabled]
                      - link "Manage on GitHub (opens in new tab)" [ref=f1e169] [cursor=pointer]:
                        - /url: https://github.com/mock-user/mock-core-infra-mobile-light/settings/environments/1001/edit
            - region "Create" [ref=f1e173]:
              - generic [ref=f1e174]:
                - button "Re-run" [ref=f1e175] [cursor=pointer]
                - paragraph [ref=f1e176]: "Location: Australia East"
                - button "↩ Start over" [ref=f1e177] [cursor=pointer]
            - region "Resources" [ref=f1e178]:
              - generic [ref=f1e179]:
                - generic [ref=f1e180]: Resources
                - paragraph [ref=f1e181]: 3 groups, 13 items (groups themselves not counted)
                - button "Collapse all" [ref=f1e182] [cursor=pointer]
              - generic [ref=f1e183]:
                - generic [ref=f1e184] [cursor=pointer]:
                  - button "zbcore-pwtests-rg" [expanded] [ref=f1e185]
                  - paragraph [ref=f1e188]:
                    - link "zbcore-pwtests-rg (opens in new tab)" [ref=f1e189]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/overview
                      - text: zbcore-pwtests-rg
                      - generic [ref=f1e190]: (opens in new tab)
                  - paragraph [ref=f1e191]: 4 items
                - region "zbcore-pwtests-rg" [ref=f1e195]:
                  - table [ref=f1e196]:
                    - rowgroup [ref=f1e197]:
                      - row [ref=f1e198]:
                        - columnheader "Resource type" [ref=f1e199]
                        - columnheader "Resource name" [ref=f1e200]
                        - columnheader "Status" [ref=f1e201]
                    - rowgroup [ref=f1e202]:
                      - row [ref=f1e203]:
                        - cell "Log Analytics" [ref=f1e204]
                        - cell [ref=f1e205]:
                          - paragraph [ref=f1e207]:
                            - link "zbcore-pwtests-law (opens in new tab)" [ref=f1e208] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.OperationalInsights/workspaces/zbcore-pwtests-law/overview
                              - text: zbcore-pwtests-law
                              - generic [ref=f1e209]: (opens in new tab)
                        - cell "Already exists" [ref=f1e210]
                      - row [ref=f1e215]:
                        - cell "Storage account" [ref=f1e216]
                        - cell [ref=f1e217]:
                          - paragraph [ref=f1e219]:
                            - link "zbcorepwtestsstor (opens in new tab)" [ref=f1e220] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/overview
                              - text: zbcorepwtestsstor
                              - generic [ref=f1e221]: (opens in new tab)
                        - cell "Already exists" [ref=f1e222]
                      - row [ref=f1e227]:
                        - cell "State container" [ref=f1e228]
                        - cell [ref=f1e229]:
                          - paragraph [ref=f1e231]:
                            - link "terraformstate (opens in new tab)" [ref=f1e232] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor/containersList
                              - text: terraformstate
                              - generic [ref=f1e233]: (opens in new tab)
                        - cell "Already exists" [ref=f1e234]
                      - row [ref=f1e239]:
                        - cell "DNS zone" [ref=f1e240]
                        - cell [ref=f1e241]:
                          - paragraph [ref=f1e243]:
                            - link "pwtests.example.com (opens in new tab)" [ref=f1e244] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/pwtests.example.com/overview
                              - text: pwtests.example.com
                              - generic [ref=f1e245]: (opens in new tab)
                        - cell "Already exists" [ref=f1e246]
              - generic [ref=f1e251]:
                - generic [ref=f1e252] [cursor=pointer]:
                  - button "zeninstaller-private-rg" [expanded] [ref=f1e253]
                  - paragraph [ref=f1e256]:
                    - link "zeninstaller-private-rg (opens in new tab)" [ref=f1e257]:
                      - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/overview
                      - text: zeninstaller-private-rg
                      - generic [ref=f1e258]: (opens in new tab)
                  - paragraph [ref=f1e259]: 6 items
                - region "zeninstaller-private-rg" [ref=f1e263]:
                  - table [ref=f1e264]:
                    - rowgroup [ref=f1e265]:
                      - row [ref=f1e266]:
                        - columnheader "Resource type" [ref=f1e267]
                        - columnheader "Resource name" [ref=f1e268]
                        - columnheader "Status" [ref=f1e269]
                    - rowgroup [ref=f1e270]:
                      - row [ref=f1e271]:
                        - cell "Log Analytics" [ref=f1e272]
                        - cell [ref=f1e273]:
                          - paragraph [ref=f1e275]:
                            - link "zeninstaller-private-law (opens in new tab)" [ref=f1e276] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.OperationalInsights/workspaces/zeninstaller-private-law/overview
                              - text: zeninstaller-private-law
                              - generic [ref=f1e277]: (opens in new tab)
                        - cell "Already exists" [ref=f1e278]
                      - row [ref=f1e283]:
                        - cell "Application Insights" [ref=f1e284]
                        - cell [ref=f1e285]:
                          - paragraph [ref=f1e287]:
                            - link "zeninstaller-private-ai (opens in new tab)" [ref=f1e288] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Insights/components/zeninstaller-private-ai/overview
                              - text: zeninstaller-private-ai
                              - generic [ref=f1e289]: (opens in new tab)
                        - cell "Already exists" [ref=f1e290]
                      - row [ref=f1e295]:
                        - cell "Site storage account" [ref=f1e296]
                        - cell [ref=f1e297]:
                          - paragraph [ref=f1e299]:
                            - link "zeninstallerpvtwebmocksu (opens in new tab)" [ref=f1e300] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu/overview
                              - text: zeninstallerpvtwebmocksu
                              - generic [ref=f1e301]: (opens in new tab)
                        - cell "Already exists" [ref=f1e302]
                      - row [ref=f1e307]:
                        - cell "API storage account" [ref=f1e308]
                        - cell [ref=f1e309]:
                          - paragraph [ref=f1e311]:
                            - link "zeninstallerpvtapimocksu (opens in new tab)" [ref=f1e312] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtapimocksu/overview
                              - text: zeninstallerpvtapimocksu
                              - generic [ref=f1e313]: (opens in new tab)
                        - cell "Already exists" [ref=f1e314]
                      - row [ref=f1e319]:
                        - cell "Web PubSub" [ref=f1e320]
                        - cell [ref=f1e321]:
                          - paragraph [ref=f1e323]:
                            - link "zeninstaller-private-wpubsub-mocksu (opens in new tab)" [ref=f1e324] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.SignalRService/webPubSub/zeninstaller-private-wpubsub-mocksu/overview
                              - text: zeninstaller-private-wpubsub-mocksu
                              - generic [ref=f1e325]: (opens in new tab)
                        - cell "Already exists" [ref=f1e326]
                      - row [ref=f1e331]:
                        - cell "Function App" [ref=f1e332]
                        - cell [ref=f1e333]:
                          - paragraph [ref=f1e335]:
                            - link "zeninstaller-private-app-mocksu (opens in new tab)" [ref=f1e336] [cursor=pointer]:
                              - /url: https://portal.azure.com/#@00000000-0000-0000-0000-000000000001/resource/subscriptions/mock-subscription/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Web/sites/zeninstaller-private-app-mocksu/overview
                              - text: zeninstaller-private-app-mocksu
                              - generic [ref=f1e337]: (opens in new tab)
                        - cell "Already exists" [ref=f1e338]
              - generic [ref=f1e343]:
                - generic [ref=f1e344] [cursor=pointer]:
                  - button "Microsoft Entra ID" [expanded] [ref=f1e345]
                  - paragraph [ref=f1e348]: Microsoft Entra ID
                  - paragraph [ref=f1e349]: 3 items
                - region "Microsoft Entra ID" [ref=f1e353]:
                  - table [ref=f1e354]:
                    - rowgroup [ref=f1e355]:
                      - row [ref=f1e356]:
                        - columnheader "Resource type" [ref=f1e357]
                        - columnheader "Resource name" [ref=f1e358]
                        - columnheader "Status" [ref=f1e359]
                    - rowgroup [ref=f1e360]:
                      - row [ref=f1e361]:
                        - cell "Custom domain" [ref=f1e362]
                        - cell [ref=f1e363]:
                          - paragraph [ref=f1e365]:
                            - link "pwtests.example.com (opens in new tab)" [ref=f1e366] [cursor=pointer]:
                              - /url: https://portal.azure.com/#view/Microsoft_AAD_IAM/DomainsManagementMenuBlade/~/CustomDomainNames
                              - text: pwtests.example.com
                              - generic [ref=f1e367]: (opens in new tab)
                        - cell "Already added — not yet verified" [ref=f1e368]
                      - row [ref=f1e373]:
                        - cell "Sign-in app registration" [ref=f1e374]
                        - cell [ref=f1e375]:
                          - paragraph [ref=f1e377]:
                            - link "Zeninstaller Private (opens in new tab)" [ref=f1e378] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: Zeninstaller Private
                              - generic [ref=f1e379]: (opens in new tab)
                        - cell "Created" [ref=f1e380]
                      - row [ref=f1e385]:
                        - cell "Web PubSub app registration" [ref=f1e386]
                        - cell [ref=f1e387]:
                          - paragraph [ref=f1e389]:
                            - link "zeninstaller-private-pipeline (opens in new tab)" [ref=f1e390] [cursor=pointer]:
                              - /url: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/Overview/appId/00000000-0000-0000-0000-000000000002
                              - text: zeninstaller-private-pipeline
                              - generic [ref=f1e391]: (opens in new tab)
                        - cell "Already exists" [ref=f1e392]
            - region "Deployment details" [ref=f1e397]:
              - button "Deployment details" [expanded] [ref=f1e398] [cursor=pointer]
              - generic [ref=f1e405]:
                - button [ref=f1e407] [cursor=pointer]:
                  - paragraph [ref=f1e410]: Core infrastructure
                  - paragraph [ref=f1e411]: 9/9
                  - paragraph [ref=f1e412]: Completed
                - button [ref=f1e416] [cursor=pointer]:
                  - paragraph [ref=f1e419]: DNS & custom domain
                  - paragraph [ref=f1e420]: 5/5
                  - paragraph [ref=f1e421]: Completed
                - button [ref=f1e425] [cursor=pointer]:
                  - paragraph [ref=f1e428]: Frontend hosting
                  - paragraph [ref=f1e429]: 9/9
                  - paragraph [ref=f1e430]: Completed
                - button [ref=f1e434] [cursor=pointer]:
                  - paragraph [ref=f1e437]: Backend infrastructure
                  - paragraph [ref=f1e438]: 15/15
                  - paragraph [ref=f1e439]: Completed
                - note [ref=f1e442]:
                  - generic [ref=f1e445]: If one or more steps fail, try running the process again.
            - generic [ref=f1e446]:
              - button [expanded] [ref=f1e447] [cursor=pointer]:
                - paragraph [ref=f1e449]: hide results
              - region "Results saved to GitHub" [ref=f1e453]:
                - generic [ref=f1e456]:
                  - generic [ref=f1e457]:
                    - generic [ref=f1e458]:
                      - generic [ref=f1e459]: Results saved to GitHub
                      - status [ref=f1e460]:
                        - paragraph [ref=f1e463]: 1 not configured
                    - button "Refresh" [ref=f1e465] [cursor=pointer]
                  - generic [ref=f1e469]:
                    - generic [ref=f1e471]:
                      - generic [ref=f1e472]: ZenInstaller Private App Client ID
                      - generic [ref=f1e475]:
                        - textbox "ZenInstaller Private App Client ID" [ref=f1e476]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear ZenInstaller Private App Client ID" [ref=f1e478] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e482]:
                      - generic [ref=f1e483]: Web PubSub Endpoint
                      - generic [ref=f1e486]:
                        - textbox "Web PubSub Endpoint" [ref=f1e487]:
                          - /placeholder: not set
                          - text: zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com
                        - button "Clear Web PubSub Endpoint" [ref=f1e489] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e493]:
                      - generic [ref=f1e494]: Web PubSub Client ID
                      - generic [ref=f1e497]:
                        - textbox "Web PubSub Client ID" [ref=f1e498]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000002
                        - button "Clear Web PubSub Client ID" [ref=f1e500] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e504]:
                      - generic [ref=f1e505]: Web PubSub Tenant ID
                      - generic [ref=f1e508]:
                        - textbox "Web PubSub Tenant ID" [ref=f1e509]:
                          - /placeholder: not set
                          - text: 00000000-0000-0000-0000-000000000001
                        - button "Clear Web PubSub Tenant ID" [ref=f1e511] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e515]:
                      - generic [ref=f1e516]: API URL
                      - generic [ref=f1e519]:
                        - textbox "API URL" [ref=f1e520]:
                          - /placeholder: not set
                          - text: https://zeninstaller-private-app-mocksu.azurewebsites.net
                        - button "Clear API URL" [ref=f1e522] [cursor=pointer]
                        - group [aria-hidden]
                    - generic [ref=f1e526]:
                      - generic [ref=f1e527]: App Insights Connection String
                      - generic [ref=f1e530]:
                        - textbox "App Insights Connection String" [ref=f1e531]:
                          - /placeholder: not set
                        - group [aria-hidden]
                  - generic [ref=f1e532]:
                    - generic [ref=f1e533]:
                      - button "Save variables" [disabled]
                    - link "Manage on GitHub (opens in new tab)" [ref=f1e534] [cursor=pointer]:
                      - /url: https://github.com/mock-user/mock-core-infra-mobile-light/settings/environments/1001/edit
      - generic [ref=f1e539] [cursor=pointer]:
        - heading [level=3] [ref=f1e540]:
          - button "Verify DNS domain Verification required Ready" [ref=f1e541]:
            - generic [ref=f1e544]:
              - generic "Verify DNS domain" [ref=f1e545]
              - generic "Verification required" [ref=f1e546]
              - generic [ref=f1e547]: Ready
        - button "Expand Verify DNS domain" [ref=f1e549]
      - generic [ref=f1e552]:
        - generic [ref=f1e553] [cursor=pointer]:
          - heading [level=3] [ref=f1e554]:
            - button "Create admin users 3 of 3 groups missing Ready" [ref=f1e555]:
              - generic [ref=f1e558]:
                - generic "Create admin users" [ref=f1e559]
                - generic "3 of 3 groups missing" [ref=f1e560]
                - generic [ref=f1e561]: Ready
          - button "Expand Create admin users" [ref=f1e563]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=f1e567] [cursor=pointer]:
        - heading [level=3] [ref=f1e568]:
          - button "Access pass 2 Could not verify user access Error" [ref=f1e569]:
            - generic [ref=f1e572]:
              - generic "Access pass 2" [ref=f1e573]
              - generic "Could not verify user access" [ref=f1e574]
              - generic [ref=f1e575]: Error
        - button "Expand Access pass 2" [ref=f1e577]
      - generic [ref=f1e581] [cursor=pointer]:
        - heading [level=3] [ref=f1e582]:
          - button "Private Zeninstaller GA Build status unavailable Error" [ref=f1e583]:
            - generic [ref=f1e586]:
              - generic "Private Zeninstaller GA" [ref=f1e587]
              - generic "Build status unavailable" [ref=f1e588]
              - generic [ref=f1e589]: Error
        - button "Expand Private Zeninstaller GA" [ref=f1e591]
      - generic [ref=f1e595] [cursor=pointer]:
        - heading [level=3] [ref=f1e596]:
          - button "PAW Image Gallery deployments.map is not a function Error" [ref=f1e597]:
            - generic [ref=f1e600]:
              - generic "PAW Image Gallery" [ref=f1e601]
              - generic "deployments.map is not a function" [ref=f1e602]
              - generic [ref=f1e603]: Error
        - button "Expand PAW Image Gallery" [ref=f1e605]
      - generic [ref=f1e609] [cursor=pointer]:
        - heading [level=3] [ref=f1e610]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e611]:
            - generic [ref=f1e614]:
              - generic "PAW Golden Image" [ref=f1e615]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e616]
              - generic [ref=f1e617]: Blocked
        - button "Expand PAW Golden Image" [ref=f1e619]
      - generic [ref=f1e623] [cursor=pointer]:
        - heading [level=3] [ref=f1e624]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=f1e625]:
            - generic [ref=f1e628]:
              - generic "PAW Azure Virtual Desktop" [ref=f1e629]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=f1e630]
              - generic [ref=f1e631]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=f1e633]
      - generic [ref=f1e637] [cursor=pointer]:
        - heading [level=3] [ref=f1e638]:
          - button "AWS App Registration Create admin users (create_admin_users_v2) Blocked" [ref=f1e639]:
            - generic [ref=f1e642]:
              - generic "AWS App Registration" [ref=f1e643]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e644]
              - generic [ref=f1e645]: Blocked
        - button "Expand AWS App Registration" [ref=f1e647]
      - generic [ref=f1e651] [cursor=pointer]:
        - heading [level=3] [ref=f1e652]:
          - button "AWS Single Sign-on Stack Create admin users (create_admin_users_v2) Blocked" [ref=f1e653]:
            - generic [ref=f1e656]:
              - generic "AWS Single Sign-on Stack" [ref=f1e657]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e658]
              - generic [ref=f1e659]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=f1e661]
      - generic [ref=f1e665] [cursor=pointer]:
        - heading [level=3] [ref=f1e666]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=f1e667]:
            - generic [ref=f1e670]:
              - generic "Azure Subscription Budget GA" [ref=f1e671]
              - generic "CONTACT_EMAILS not set" [ref=f1e672]
              - generic [ref=f1e673]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=f1e675]
      - generic [ref=f1e679] [cursor=pointer]:
        - heading [level=3] [ref=f1e680]:
          - button "AWS CloudFront GA Create admin users (create_admin_users_v2) Blocked" [ref=f1e681]:
            - generic [ref=f1e684]:
              - generic "AWS CloudFront GA" [ref=f1e685]
              - generic "Create admin users (create_admin_users_v2)" [ref=f1e686]
              - generic [ref=f1e687]: Blocked
        - button "Expand AWS CloudFront GA" [ref=f1e689]
  - contentinfo [ref=f1e692]:
    - generic [ref=f1e694]:
      - button "View keyboard shortcuts" [ref=f1e696] [cursor=pointer]
      - paragraph [ref=f1e698]: Terms of use coming soon.
      - link "Privacy policy" [ref=f1e700] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=f1e702] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\CoreInfraV2.spec.mts-snapshots\snapshots\CoreInfraV2\Mobile-light\Happy-path-rerun-complete-win32.png, writing actual.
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