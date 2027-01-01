/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useVariableEditorV2 } from "../useVariableEditorV2";

it.each([
  { saved: {}, call: "createVariable", result: "saved" },
  { saved: { DNS: "old.example.com" }, call: "updateVariable", result: "saved" },
  { saved: { DNS: "ryan.example.com" }, call: null, result: "no-changes" },
] as const)("saves the domain in lowercase: $result through $call", async ({ saved, call, result }) => {
  const api = { createVariable: vi.fn(), updateVariable: vi.fn(), deleteVariable: vi.fn() };
  const onSavedKey = vi.fn();
  let editor: ReturnType<typeof useVariableEditorV2> | undefined;
  function Harness() {
    editor = useVariableEditorV2({
      keys: ["NAME", "DNS"], savedValues: saved, account: { login: "org", type: "Organization", id: 1 }, repo: "repo", envName: "prod", api, onSavedKey, keyFormats: { DNS: (domain) => domain.toLowerCase() },
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Harness />));
  await act(async () => editor!.onChange("DNS", "Ryan.Example.com"));
  expect(editor!.localValues.DNS).toBe("ryan.example.com");

  let saveResult: string | undefined;
  await act(async () => { saveResult = (await editor!.onSave()).result; });

  expect(saveResult).toBe(result);
  expect(editor!.localValues.DNS).toBe("ryan.example.com");
  if (call) {
    expect(api[call]).toHaveBeenCalledWith(expect.anything(), "repo", "DNS", "ryan.example.com", "prod");
    expect(onSavedKey).toHaveBeenCalledWith("DNS", "ryan.example.com");
  } else {
    expect(api.updateVariable).not.toHaveBeenCalled();
    expect(editor!.dirtyKeys).toEqual([]);
  }
  await act(async () => root.unmount());
});

it("leaves keys without a format as typed", async () => {
  const api = { createVariable: vi.fn(), updateVariable: vi.fn(), deleteVariable: vi.fn() };
  let editor: ReturnType<typeof useVariableEditorV2> | undefined;
  function Harness() {
    editor = useVariableEditorV2({ keys: ["NAME"], keyFormats: { DNS: (domain) => domain.toLowerCase() }, savedValues: {}, account: { login: "org", type: "Organization", id: 1 }, repo: "repo", envName: "prod", api });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Harness />));
  await act(async () => editor!.onChange("NAME", "Ryan"));
  await act(async () => { await editor!.onSave(); });
  expect(api.createVariable).toHaveBeenCalledWith(expect.anything(), "repo", "NAME", "Ryan", "prod");
  await act(async () => root.unmount());
});
