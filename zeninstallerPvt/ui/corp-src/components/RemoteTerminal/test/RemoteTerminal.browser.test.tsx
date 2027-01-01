/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Button, CssBaseline, ThemeProvider } from "@mui/material";
import { getContrastRatio, useColorScheme } from "@mui/material/styles";
import { Terminal } from "@xterm/xterm";
import { cdp, page, userEvent } from "vitest/browser";
import { expect, it, vi } from "vitest";
import theme from "../../../theme";
import "../../../App.css";
import RemoteTerminal from "../RemoteTerminal";
import type { UseRemoteTerminal } from "../useRemoteTerminal";

let fixtureId = 0;

function mount(mode: "light" | "dark" | "system") {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const terminal = new Terminal({ cursorBlink: false, disableStdin: true });
  const storageKey = `remote-terminal-test-${++fixtureId}`;
  let session: UseRemoteTerminal = {
    terminal, status: "connected", sessionId: "test-session", stage: "done", deviceCode: null,
    loggedIn: ["azure"], runnerJoined: true, error: null,
    start: vi.fn(async () => true), stop: vi.fn(), clear: vi.fn(), resize: vi.fn(), sendInput: vi.fn(() => true),
  };
  let changeMode!: ReturnType<typeof useColorScheme>["setMode"];
  function Harness() {
    changeMode = useColorScheme().setMode;
    return (
      <>
        <RemoteTerminal session={session} />
        <Button variant="outlined" data-reference="outlined">Reference</Button>
        <Button variant="contained" href="https://example.test" data-reference="contained">Reference link</Button>
      </>
    );
  }
  const render = () => flushSync(() => root.render(
    <StrictMode>
      <ThemeProvider theme={theme} defaultMode={mode} modeStorageKey={storageKey}>
        <CssBaseline />
        <Harness />
      </ThemeProvider>
    </StrictMode>,
  ));
  render();
  return {
    container, terminal,
    session: () => session,
    update: (changes: Partial<UseRemoteTerminal>) => {
      session = { ...session, ...changes };
      render();
    },
    setMode: (next: "light" | "dark" | "system") => flushSync(() => changeMode(next)),
    cleanup: () => {
      flushSync(() => root.unmount());
      terminal.dispose();
      container.remove();
      localStorage.removeItem(storageKey);
    },
  };
}

const write = (terminal: Terminal, text: string) => new Promise<void>((resolve) => terminal.write(text, resolve));

it("sends editable session history without changing the existing sign-in controls", async () => {
  const fixture = mount("light");
  try {
    fixture.update({ deviceCode: { cloud: "azure", url: "https://microsoft.com/devicelogin", code: "12345678" } });
    expect(page.getByRole("button", { name: "Copy sign-in code" }).element()).toBeTruthy();
    expect(page.getByRole("link", { name: /Open Microsoft device login/ }).element()).toBeTruthy();
    const terminalInput = vi.fn();
    const subscription = fixture.terminal.onData(terminalInput);
    fixture.terminal.focus();
    await userEvent.keyboard("blocked");
    expect(terminalInput).not.toHaveBeenCalled();
    subscription.dispose();

    const input = page.getByRole("textbox", { name: "Message to terminal" });
    const send = page.getByRole("button", { name: "Send", exact: true });
    const history = page.getByRole("button", { name: "Previous terminal inputs" });
    fixture.update({ runnerJoined: false });
    expect(input.element().hasAttribute("disabled")).toBe(true);
    expect(send.element().hasAttribute("disabled")).toBe(true);
    fixture.update({ runnerJoined: true });
    expect(history.element().hasAttribute("disabled")).toBe(true);
    await input.fill("first message");
    await userEvent.keyboard("{Enter}");
    expect(fixture.session().sendInput).toHaveBeenLastCalledWith("first message");
    expect((input.element() as HTMLInputElement).value).toBe("");
    await send.click();
    expect(fixture.session().sendInput).toHaveBeenLastCalledWith("");

    await history.click();
    await page.getByRole("menuitem", { name: "first message" }).click();
    expect((input.element() as HTMLInputElement).value).toBe("first message");
    await input.fill("edited message");
    await send.click();
    expect(fixture.session().sendInput).toHaveBeenLastCalledWith("edited message");

    vi.mocked(fixture.session().sendInput).mockReturnValueOnce(false);
    await input.fill("keep on failure");
    await send.click();
    expect((input.element() as HTMLInputElement).value).toBe("keep on failure");
    expect(fixture.container.querySelector('[role="alert"]')?.textContent).toContain("Unable to send");
    fixture.update({ status: "reconnecting" });
    expect(input.element().hasAttribute("disabled")).toBe(true);
    fixture.update({ status: "connected" });
    expect((input.element() as HTMLInputElement).value).toBe("keep on failure");
    fixture.update({ status: "closed" });
    expect((page.getByRole("textbox", { name: "Message to terminal" }).element() as HTMLInputElement).value).toBe("");
    fixture.update({ status: "connected", sessionId: "new-session" });
    expect(page.getByRole("button", { name: "Previous terminal inputs" }).element().hasAttribute("disabled")).toBe(true);
    fixture.update({ deviceCode: { cloud: "aws", url: "https://example.com/login" } });
    expect(page.getByRole("link", { name: /Open AWS sign-in/ }).element()).toBeTruthy();
    expect(fixture.container.textContent).toContain("into the terminal input.");
  } finally {
    fixture.cleanup();
  }
});

