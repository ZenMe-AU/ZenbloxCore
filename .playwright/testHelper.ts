/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type Locator, type Page, type Route, type TestInfo } from "@playwright/test";
import path from "node:path";

// printing debug and API info when running test
const isDebugEnabled = process.env.DEBUG?.includes("pw:api") || process.env.NODE_ENV === "development";
const sourceFileByTestInfo = new WeakMap<TestInfo, string>();

export function registerTestSourceFile(testInfo: TestInfo, sourceFile: string): void {
  sourceFileByTestInfo.set(testInfo, sourceFile);
}

export type PageSnapshotOptions = {
  userId: string;
  viewportName: string;
  testFolder?: string;
  mask?: Locator[];
  stabilizeAuth?: boolean;
};

// Returns sensitive identity fields contained by the supplied page or locator.
export function sensitiveTextMasks(root: Page | Locator): Locator[] {
  return [root.locator('[data-sensitive="true"]').filter({ visible: true })];
}

// Normalizes arbitrary strings into stable snapshot path segments.
export function safePathSegment(value: string): string {
  const safeValue = value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "");
  return safeValue || "unnamed";
}

function snapshotPath(testInfo: TestInfo, viewportName: string, fileSubstring: string): string[] {
  const testName = safePathSegment(testInfo.title.replace(/\s+\[[^\]]+\]$/, ""));
  let snapshotName = safePathSegment(`${fileSubstring}.png`);
  if (testName.toLowerCase() == "happy-path") {
    snapshotName = safePathSegment(`${testName}-${fileSubstring}.png`);
  }
  const sourceFile = sourceFileByTestInfo.get(testInfo) ?? testInfo.file;
  const relativeTestPath = path.relative(testInfo.project.testDir, sourceFile);
  const testPathSegments = relativeTestPath.split(path.sep).map((segment) => safePathSegment(segment));
  const testFile = testPathSegments.pop()?.replace(/\.spec\.(?:m?[jt]sx?)$/, "") ?? "unnamed";
  const snapshotRootEnd = Math.max(1, testPathSegments.length - 1);

  return [
    ...testPathSegments.slice(0, snapshotRootEnd),
    "snapshots",
    ...testPathSegments.slice(snapshotRootEnd),
    safePathSegment(testFile),
    safePathSegment(viewportName),
    safePathSegment(snapshotName.endsWith(".png") ? snapshotName : safePathSegment(`${snapshotName}.png`)),
  ];
}

// takes snapshot of a specific card element, rather than the whole page
export async function expectSnapshot(page: Page, locator: Locator, testInfo: TestInfo, snapshotName: string, viewportName: string, options: Pick<PageSnapshotOptions, "mask"> = {},): Promise<void> {
  await expect(locator).toBeVisible();
  if (testInfo.project.ignoreSnapshots) return;

  // Settle collapse transitions before Playwright measures the screenshot bounds.
  await expect.poll(() => locator.evaluate((element) =>
    element.getAnimations({ subtree: true }).some((animation) =>
      animation.playState === "running" && animation.effect?.getComputedTiming().iterations !== Infinity)),
  { message: "Card animations must settle before snapshot capture" }).toBe(false);

  const relativeSnapshotPath = snapshotPath(testInfo, viewportName, snapshotName);
  const originalStyle = await locator.evaluate((element) => element.getAttribute("style"));
  const maskAttribute = `data-snapshot-mask-${crypto.randomUUID()}`;
  let screenshotStyle: Awaited<ReturnType<Page["addStyleTag"]>> | undefined;

  try {
    await locator.evaluate((element) => {
      const cardElement = element as HTMLElement;
      cardElement.style.position = "absolute";
      cardElement.style.inset = "0 auto auto 0";
      cardElement.style.width = "100vw";
      cardElement.style.height = "auto";
      cardElement.style.maxWidth = "100vw";
      cardElement.style.maxHeight = "none";
      cardElement.style.overflow = "visible";
      cardElement.style.zIndex = "2147483647";
      cardElement.style.borderRadius = "0";
    });

    for (const mask of [...sensitiveTextMasks(locator), ...(options.mask ?? [])]) {
      await mask.evaluateAll((elements, attribute) => {
        for (const element of elements) element.setAttribute(attribute, "");
      }, maskAttribute);
    }

    // Browser-painted redaction respects ancestor clipping, unlike screenshot mask rectangles.
    screenshotStyle = await page.addStyleTag({
      content: `
        html { scrollbar-width: none !important; }
        html::-webkit-scrollbar { display: none !important; }
        [${maskAttribute}] {
          background: black !important;
          border-color: black !important;
          color: transparent !important;
          -webkit-text-fill-color: transparent !important;
          text-shadow: none !important;
          box-shadow: none !important;
          filter: brightness(0) !important;
        }
      `,
    });
    await expect(locator).toHaveScreenshot(relativeSnapshotPath, {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.02,
    });
  } finally {
    await screenshotStyle?.evaluate((element) => element.parentNode?.removeChild(element));
    await page.locator(`[${maskAttribute}]`).evaluateAll((elements, attribute) => {
      for (const element of elements) element.removeAttribute(attribute);
    }, maskAttribute);
    await locator.evaluate((element, style) => {
      if (style === null) {
        element.removeAttribute("style");
      } else {
        element.setAttribute("style", style);
      }
    }, originalStyle);
  }
}

export async function logMockAPI(page: Page, route: Route, status: number, body: unknown) {
  const message = `Mock Route Method : ${route.request().method()} , URL : ${route.request().url()} | Fulfilled with ${status} | Body: ${body}`;
  if (isDebugEnabled) {
    console.log(message);
  }
}

export async function expectVisibleWithin(locator: Locator, label: string, timeoutMs = 500) {
  const start = performance.now();
  try {
    await expect(locator).toBeVisible({ timeout: timeoutMs });
  } finally {
    const elapsedMs = performance.now() - start;
    console.log(`${label} visible in ${elapsedMs.toFixed(1)}ms (timeout ${timeoutMs}ms)`);
  }
}

export async function waitForLocatorContentLoaded(locator: Locator, emptyPlaceholder = "No options", label: string, timeoutMs = 500) {
  await expect.poll(
      async () => {const texts = (await locator.allTextContents()).map((value) => value.trim()).filter(Boolean);
        if (!texts.length) { return false; }
        if (texts.length === 1 && texts[0] === emptyPlaceholder) {
          return false;
        }
        return true;
      },
      { timeout: timeoutMs, message: `${label} content did not load` }
    )
    .toBeTruthy();
}
