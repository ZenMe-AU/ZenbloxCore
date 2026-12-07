# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: AwsSsoStackV2.spec.mts >> Happy path [Desktop-light]
- Location: ..\..\..\..\..\.playwright\viewportFixture.mts:56:17

# Error details

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AwsSsoStackV2.spec.mts-snapshots\snapshots\AwsSsoStackV2\Desktop-light\Happy-path-start-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AwsSsoStackV2.spec.mts-snapshots\snapshots\AwsSsoStackV2\Desktop-light\Happy-path-template-win32.png, writing actual.
```

```
Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AwsSsoStackV2.spec.mts-snapshots\snapshots\AwsSsoStackV2\Desktop-light\Happy-path-end-win32.png, writing actual.
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - link "Skip to main content" [ref=e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=e6]:
    - generic [aria-hidden] [ref=e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=e8]
    - 'generic "Color scheme: Light. Switch to dark mode." [ref=e10]':
      - 'button "Color scheme: Light. Switch to dark mode." [ref=e11] [cursor=pointer]'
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
          - 'button "Next step: Private Zeninstaller 2" [ref=e28] [cursor=pointer]'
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
          - button "Repository & environment mock-user/mock-installer-cards · PROD Complete" [ref=e48]:
            - generic [ref=e51]:
              - generic "Repository & environment" [ref=e52]
              - generic "mock-user/mock-installer-cards · PROD" [ref=e53]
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
      - generic [ref=e102] [cursor=pointer]:
        - heading [level=3] [ref=e103]:
          - button "Private Zeninstaller environment Complete Complete" [ref=e104]:
            - generic [ref=e107]:
              - generic "Private Zeninstaller environment" [ref=e108]
              - generic "Complete" [ref=e109]
              - generic [ref=e110]: Complete
        - button "Expand Private Zeninstaller environment" [ref=e112]
      - generic [ref=e116] [cursor=pointer]:
        - heading [level=3] [ref=e117]:
          - button "Verify DNS domain Verified · pwtests.example.com Complete" [ref=e118]:
            - generic [ref=e121]:
              - generic "Verify DNS domain" [ref=e122]
              - generic "Verified · pwtests.example.com" [ref=e123]
              - generic [ref=e124]: Complete
        - button "Expand Verify DNS domain" [ref=e126]
      - generic [ref=e129]:
        - generic [ref=e130] [cursor=pointer]:
          - heading [level=3] [ref=e131]:
            - button "Create admin users Admin groups are in Entra Complete" [ref=e132]:
              - generic [ref=e135]:
                - generic "Create admin users" [ref=e136]
                - generic "Admin groups are in Entra" [ref=e137]
                - generic [ref=e138]: Complete
          - button "Expand Create admin users" [ref=e140]
        - generic: First name
        - generic: Surname
        - generic: Mobile number
        - generic: Employee ID
      - generic [ref=e144] [cursor=pointer]:
        - heading [level=3] [ref=e145]:
          - button "Access pass 2 PrivilegedAccounts membership required Error" [ref=e146]:
            - generic [ref=e149]:
              - generic "Access pass 2" [ref=e150]
              - generic "PrivilegedAccounts membership required" [ref=e151]
              - generic [ref=e152]: Error
        - button "Expand Access pass 2" [ref=e154]
      - generic [ref=e158] [cursor=pointer]:
        - heading [level=3] [ref=e159]:
          - button "Private Zeninstaller GA VITE_GITHUB_CLIENT_ID not set Ready" [ref=e160]:
            - generic [ref=e163]:
              - generic "Private Zeninstaller GA" [ref=e164]
              - generic "VITE_GITHUB_CLIENT_ID not set" [ref=e165]
              - generic [ref=e166]: Ready
        - button "Expand Private Zeninstaller GA" [ref=e168]
      - generic [ref=e172] [cursor=pointer]:
        - heading [level=3] [ref=e173]:
          - button "PAW Image Gallery Not deployed Ready" [ref=e174]:
            - generic [ref=e177]:
              - generic "PAW Image Gallery" [ref=e178]
              - generic "Not deployed" [ref=e179]
              - generic [ref=e180]: Ready
        - button "Expand PAW Image Gallery" [ref=e182]
      - generic [ref=e186] [cursor=pointer]:
        - heading [level=3] [ref=e187]:
          - button "PAW Golden Image PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e188]:
            - generic [ref=e191]:
              - generic "PAW Golden Image" [ref=e192]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e193]
              - generic [ref=e194]: Blocked
        - button "Expand PAW Golden Image" [ref=e196]
      - generic [ref=e200] [cursor=pointer]:
        - heading [level=3] [ref=e201]:
          - button "PAW Azure Virtual Desktop PAW Image Gallery (avd_gallery_v2) Blocked" [ref=e202]:
            - generic [ref=e205]:
              - generic "PAW Azure Virtual Desktop" [ref=e206]
              - generic "PAW Image Gallery (avd_gallery_v2)" [ref=e207]
              - generic [ref=e208]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e210]
      - generic [ref=e214] [cursor=pointer]:
        - heading [level=3] [ref=e215]:
          - button "AWS App Registration PrivilegedAccounts, PrivilegedAccountApproved can open AWS Admin Console Complete" [ref=e216]:
            - generic [ref=e219]:
              - generic "AWS App Registration" [ref=e220]
              - generic "PrivilegedAccounts, PrivilegedAccountApproved can open AWS Admin Console" [ref=e221]
              - generic [ref=e222]: Complete
        - button "Expand AWS App Registration" [ref=e224]
      - generic [ref=e227]:
        - generic [ref=e228] [cursor=pointer]:
          - heading [level=3] [ref=e229]:
            - button "AWS Single Sign-on Stack AWS console sign-in and GitHub role are ready Complete" [expanded] [ref=e230]:
              - generic [ref=e233]:
                - generic "AWS Single Sign-on Stack" [ref=e234]
                - generic "AWS console sign-in and GitHub role are ready" [ref=e235]
                - generic [ref=e236]: Complete
          - generic [ref=e237]:
            - link "Open CloudFormation (opens in new tab)" [ref=e239]:
              - /url: https://console.aws.amazon.com/cloudformation/home#/stacks/create
              - generic [ref=e240]: Open CloudFormation
            - button "Collapse AWS Single Sign-on Stack" [expanded] [ref=e244]
        - region "AWS Single Sign-on Stack AWS console sign-in and GitHub role are ready Complete" [ref=e250]:
          - generic [ref=e251]:
            - paragraph [ref=e252]: "The AWS side of sign-in: a SAML provider that trusts your Entra tenant's sign-ins and the admin and read-only roles people get in the console. It also gives this repo's GitHub Actions read-only AWS access through the shared zeninstaller-github role, created if missing. Create it in CloudFormation from this template, which already has your tenant, certificate and repository in it."
            - generic [ref=e253]:
              - generic [ref=e254]:
                - generic "Regenerate" [ref=e255]:
                  - button "Regenerate the template" [ref=e256] [cursor=pointer]
                - button "Copy the template" [ref=e259] [cursor=pointer]
                - link "Download the template" [ref=e262] [cursor=pointer]:
                  - /url: data:application/x-yaml;charset=utf-8,…
              - code [ref=e266]: "AWSTemplateFormatVersion: \"2010-09-09\" Description: AWS console sign-in for the Microsoft Entra tenant 00000000-0000-0000-0000-000000000001 through its AWS Admin Console app, and read-only AWS access for the repo's GitHub Actions. Resources: EntraSamlProvider: Type: AWS::IAM::SAMLProvider Properties: Name: zeninstaller-entra-00000000-0000-0000-0000-000000000001 SamlMetadataDocument: | <?xml version=\"1.0\" encoding=\"utf-8\"?> <EntityDescriptor xmlns=\"urn:oasis:names:tc:SAML:2.0:metadata\" entityID=\"https://sts.windows.net/00000000-0000-0000-0000-000000000001/\"> <IDPSSODescriptor protocolSupportEnumeration=\"urn:oasis:names:tc:SAML:2.0:protocol\"> <KeyDescriptor use=\"signing\"> <KeyInfo xmlns=\"http://www.w3.org/2000/09/xmldsig#\"> <X509Data> <X509Certificate>bW9jayBjZXJ0aWZpY2F0ZQ==</X509Certificate> </X509Data> </KeyInfo> </KeyDescriptor> <SingleSignOnService Binding=\"urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect\" Location=\"https://login.microsoftonline.com/00000000-0000-0000-0000-000000000001/saml2\"/> </IDPSSODescriptor> </EntityDescriptor> ConsoleAdminRole: Type: AWS::IAM::Role Properties: RoleName: zeninstaller-entra-admin-00000000-0000-0000-0000-000000000001 AssumeRolePolicyDocument: Version: \"2012-10-17\" Statement: - Effect: Allow Principal: { Federated: !Ref EntraSamlProvider } Action: sts:AssumeRoleWithSAML Condition: StringEquals: { \"SAML:aud\": \"https://signin.aws.amazon.com/saml\" } ManagedPolicyArns: - arn:aws:iam::aws:policy/AdministratorAccess ConsoleReadOnlyRole: Type: AWS::IAM::Role Properties: RoleName: zeninstaller-entra-readonly-00000000-0000-0000-0000-000000000001 AssumeRolePolicyDocument: Version: \"2012-10-17\" Statement: - Effect: Allow Principal: { Federated: !Ref EntraSamlProvider } Action: sts:AssumeRoleWithSAML Condition: StringEquals: { \"SAML:aud\": \"https://signin.aws.amazon.com/saml\" } ManagedPolicyArns: - arn:aws:iam::aws:policy/ReadOnlyAccess GitHubRoleFunctionRole: Type: AWS::IAM::Role Properties: AssumeRolePolicyDocument: Version: \"2012-10-17\" Statement: - Effect: Allow Principal: { Service: lambda.amazonaws.com } Action: sts:AssumeRole ManagedPolicyArns: - arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole Policies: - PolicyName: zeninstaller-github PolicyDocument: Version: \"2012-10-17\" Statement: - Effect: Allow Action: [\"iam:GetOpenIDConnectProvider\", \"iam:CreateOpenIDConnectProvider\"] Resource: !Sub \"arn:aws:iam::${AWS::AccountId}:oidc-provider/token.actions.githubusercontent.com\" - Effect: Allow Action: [\"iam:GetRole\", \"iam:CreateRole\", \"iam:UpdateAssumeRolePolicy\"] Resource: !Sub \"arn:aws:iam::${AWS::AccountId}:role/zeninstaller-github\" - Effect: Allow Action: iam:AttachRolePolicy Resource: !Sub \"arn:aws:iam::${AWS::AccountId}:role/zeninstaller-github\" Condition: ArnEquals: { \"iam:PolicyARN\": \"arn:aws:iam::aws:policy/ReadOnlyAccess\" } GitHubRoleFunction: Type: AWS::Lambda::Function Properties: Runtime: python3.12 Handler: index.handler Timeout: 60 Role: !GetAtt GitHubRoleFunctionRole.Arn Code: ZipFile: | import json import boto3 import cfnresponse HOST = \"token.actions.githubusercontent.com\" SUB = HOST + \":sub\" THUMBPRINTS = [\"6938fd4d98bab03faadb97b34396831e3780aea1\",\"1c58a3a8518e8759bf075b76b750d4f2df264fcd\"] iam = boto3.client(\"iam\") def ensure_provider(account): arn = \"arn:aws:iam::\" + account + \":oidc-provider/\" + HOST try: iam.get_open_id_connect_provider(OpenIDConnectProviderArn=arn) except iam.exceptions.NoSuchEntityException: iam.create_open_id_connect_provider(Url=\"https://\" + HOST, ClientIDList=[\"sts.amazonaws.com\"], ThumbprintList=THUMBPRINTS) return arn def ensure_role(name, provider, subjects): statement = { \"Effect\": \"Allow\", \"Principal\": {\"Federated\": provider}, \"Action\": \"sts:AssumeRoleWithWebIdentity\", \"Condition\": {\"StringEquals\": {HOST + \":aud\": \"sts.amazonaws.com\"}, \"StringLike\": {SUB: subjects}}, } try: role = iam.get_role(RoleName=name)[\"Role\"] except iam.exceptions.NoSuchEntityException: policy = {\"Version\": \"2012-10-17\", \"Statement\": [statement]} return iam.create_role(RoleName=name, AssumeRolePolicyDocument=json.dumps(policy), Description=\"GitHub Actions OIDC role\")[\"Role\"][\"Arn\"] policy = role[\"AssumeRolePolicyDocument\"] statements = policy[\"Statement\"] if isinstance(policy[\"Statement\"], list) else [policy[\"Statement\"]] github = next((s for s in statements if SUB in s.get(\"Condition\", {}).get(\"StringLike\", {})), None) if github is None: statements.append(statement) else: current = github[\"Condition\"][\"StringLike\"][SUB] github[\"Condition\"][\"StringLike\"][SUB] = sorted(set([current] if isinstance(current, str) else current) | set(subjects)) policy[\"Statement\"] = statements iam.update_assume_role_policy(RoleName=name, PolicyDocument=json.dumps(policy)) return role[\"Arn\"] def handler(event, context): props = event[\"ResourceProperties\"] try: if event[\"RequestType\"] == \"Delete\": return cfnresponse.send(event, context, cfnresponse.SUCCESS, {}, props[\"RoleName\"]) account = context.invoked_function_arn.split(\":\")[4] arn = ensure_role(props[\"RoleName\"], ensure_provider(account), props[\"Subjects\"]) iam.attach_role_policy(RoleName=props[\"RoleName\"], PolicyArn=\"arn:aws:iam::aws:policy/ReadOnlyAccess\") cfnresponse.send(event, context, cfnresponse.SUCCESS, {\"Arn\": arn}, props[\"RoleName\"]) except Exception as err: cfnresponse.send(event, context, cfnresponse.FAILED, {}, props[\"RoleName\"], reason=str(err)) GitHubRole: Type: Custom::GitHubRole Properties: ServiceToken: !GetAtt GitHubRoleFunction.Arn RoleName: zeninstaller-github Subjects: [\"repo:mock-user@12345/mock-installer-cards@987654321:environment:PROD\",\"repo:mock-user@12345/mock-installer-cards@987654321:environment:TEST\"] Outputs: GitHubRoleArn: Description: Save as AWS_ROLE_ARN in ZenInstaller's AWS Single Sign-on Stack step. Value: !GetAtt GitHubRole.Arn"
            - list [ref=e267]:
              - listitem [ref=e268]: Download the template.
              - listitem [ref=e269]:
                - text: In CloudFormation, click Create stack → With new resources, upload the template and name the stack
                - code [ref=e270]: zeninstaller-entra-sso-00000000-0000-0000-0000-000000000001
                - text: . If the stack already exists, select it and choose Update → Replace existing template instead.
              - listitem [ref=e271]: Tick the box that acknowledges CloudFormation might create IAM resources, then submit.
              - listitem [ref=e272]:
                - text: When the stack shows CREATE_COMPLETE or UPDATE_COMPLETE, open its Outputs tab, copy the
                - code [ref=e273]: GitHubRoleArn
                - text: value and save it below as AWS_ROLE_ARN.
            - paragraph [ref=e274]: When Entra renews the AWS Admin Console signing certificate, click Regenerate and update the stack with the new template, choosing Replace existing template.
            - generic [ref=e275]:
              - generic [ref=e276]:
                - generic [ref=e277]: AWS console sign-in stack output
                - button "Refresh" [ref=e280] [cursor=pointer]
              - generic [ref=e286]:
                - generic [ref=e287]:
                  - generic [ref=e288]: AWS_ROLE_ARN
                  - generic [ref=e291]:
                    - textbox "AWS_ROLE_ARN" [ref=e292]:
                      - /placeholder: not set
                      - text: arn:aws:iam::123456789012:role/zeninstaller-github
                    - button "Clear AWS_ROLE_ARN" [ref=e294] [cursor=pointer]
                    - group [aria-hidden]
                  - status [ref=e297]: just updated
                - paragraph [ref=e299]: The GitHubRoleArn value from the stack's Outputs tab. GitHub Actions use it to read AWS.
              - generic [ref=e300]:
                - generic [ref=e301]:
                  - button "Save variables" [disabled]
                - link "Manage on GitHub (opens in new tab)" [ref=e302] [cursor=pointer]:
                  - /url: https://github.com/mock-user/mock-installer-cards/settings/environments/1001/edit
                  - generic [ref=e303]: Manage on GitHub
      - generic [ref=e308] [cursor=pointer]:
        - heading [level=3] [ref=e309]:
          - button "Azure Subscription Budget GA CONTACT_EMAILS not set Ready" [ref=e310]:
            - generic [ref=e313]:
              - generic "Azure Subscription Budget GA" [ref=e314]
              - generic "CONTACT_EMAILS not set" [ref=e315]
              - generic [ref=e316]: Ready
        - button "Expand Azure Subscription Budget GA" [ref=e318]
      - generic [ref=e322] [cursor=pointer]:
        - heading [level=3] [ref=e323]:
          - button "AWS CloudFront GA Get updated plan Ready" [ref=e324]:
            - generic [ref=e327]:
              - generic "AWS CloudFront GA" [ref=e328]
              - generic "Get updated plan" [ref=e329]
              - generic [ref=e330]: Ready
        - button "Expand AWS CloudFront GA" [ref=e332]
  - contentinfo [ref=e335]:
    - generic [ref=e337]:
      - button "View keyboard shortcuts" [ref=e339] [cursor=pointer]
      - paragraph [ref=e341]: Terms of use coming soon.
      - link "Privacy policy" [ref=e343] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e345] [cursor=pointer]:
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
      |     ^ Error: A snapshot doesn't exist at D:\D\ZBCoreJake2\zeninstallerPvt\ui\pwtests\corp-src\mock-tests\AwsSsoStackV2.spec.mts-snapshots\snapshots\AwsSsoStackV2\Desktop-light\Happy-path-end-win32.png, writing actual.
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