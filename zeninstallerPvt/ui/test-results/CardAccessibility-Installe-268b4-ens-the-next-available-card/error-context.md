# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: CardAccessibility.spec.mts >> Installer accessibility >> progress summary identifies and opens the next available card
- Location: CardAccessibility.spec.mts:78:3

# Error details

```
Error: expect(locator).toHaveAccessibleName(expected) failed

Locator: locator('#card-core_infra_v2 h3 button')
Expected pattern: /Private hosting environment 2/
Received string:  "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked"
Timeout: 5000ms

Call log:
  - Expect "toHaveAccessibleName" locator('#card-core_infra_v2 h3 button') with timeout 5000ms
  - waiting for locator('#card-core_infra_v2 h3 button')
    14 × locator resolved to <button tabindex="0" type="button" aria-expanded="false" aria-controls="card-content-core_infra_v2" class="MuiButtonBase-root css-dx45d1-MuiButtonBase-root">…</button>
       - unexpected value "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked"

```

```yaml
- button "Private Zeninstaller environment Azure Login (azure_login_v2) Blocked"
```

# Test source

```ts
  1   | /*
  2   |  * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
  3   |  * @license SPDX-License-Identifier: MIT
  4   |  */
  5   | 
  6   | import AxeBuilder from "@axe-core/playwright";
  7   | import { expect, test, type Page } from "@playwright/test";
  8   | import { CORP_URL } from "../../testInit";
  9   | import { expandAzureLoginCardV2 } from "../util/cardHelperV2.mts";
  10  | 
  11  | async function expectAxeClean(page: Page, state: string) {
  12  |   const { violations } = await new AxeBuilder({ page }).exclude("[data-a11y-contrast-exception]").analyze();
  13  |   expect(violations, `Accessibility violations in ${state}`).toEqual([]);
  14  | }
  15  | 
  16  | test.describe("Installer accessibility", () => {
  17  |   test.beforeEach(async ({ page }) => {
  18  |     await page.emulateMedia({ colorScheme: "dark" });
  19  |   });
  20  | 
  21  |   test("collapsed page has no axe violations", { tag: "@ux-smoke" }, async ({ page }) => {
  22  |     await page.goto(CORP_URL);
  23  |     await expectAxeClean(page, "collapsed page");
  24  |   });
  25  | 
  26  |   test("dragging a card title selects it without toggling the card", async ({ page, context }) => {
  27  |     await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  28  |     await page.goto(CORP_URL);
  29  | 
  30  |     const toggle = page.locator("#card-github_login_v2 h3 button");
  31  |     const title = toggle.locator("span[title]").first();
  32  |     await expect(toggle).toHaveAttribute("aria-expanded", "false");
  33  |     await title.scrollIntoViewIfNeeded();
  34  |     const { left, right, middle } = await title.evaluate((element) => {
  35  |       const range = document.createRange();
  36  |       range.selectNodeContents(element);
  37  |       const bounds = range.getBoundingClientRect();
  38  |       return { left: bounds.left + 1, right: bounds.right + 2, middle: bounds.top + bounds.height / 2 };
  39  |     });
  40  | 
  41  |     await page.mouse.move(left, middle);
  42  |     await page.mouse.down();
  43  |     await page.mouse.move(right, middle, { steps: 10 });
  44  |     await page.mouse.up();
  45  |     const titleText = await title.innerText();
  46  |     expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(titleText);
  47  |     await expect(toggle).toHaveAttribute("aria-expanded", "false");
  48  |     await page.keyboard.press("ControlOrMeta+C");
  49  |     await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(titleText);
  50  | 
  51  |     await title.click();
  52  |     await expect(toggle).toHaveAttribute("aria-expanded", "true");
  53  |     await toggle.press("Enter");
  54  |     await expect(toggle).toHaveAttribute("aria-expanded", "false");
  55  |     await toggle.press("Space");
  56  |     await expect(toggle).toHaveAttribute("aria-expanded", "true");
  57  |   });
  58  | 
  59  |   test("long collapsed summaries do not change card height or accessible name", async ({ page }) => {
  60  |     await page.setViewportSize({ width: 1400, height: 900 });
  61  |     await page.goto(CORP_URL);
  62  | 
  63  |     const longSummary = "Signed in with " + "a-very-long-account-name ".repeat(8);
  64  |     const githubCard = page.locator("#card-github_login_v2");
  65  |     const summary = githubCard.locator("h3 button span[title]").nth(1);
  66  |     await summary.evaluate((element, text) => {
  67  |       element.textContent = text;
  68  |       element.setAttribute("title", text);
  69  |     }, longSummary);
  70  | 
  71  |     const githubHeight = (await githubCard.boundingBox())?.height;
  72  |     const peerHeight = (await page.locator("#card-repo_v2").boundingBox())?.height;
  73  |     expect(githubHeight).toBe(peerHeight);
  74  |     await expect(summary).toHaveAttribute("title", longSummary);
  75  |     await expect(githubCard.locator("h3 button")).toHaveAccessibleName(new RegExp(longSummary));
  76  |   });
  77  | 
  78  |   test("progress summary identifies and opens the next available card", async ({ page }) => {
  79  |     await page.goto(CORP_URL);
  80  | 
  81  |     const progressLabel = page.getByText("Deployment setup progress", { exact: true });
  82  |     await expect(progressLabel).toBeVisible();
  83  |     await expect(page.getByText("Deployment steps", { exact: true })).toHaveCount(0);
  84  |     await expect(page.getByText("0 of 20 tasks complete", { exact: true })).toHaveCount(0);
  85  |     const progressHeader = progressLabel.locator("..");
  86  |     await expect(progressHeader).toHaveCSS("display", "flex");
  87  |     await expect(progressHeader.getByRole("button", { name: "Next step: GitHub Login 2" })).toBeVisible();
  88  |     await expect(progressHeader.locator("..")).toHaveCSS("margin-bottom", "8px");
  89  |     await expect(page.getByRole("progressbar", { name: "Deployment setup progress" })).toBeVisible();
  90  |     const intro = page.locator("#installer-intro");
  91  |     const footer = page.locator("footer > div");
  92  |     await expect(intro).toHaveCSS("background-color", "rgb(27, 38, 41)");
  93  |     await expect(footer).toHaveCSS("background-color", "rgb(27, 38, 41)");
> 94  |     await expect(page.locator("#card-core_infra_v2 h3 button")).toHaveAccessibleName(/Private hosting environment 2/);
      |                                                                 ^ Error: expect(locator).toHaveAccessibleName(expected) failed
  95  |     await expect(page.locator("#card-remote_terminal_infra, #card-private_frontend_infra, #card-create_domain")).toHaveCount(0);
  96  | 
  97  |     const nextStep = page.getByRole("button", { name: "Next step: GitHub Login 2" });
  98  |     await expect(nextStep).toBeVisible();
  99  |     await nextStep.click();
  100 |     await expect(page.locator("#card-github_login_v2 h3 button")).toHaveAttribute("aria-expanded", "true");
  101 |     await expect(page.locator("#card-github_login_v2 h3 button")).toBeFocused();
  102 |   });
  103 | 
  104 |   test("prerequisite jumps focus the destination and preserve the origin", { tag: "@ux-smoke" }, async ({ page }) => {
  105 |     await page.emulateMedia({ reducedMotion: "reduce" });
  106 |     await page.goto(CORP_URL);
  107 |     await expect(page.locator("header h1")).toHaveText(await page.title());
  108 |     await expect(page.locator("header [aria-hidden=true]").filter({ hasText: "ZB" })).toHaveCount(1);
  109 |     const stage = page.locator('[id^="card-stage_"]').first();
  110 |     const origin = stage.locator("h3 button");
  111 |     await origin.focus();
  112 |     await page.keyboard.press("Enter");
  113 |     await expect(origin).toBeFocused();
  114 |     const requirement = stage.getByRole("button", { name: /repo_v2/ });
  115 |     await requirement.focus();
  116 |     await page.keyboard.press("Enter");
  117 |     const destination = page.locator("#card-repo_v2 h3 button");
  118 |     await expect(destination).toHaveAttribute("aria-expanded", "true");
  119 |     await expect(destination).toBeFocused();
  120 |     await expect(origin).toHaveAttribute("aria-expanded", "true");
  121 |   });
  122 | 
  123 |   test("collapse all returns panel focus to its heading", { tag: "@ux-smoke" }, async ({ page }) => {
  124 |     await page.goto(CORP_URL);
  125 |     const card = page.locator('[id^="card-stage_"]').first();
  126 |     const toggle = card.locator("h3 button");
  127 |     await toggle.click();
  128 |     await card.getByRole("button", { name: /repo_v2/ }).focus();
  129 |     await page.keyboard.press("Shift+C");
  130 |     await expect(toggle).toHaveAttribute("aria-expanded", "false");
  131 |     await expect(toggle).toBeFocused();
  132 |   });
  133 | 
  134 |   for (const width of [1280, 390]) {
  135 |     test(`expanded headers reflow at ${width}px`, { tag: "@ux-smoke" }, async ({ page }) => {
  136 |       await page.setViewportSize({ width, height: 900 });
  137 |       await page.goto(CORP_URL);
  138 |       const card = page.locator('[id^="card-stage_"]').first();
  139 |       await card.locator("h3 button").click();
  140 |       await expect(card.getByRole("button", { name: /repo_v2/ })).toBeVisible();
  141 |       await expect(card.locator(".MuiCollapse-root").first()).toHaveClass(/MuiCollapse-entered/);
  142 |       await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  143 |       const layout = await card.locator("h3 button").evaluate((element) => ({
  144 |         width: element.clientWidth,
  145 |         contentWidth: element.scrollWidth,
  146 |         summary: element.querySelectorAll("span[title]")[1]?.getBoundingClientRect().width,
  147 |       }));
  148 |       expect(layout.contentWidth).toBeLessThanOrEqual(layout.width);
  149 |       expect(layout.summary).toBeGreaterThan(0);
  150 |       const screenshotPath = test.info().outputPath(`expanded-header-${width}.png`);
  151 |       await card.screenshot({ path: screenshotPath });
  152 |       await test.info().attach(`expanded-header-${width}`, { path: screenshotPath, contentType: "image/png" });
  153 |     });
  154 |   }
  155 | 
  156 |   test("system color scheme follows browser preference and explicit modes persist", async ({ page }) => {
  157 |     await page.emulateMedia({ colorScheme: "light" });
  158 |     await page.goto(CORP_URL);
  159 | 
  160 |     const systemToggle = page.getByRole("button", { name: "Color scheme: System. Switch to light mode." });
  161 |     await expect(systemToggle).toBeVisible();
  162 |     await expect(page.locator("html")).toHaveAttribute("data-mui-color-scheme", "light");
  163 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(248, 250, 252)");
  164 |     await expect(page.locator("#card-github_login_v2")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  165 | 
  166 |     await page.emulateMedia({ colorScheme: "dark" });
  167 |     await expect(page.locator("html")).toHaveAttribute("data-mui-color-scheme", "dark");
  168 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(8, 13, 15)");
  169 | 
  170 |     await systemToggle.click();
  171 |     const lightToggle = page.getByRole("button", { name: "Color scheme: Light. Switch to dark mode." });
  172 |     await expect(lightToggle).toBeVisible();
  173 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(248, 250, 252)");
  174 | 
  175 |     await lightToggle.click();
  176 |     const darkToggle = page.getByRole("button", { name: "Color scheme: Dark. Switch to system mode." });
  177 |     await expect(darkToggle).toBeVisible();
  178 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(8, 13, 15)");
  179 | 
  180 |     await darkToggle.click();
  181 |     await expect(systemToggle).toHaveAccessibleName("Color scheme: System. Switch to light mode.");
  182 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(8, 13, 15)");
  183 | 
  184 |     await systemToggle.click();
  185 |     await page.reload();
  186 |     await expect(lightToggle).toBeVisible();
  187 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(248, 250, 252)");
  188 | 
  189 |     await page.emulateMedia({ colorScheme: "dark" });
  190 |     await page.reload();
  191 |     await expect(lightToggle).toBeVisible();
  192 |     await expect(page.locator("body")).toHaveCSS("background-color", "rgb(248, 250, 252)");
  193 | 
  194 |     await lightToggle.click();
```