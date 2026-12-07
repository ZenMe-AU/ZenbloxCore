# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CardAccessibility.spec.mts >> Installer accessibility >> 320px reflow and accessibility media preferences preserve the page and card boundary
- Location: CardAccessibility.spec.mts:313:3

# Error details

```
Error: expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 2
Received:    0
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - link "Skip to main content" [ref=e5] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=e6]:
    - generic [aria-hidden] [ref=e7]: ZB
    - heading "Zenblox Core Environment Installer" [level=1] [ref=e8]
    - 'generic "Color scheme: System. Switch to light mode." [ref=e10]':
      - 'button "Color scheme: System. Switch to light mode." [ref=e11] [cursor=pointer]'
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
          - heading "Refreshing latest state" [level=2] [ref=e27]
          - status [ref=e28]: Finalising refreshed state
        - progressbar "Refreshing latest state for" [ref=e29]
      - generic [ref=e31] [cursor=pointer]:
        - heading [level=3] [ref=e32]:
          - button "GitHub Login Connect your GitHub account Ready" [expanded] [active] [ref=e33]:
            - generic [ref=e36]:
              - generic "GitHub Login" [ref=e37]
              - generic "Connect your GitHub account" [ref=e38]
              - generic [ref=e39]: Ready
        - generic [ref=e40]:
          - link "Open GitHub sign-in (opens in new tab)" [ref=e42]:
            - /url: https://github.com/login
          - button "Collapse GitHub Login" [expanded] [ref=e46]
      - generic [ref=e52] [cursor=pointer]:
        - heading [level=3] [ref=e53]:
          - button "Repository & environment Sign in to GitHub login 2 Blocked" [ref=e54]:
            - generic [ref=e57]:
              - generic "Repository & environment" [ref=e58]
              - generic "Sign in to GitHub login 2" [ref=e59]
              - generic [ref=e60]: Blocked
        - button "Expand Repository & environment" [ref=e62]
      - generic [ref=e66] [cursor=pointer]:
        - heading [level=3] [ref=e67]:
          - button "Azure Login Sign in to Azure Ready" [ref=e68]:
            - generic [ref=e71]:
              - generic "Azure Login" [ref=e72]
              - generic "Sign in to Azure" [ref=e73]
              - generic [ref=e74]: Ready
        - button "Expand Azure Login" [ref=e76]
      - generic [ref=e80] [cursor=pointer]:
        - heading [level=3] [ref=e81]:
          - button "Azure subscription Azure Login (azure_login_v2) Blocked" [ref=e82]:
            - generic [ref=e85]:
              - generic "Azure subscription" [ref=e86]
              - generic "Azure Login (azure_login_v2)" [ref=e87]
              - generic [ref=e88]: Blocked
        - button "Expand Azure subscription" [ref=e90]
      - generic [ref=e94] [cursor=pointer]:
        - heading [level=3] [ref=e95]:
          - button "GitHub Azure App Registration Azure Login (azure_login_v2) Blocked" [ref=e96]:
            - generic [ref=e99]:
              - generic "GitHub Azure App Registration" [ref=e100]
              - generic "Azure Login (azure_login_v2)" [ref=e101]
              - generic [ref=e102]: Blocked
        - button "Expand GitHub Azure App Registration" [ref=e104]
      - generic [ref=e108] [cursor=pointer]:
        - heading [level=3] [ref=e109]:
          - button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked" [ref=e110]:
            - generic [ref=e113]:
              - generic "Private Zeninstaller environment" [ref=e114]
              - generic "Azure Login (azure_login_v2)" [ref=e115]
              - generic [ref=e116]: Blocked
        - button "Expand Private Zeninstaller environment" [ref=e118]
      - generic [ref=e122] [cursor=pointer]:
        - heading [level=3] [ref=e123]:
          - button "Verify DNS domain Azure Login (azure_login_v2) Blocked" [ref=e124]:
            - generic [ref=e127]:
              - generic "Verify DNS domain" [ref=e128]
              - generic "Azure Login (azure_login_v2)" [ref=e129]
              - generic [ref=e130]: Blocked
        - button "Expand Verify DNS domain" [ref=e132]
      - generic [ref=e136] [cursor=pointer]:
        - heading [level=3] [ref=e137]:
          - button "Create admin users Azure Login (azure_login_v2) Blocked" [ref=e138]:
            - generic [ref=e141]:
              - generic "Create admin users" [ref=e142]
              - generic "Azure Login (azure_login_v2)" [ref=e143]
              - generic [ref=e144]: Blocked
        - button "Expand Create admin users" [ref=e146]
      - generic [ref=e150] [cursor=pointer]:
        - heading [level=3] [ref=e151]:
          - button "Access pass 2 Sign in with Azure login 2 Blocked" [ref=e152]:
            - generic [ref=e155]:
              - generic "Access pass 2" [ref=e156]
              - generic "Sign in with Azure login 2" [ref=e157]
              - generic [ref=e158]: Blocked
        - button "Expand Access pass 2" [ref=e160]
      - generic [ref=e164] [cursor=pointer]:
        - heading [level=3] [ref=e165]:
          - button "Private Zeninstaller GA Azure Login (azure_login_v2) Blocked" [ref=e166]:
            - generic [ref=e169]:
              - generic "Private Zeninstaller GA" [ref=e170]
              - generic "Azure Login (azure_login_v2)" [ref=e171]
              - generic [ref=e172]: Blocked
        - button "Expand Private Zeninstaller GA" [ref=e174]
      - generic [ref=e178] [cursor=pointer]:
        - heading [level=3] [ref=e179]:
          - button "PAW Image Gallery GitHub Login (github_login_v2) Blocked" [ref=e180]:
            - generic [ref=e183]:
              - generic "PAW Image Gallery" [ref=e184]
              - generic "GitHub Login (github_login_v2)" [ref=e185]
              - generic [ref=e186]: Blocked
        - button "Expand PAW Image Gallery" [ref=e188]
      - generic [ref=e192] [cursor=pointer]:
        - heading [level=3] [ref=e193]:
          - button "PAW Golden Image GitHub Login (github_login_v2) Blocked" [ref=e194]:
            - generic [ref=e197]:
              - generic "PAW Golden Image" [ref=e198]
              - generic "GitHub Login (github_login_v2)" [ref=e199]
              - generic [ref=e200]: Blocked
        - button "Expand PAW Golden Image" [ref=e202]
      - generic [ref=e206] [cursor=pointer]:
        - heading [level=3] [ref=e207]:
          - button "PAW Azure Virtual Desktop GitHub Login (github_login_v2) Blocked" [ref=e208]:
            - generic [ref=e211]:
              - generic "PAW Azure Virtual Desktop" [ref=e212]
              - generic "GitHub Login (github_login_v2)" [ref=e213]
              - generic [ref=e214]: Blocked
        - button "Expand PAW Azure Virtual Desktop" [ref=e216]
      - generic [ref=e220] [cursor=pointer]:
        - heading [level=3] [ref=e221]:
          - button "AWS App Registration Azure Login (azure_login_v2) Blocked" [ref=e222]:
            - generic [ref=e225]:
              - generic "AWS App Registration" [ref=e226]
              - generic "Azure Login (azure_login_v2)" [ref=e227]
              - generic [ref=e228]: Blocked
        - button "Expand AWS App Registration" [ref=e230]
      - generic [ref=e234] [cursor=pointer]:
        - heading [level=3] [ref=e235]:
          - button "AWS Single Sign-on Stack Azure Login (azure_login_v2) Blocked" [ref=e236]:
            - generic [ref=e239]:
              - generic "AWS Single Sign-on Stack" [ref=e240]
              - generic "Azure Login (azure_login_v2)" [ref=e241]
              - generic [ref=e242]: Blocked
        - button "Expand AWS Single Sign-on Stack" [ref=e244]
      - generic [ref=e248] [cursor=pointer]:
        - heading [level=3] [ref=e249]:
          - button "Azure Subscription Budget GA GitHub Login (github_login_v2) Blocked" [ref=e250]:
            - generic [ref=e253]:
              - generic "Azure Subscription Budget GA" [ref=e254]
              - generic "GitHub Login (github_login_v2)" [ref=e255]
              - generic [ref=e256]: Blocked
        - button "Expand Azure Subscription Budget GA" [ref=e258]
      - generic [ref=e262] [cursor=pointer]:
        - heading [level=3] [ref=e263]:
          - button "AWS CloudFront GA GitHub Login (github_login_v2) Blocked" [ref=e264]:
            - generic [ref=e267]:
              - generic "AWS CloudFront GA" [ref=e268]
              - generic "GitHub Login (github_login_v2)" [ref=e269]
              - generic [ref=e270]: Blocked
        - button "Expand AWS CloudFront GA" [ref=e272]
  - contentinfo [ref=e275]:
    - generic [ref=e277]:
      - button "View keyboard shortcuts" [ref=e279] [cursor=pointer]
      - paragraph [ref=e281]: Terms of use coming soon.
      - link "Privacy policy" [ref=e283] [cursor=pointer]:
        - /url: http://localhost:5173/Privacy_Policy
      - link "Support documentation" [ref=e285] [cursor=pointer]:
        - /url: http://localhost:5173/
```

