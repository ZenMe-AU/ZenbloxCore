/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import RepoDetail from "../RepoDetail";
import theme from "../../../theme";

it("keeps repository creation visible while the template source is in advanced options", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const onClone = vi.fn();
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <RepoDetail
          accounts={[]}
          selectedAccount={null}
          onAccountChange={vi.fn()}
          repos={[]}
          selectedRepo={{ id: "new-repo", name: "new-repo", isNew: true }}
          onRepoChange={vi.fn()}
          templateStatus="checking"
          templateName={null}
          defaultTemplateRepo="owner/template"
          isPrivate
          onIsPrivateChange={vi.fn()}
          includeAllBranch={false}
          onIncludeAllBranchChange={vi.fn()}
          cloning={false}
          cloneError={null}
          onClone={onClone}
          createEnvs
          onCreateEnvsChange={vi.fn()}
          cloneEnvWarning={null}
        />
      </ThemeProvider>,
    ));

    const toggle = container.querySelector<HTMLButtonElement>('button[aria-controls="repo-v2-advanced-options"]');
    const options = container.querySelector("#repo-v2-advanced-options");
    const create = Array.from(container.querySelectorAll("button")).find((button) => button.textContent?.includes("Create Repository"));
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(options?.textContent).toContain("Clone from template");
    expect(options?.querySelector("a")?.getAttribute("href")).toBe("https://github.com/owner/template");
    expect(create).toBeTruthy();
    expect(options?.contains(create ?? null)).toBe(false);
    expect(options && create && (options.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();

    await act(async () => create?.click());
    expect(onClone).toHaveBeenCalledOnce();
    await act(async () => toggle?.click());
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
  } finally {
    await act(async () => root.unmount());
  }
});