it("keeps sign-in and input in separate responsive sections without losing the draft", async () => {
  await page.viewport(1100, 800);
  const fixture = mount("light");
  try {
    fixture.update({ deviceCode: { cloud: "azure", url: "https://microsoft.com/devicelogin", code: "12345678" } });
    const signIn = page.getByRole("region", { name: "Azure device code login" }).element();
    const inputSection = page.getByRole("region", { name: "Terminal input" }).element();
    const input = page.getByRole("textbox", { name: "Message to terminal" });
    expect(signIn.getBoundingClientRect().right).toBeLessThanOrEqual(inputSection.getBoundingClientRect().left);
    await input.fill("draft");
    fixture.update({ deviceCode: null });
    expect((input.element() as HTMLInputElement).value).toBe("draft");
    fixture.update({ deviceCode: { cloud: "aws", url: "https://example.com/login" } });
    expect(page.getByRole("region", { name: "AWS console sign-in" }).element()).toBeTruthy();
    expect((input.element() as HTMLInputElement).value).toBe("draft");
    await page.viewport(390, 800);
    const aws = page.getByRole("region", { name: "AWS console sign-in" }).element();
    await expect.poll(() => inputSection.getBoundingClientRect().top).toBeGreaterThanOrEqual(aws.getBoundingClientRect().bottom);
    expect(fixture.container.scrollWidth).toBeLessThanOrEqual(fixture.container.clientWidth);
  } finally {
    fixture.cleanup();
    await page.viewport(1280, 720);
  }
});