# Test source

```ts
  268 |   });
  269 | 
  270 |   test("Shift+C collapses all expanded cards and ignores editable fields", async ({ page }) => {
  271 |     await page.addInitScript(() => localStorage.removeItem("zeninstaller_corp_expanded_cards"));
  272 |     await page.goto(CORP_URL);
  273 | 
  274 |     const githubToggle = page.locator("#card-github_login_v2 h3 button");
  275 |     const azureToggle = page.locator("#card-azure_login_v2 h3 button");
  276 |     await githubToggle.click();
  277 |     await azureToggle.click();
  278 |     await expect(githubToggle).toHaveAttribute("aria-expanded", "true");
  279 |     await expect(azureToggle).toHaveAttribute("aria-expanded", "true");
  280 | 
  281 |     await page.keyboard.press("Shift+C");
  282 |     await expect(githubToggle).toHaveAttribute("aria-expanded", "false");
  283 |     await expect(azureToggle).toHaveAttribute("aria-expanded", "false");
  284 | 
  285 |     await githubToggle.click();
  286 |     await page.evaluate(() => {
  287 |       const input = document.createElement("input");
  288 |       input.id = "shortcut-editable-input";
  289 |       document.body.append(input);
  290 |     });
  291 |     await page.locator("#shortcut-editable-input").focus();
  292 |     await page.keyboard.press("Shift+C");
  293 |     await expect(githubToggle).toHaveAttribute("aria-expanded", "true");
  294 |   });
  295 | 
  296 |   test("expanded Azure Login card has no axe violations", { tag: "@ux-smoke" }, async ({ page }) => {
  297 |     await page.goto(CORP_URL);
  298 |     await expandAzureLoginCardV2(page);
  299 |     await expectAxeClean(page, "expanded Azure Login card");
  300 |   });
  301 | 
  302 |   test("expanded locked card has no axe violations", { tag: "@ux-smoke" }, async ({ page }) => {
  303 |     await page.goto(CORP_URL);
  304 |     const card = page.locator("#card-dns_verify_v2");
  305 |     const toggle = card.locator("h3").getByRole("button");
  306 |     await expect(page.locator("#card-title-dns_verify_v2 .visually-hidden")).toHaveText("Blocked");
  307 |     await toggle.click();
  308 |     await expect(toggle).toHaveAttribute("aria-expanded", "true");
  309 |     await expect(card.getByText(/The following prerequisites are incomplete/)).toBeVisible();
  310 |     await expectAxeClean(page, "expanded locked card");
  311 |   });
  312 | 
  313 |   test("320px reflow and accessibility media preferences preserve the page and card boundary", async ({ page }) => {
  314 |     await page.setViewportSize({ width: 320, height: 720 });
  315 |     await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  316 |     await page.goto(CORP_URL);
  317 |     const modeToggle = page.getByRole("button", { name: "Color scheme: System. Switch to light mode." });
  318 |     await expect(modeToggle).toBeVisible();
  319 | 
  320 |     await page.keyboard.press("Tab");
  321 |     await page.keyboard.press("Tab");
  322 |     await expect(modeToggle).toBeFocused();
  323 | 
  324 |     const githubCard = page.locator("#card-github_login_v2");
  325 |     const cardToggle = githubCard.locator("h3 button");
  326 |     let cardToggleFocused = false;
  327 |     for (let attempt = 0; attempt < 100 && !cardToggleFocused; attempt += 1) {
  328 |       await page.keyboard.press("Tab");
  329 |       cardToggleFocused = await cardToggle.evaluate((element) => element === document.activeElement);
  330 |     }
  331 |     expect(cardToggleFocused).toBe(true);
  332 |     await expect(cardToggle).toBeFocused();
  333 |     await page.keyboard.press("Enter");
  334 |     await expect(cardToggle).toHaveAttribute("aria-expanded", "true");
  335 | 
  336 |     const layout = await page.evaluate(() => {
  337 |       const card = document.getElementById("card-github_login_v2");
  338 |       if (!card) throw new Error("GitHub Login card is missing");
  339 |       const transitionDuration = getComputedStyle(card).transitionDuration.split(",")[0].trim();
  340 |       const durationInSeconds = Number.parseFloat(transitionDuration) * (transitionDuration.endsWith("ms") ? 0.001 : 1);
  341 |       const title = card.querySelector("h3 button");
  342 |       const input = card.querySelector("input[placeholder]");
  343 |       if (!title) throw new Error("GitHub Login title is missing");
  344 |       const activeElement = document.activeElement;
  345 |       return {
  346 |         viewportWidth: document.documentElement.clientWidth,
  347 |         pageWidth: document.documentElement.scrollWidth,
  348 |         cardBorderStyle: getComputedStyle(card).borderTopStyle,
  349 |         cardBorderWidth: getComputedStyle(card).borderTopWidth,
  350 |         cardForcedColorAdjust: getComputedStyle(card).forcedColorAdjust,
  351 |         cardRight: card.getBoundingClientRect().right,
  352 |         titleColor: getComputedStyle(title).color,
  353 |         focusOutlineStyle: activeElement ? getComputedStyle(activeElement).outlineStyle : "none",
  354 |         focusOutlineWidth: activeElement ? getComputedStyle(activeElement).outlineWidth : "0px",
  355 |         inputLeft: input?.getBoundingClientRect().left ?? null,
  356 |         inputRight: input?.getBoundingClientRect().right ?? null,
  357 |         durationInSeconds,
  358 |       };
  359 |     });
  360 | 
  361 |     expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth);
  362 |     expect(layout.cardBorderStyle).not.toBe("none");
  363 |     expect(Number.parseFloat(layout.cardBorderWidth)).toBeGreaterThan(0);
  364 |     expect(layout.cardForcedColorAdjust).toBe("auto");
  365 |     expect(layout.cardRight).toBeLessThanOrEqual(layout.viewportWidth);
  366 |     expect(layout.titleColor).not.toBe("rgba(0, 0, 0, 0)");
  367 |     expect(layout.focusOutlineStyle).toBe("solid");
> 368 |     expect(Number.parseFloat(layout.focusOutlineWidth)).toBeGreaterThanOrEqual(2);
      |                                                         ^ Error: expect(received).toBeGreaterThanOrEqual(expected)
  369 |     if (layout.inputLeft !== null) expect(layout.inputLeft).toBeGreaterThanOrEqual(0);
  370 |     if (layout.inputRight !== null) expect(layout.inputRight).toBeLessThanOrEqual(layout.viewportWidth);
  371 |     expect(layout.durationInSeconds).toBeLessThanOrEqual(0.001);
  372 |   });
  373 | 
  374 |   test("Tab reaches every card title and Enter or Space toggles it", async ({ page }) => {
  375 |     await page.goto(CORP_URL);
  376 |     const titles = page.locator('main h3 button[aria-controls^="card-content-"]');
  377 |     const count = await titles.count();
  378 |     const visited = new Set<string>();
  379 | 
  380 |     for (let attempt = 0; attempt < 200 && visited.size < count; attempt += 1) {
  381 |       await page.keyboard.press("Tab");
  382 |       const controls = await page.evaluate(() => {
  383 |         const activeElement = document.activeElement;
  384 |         return activeElement instanceof HTMLButtonElement && activeElement.matches('h3 button[aria-controls^="card-content-"]')
  385 |           ? activeElement.getAttribute("aria-controls")
  386 |           : null;
  387 |       });
  388 |       if (controls) visited.add(controls);
  389 |     }
  390 | 
  391 |     expect(visited.size).toBe(count);
  392 | 
  393 |     for (let index = 0; index < count; index += 1) {
  394 |       const toggle = titles.nth(index);
  395 |       const key = index % 2 === 0 ? "Enter" : "Space";
  396 |       await toggle.focus();
  397 |       await expect(toggle).toBeFocused();
  398 |       await expect(toggle).toHaveAttribute("aria-expanded", "false");
  399 |       await page.keyboard.press(key);
  400 |       await expect(toggle).toHaveAttribute("aria-expanded", "true");
  401 |       await page.keyboard.press(key);
  402 |       await expect(toggle).toHaveAttribute("aria-expanded", "false");
  403 |     }
  404 |   });
  405 | });
  406 | 
```