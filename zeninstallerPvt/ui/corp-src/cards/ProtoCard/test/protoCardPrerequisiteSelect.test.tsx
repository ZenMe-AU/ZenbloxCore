/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import { createAppContext } from "../../../appContext";
import ProtoCard from "../ProtoCard";
import theme from "../../../theme";

function publishGithubLogin(store: ReturnType<typeof createAppContext>) {
    store.update("github_login_v2", {
        title: "GitHub login 2",
        currentBaseCardStatus: "complete",
        currentStatus: "signed-in",
        githubAccount: null,
        githubToken: null,
        githubMode: null,
    });
}

function publishRepo(store: ReturnType<typeof createAppContext>, currentBaseCardStatus: "ready" | "complete") {
    store.update("repo_v2", {
        title: "Repository V2",
        currentBaseCardStatus,
        currentStatus: currentBaseCardStatus,
        githubRepository: null,
    });
}

function ProtoCardHarness({ store }: { store: ReturnType<typeof createAppContext> }) {
    return <ThemeProvider theme={theme}><ProtoCard appCtx={store} /></ThemeProvider>;
}

async function expandCard(container: HTMLElement) {
    await act(async () => container.querySelector<HTMLButtonElement>("#card-title-proto_card button")?.click());
}

async function setPrerequisite(container: HTMLElement, value: string) {
    const select = container.querySelector<HTMLSelectElement>("#proto-card-prerequisites select");
    expect(select).toBeDefined();
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
        select!.dispatchEvent(new Event("change", { bubbles: true }));
    });
}

it("offers a registered failed prerequisite as a card action", async () => {
    vi.useFakeTimers();
    const store = createAppContext();
    publishGithubLogin(store);
    publishRepo(store, "ready");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
        await act(async () => root.render(<ProtoCardHarness store={store} />));
        await expandCard(container);
        await act(async () => vi.advanceTimersByTime(2000));
        await setPrerequisite(container, "repo_v2");
        await act(async () => vi.advanceTimersByTime(2000));

        const repoLink = [...container.querySelectorAll<HTMLButtonElement>("button.MuiLink-root")]
            .find((button) => button.textContent?.includes("Repository V2 (repo_v2)"));
        expect(repoLink).toBeDefined();
        expect(repoLink?.type).toBe("button");
    } finally {
        await act(async () => root.unmount());
        container.remove();
        vi.useRealTimers();
    }
});