it.each(["light", "dark"] as const)("matches the page theme and keeps coloured output readable in %s mode", async (mode) => {
  await page.viewport(1100, 800);
  const fixture = mount(mode);
  const { container, terminal } = fixture;
  try {
    await expect.poll(() => document.documentElement.getAttribute("data-mui-color-scheme")).toBe(mode);
    await expect.poll(() => terminal.options.fontSize).toBe(16);
    const palette = theme.colorSchemes[mode]!.palette;
    expect(terminal.options.theme).toMatchObject({
      background: palette.background.paper, foreground: palette.text.primary,
      selectionBackground: palette.primary.main, selectionForeground: palette.primary.contrastText,
    });
    expect(getContrastRatio(palette.text.primary, palette.background.paper)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(palette.primary.contrastText, palette.primary.main)).toBeGreaterThanOrEqual(4.5);
    const status = container.querySelector('[role="status"]')!;
    const dot = status.querySelector('[aria-hidden="true"]')!;
    expect(getContrastRatio(getComputedStyle(dot).backgroundColor, getComputedStyle(status).backgroundColor)).toBeGreaterThanOrEqual(3);
    const success = container.querySelector(".MuiAlert-standardSuccess")!;
    expect(getContrastRatio(getComputedStyle(success).color, getComputedStyle(success).backgroundColor)).toBeGreaterThanOrEqual(4.5);

    const codes = [...Array.from({ length: 8 }, (_, index) => 30 + index), ...Array.from({ length: 8 }, (_, index) => 90 + index)];
    await write(terminal, codes.map((code, index) => `\u001b[${code}m${String.fromCharCode(65 + index)}\u001b[0m `).join("") + "\r\n");
    await expect.poll(() => terminal.element!.querySelector(".xterm-rows")?.textContent).toContain("P");
    const glyph = terminal.element!.querySelector<HTMLElement>(".xterm-rows span")!;
    const glyphStyle = getComputedStyle(glyph);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    context.font = `${glyphStyle.fontWeight} ${glyphStyle.fontSize} ${glyphStyle.fontFamily}`;
    expect(glyph.getBoundingClientRect().width, `font: ${context.font}`).toBeCloseTo(context.measureText("i").width, 0);
    expect(terminal.options.fontFamily).toBe(theme.typography.technicalBody.fontFamily);
    const ansiSpans = [...terminal.element!.querySelectorAll(".xterm-rows span")];
    for (const [index, code] of codes.entries()) {
      const span = ansiSpans.find((element) => element.textContent === String.fromCharCode(65 + index));
      expect(span, `ANSI ${code} is rendered`).toBeDefined();
      expect(getContrastRatio(getComputedStyle(span!).color, palette.background.paper), `ANSI ${code}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(terminal.options.minimumContrastRatio).toBe(4.5);
    const viewport = terminal.element!.querySelector(".xterm-viewport")!;
    expect(getComputedStyle(viewport).colorScheme).toBe(mode);
    await write(terminal, "scrollback\r\n".repeat(40));
    await expect.poll(() => viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
    terminal.scrollToTop();
    await expect.poll(() => terminal.buffer.active.viewportY).toBe(0);

    fixture.update({ deviceCode: { cloud: "azure", url: "https://microsoft.com/devicelogin", code: "12345678" } });
    const matchesReference = (actual: Element, reference: Element) => {
      for (const property of ["fontFamily", "fontSize", "fontWeight", "minHeight", "padding", "borderRadius", "borderColor", "color"] as const) {
        expect(getComputedStyle(actual)[property], property).toBe(getComputedStyle(reference)[property]);
      }
    };
    const reference = container.querySelector('[data-reference="outlined"]')!;
    await userEvent.hover(status);
    await expect.poll(() => {
      matchesReference(container.querySelector('[aria-label="End terminal session"]')!, reference);
      matchesReference(container.querySelector('[aria-label="Copy sign-in code"]')!, reference);
      matchesReference(container.querySelector('a[aria-label^="Open Microsoft"]')!, container.querySelector('[data-reference="contained"]')!);
      return true;
    }).toBe(true);
    await page.elementLocator(reference).click();
    container.querySelector<HTMLElement>('[aria-label="End terminal session"]')!.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(container.querySelector('[aria-label="Copy sign-in code"]'));
    expect(getComputedStyle(document.activeElement!).outlineStyle).toBe("solid");
    fixture.update({ status: "connecting" });
    expect(getComputedStyle(status.querySelector('[aria-hidden="true"]')!).animationName).not.toBe("none");
    await cdp().send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: mode }, { name: "prefers-reduced-motion", value: "reduce" }],
    });
    await expect.poll(() => getComputedStyle(status.querySelector('[aria-hidden="true"]')!).animationName).toBe("none");

    fixture.update({ error: "Synthetic terminal failure" });
    const error = container.querySelector('[role="alert"]')!;
    expect(error.textContent).toContain("Synthetic terminal failure");
    expect(getContrastRatio(getComputedStyle(error).color, getComputedStyle(error).backgroundColor)).toBeGreaterThanOrEqual(4.5);
    await page.viewport(390, 800);
    await expect.poll(() => terminal.cols).toBeLessThan(80);
    expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
  } finally {
    fixture.cleanup();
    await cdp().send("Emulation.setEmulatedMedia", { features: [] });
    await page.viewport(1280, 720);
  }
});

it("follows both OS schemes and explicit mode changes without replacing the session or transcript", async () => {
  await cdp().send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  const fixture = mount("system");
  try {
    await expect.poll(() => document.documentElement.getAttribute("data-mui-color-scheme")).toBe("dark");
    await write(fixture.terminal, "Kept transcript\r\n");
    fixture.terminal.select(0, 0, 4);
    const element = fixture.terminal.element;
    for (const mode of ["light", "dark"] as const) {
      await cdp().send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: mode }] });
      await expect.poll(() => fixture.terminal.options.theme?.background).toBe(theme.colorSchemes[mode]!.palette.background.paper);
      expect(fixture.terminal.element).toBe(element);
      expect(fixture.terminal.buffer.active.getLine(0)?.translateToString(true)).toBe("Kept transcript");
      expect(fixture.terminal.getSelection()).toBe("Kept");
    }
    fixture.setMode("light");
    await expect.poll(() => fixture.terminal.options.theme?.background).toBe(theme.colorSchemes.light!.palette.background.paper);
    fixture.setMode("dark");
    await expect.poll(() => fixture.terminal.options.theme?.background).toBe(theme.colorSchemes.dark!.palette.background.paper);
    expect(fixture.session().sessionId).toBe("test-session");
    expect(fixture.session().status).toBe("connected");
    expect(fixture.session().start).not.toHaveBeenCalled();
    expect(fixture.session().stop).not.toHaveBeenCalled();
    expect(fixture.terminal.element).toBe(element);
    expect(fixture.terminal.getSelection()).toBe("Kept");
  } finally {
    fixture.cleanup();
    await cdp().send("Emulation.setEmulatedMedia", { features: [] });
  }
});

it("refits after root text scaling and container-only resizing without reopening xterm", async () => {
  const fixture = mount("light");
  const originalFontSize = document.documentElement.style.fontSize;
  try {
    await expect.poll(() => fixture.terminal.options.fontSize).toBe(16);
    const originalCols = fixture.terminal.cols;
    const element = fixture.terminal.element;
    document.documentElement.style.fontSize = "20px";
    await expect.poll(() => fixture.terminal.options.fontSize).toBe(20);
    await expect.poll(() => fixture.terminal.cols).toBeLessThan(originalCols);
    const scaledCols = fixture.terminal.cols;
    fixture.container.style.width = "390px";
    await expect.poll(() => fixture.terminal.cols).toBeLessThan(scaledCols);
    expect(fixture.terminal.element).toBe(element);
    expect(fixture.session().resize).toHaveBeenLastCalledWith(fixture.terminal.cols, fixture.terminal.rows);
    expect(fixture.container.scrollWidth).toBeLessThanOrEqual(fixture.container.clientWidth);
  } finally {
    document.documentElement.style.fontSize = originalFontSize;
    fixture.cleanup();
  }
});
