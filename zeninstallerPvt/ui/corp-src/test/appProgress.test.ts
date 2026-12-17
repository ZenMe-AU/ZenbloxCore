/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { createAppContext } from "../appContext";
import { getAppProgress } from "../appProgress";

describe("app progress", () => {
  it("uses the goal's deduplicated prerequisites and published titles, not unrelated cards", () => {
    const store = createAppContext();
    store.update("conditional_access_v2", { title: "Policies", currentBaseCardStatus: "blocked", currentStatus: "blocked", prerequisiteIds: ["azure_login_v2", "repo_v2", "azure_subscription_v2"] });
    store.update("azure_subscription_v2", { title: "Subscription", currentBaseCardStatus: "blocked", currentStatus: "blocked", prerequisiteIds: ["azure_login_v2", "repo_v2"], azureSubscription: null, tenantId: null, subscriptionId: null });
    store.update("repo_v2", { title: "Repository", currentBaseCardStatus: "blocked", currentStatus: "blocked", prerequisiteIds: ["github_login_v2"], githubRepository: null });
    store.update("github_login_v2", { title: "GitHub", currentBaseCardStatus: "complete", currentStatus: "signed-in", prerequisiteIds: [], githubAccount: null, githubToken: null, githubMode: null });
    store.update("azure_login_v2", { title: "Azure", currentBaseCardStatus: "ready", currentStatus: "signed-out", prerequisiteIds: [], azureAccount: null, azureTenantId: null });
    store.update("access_pass_v2", { title: "Access Pass", currentBaseCardStatus: "loading", currentStatus: "loading" });

    const progress = getAppProgress(store.getSnapshot(), "conditional_access_v2");
    expect(progress.cards.map(({ id }) => id)).toEqual(["azure_login_v2", "github_login_v2", "repo_v2", "azure_subscription_v2", "conditional_access_v2"]);
    expect(progress.cards.filter(({ lifecycle }) => lifecycle === "complete")).toHaveLength(1);
    expect(progress.cards.map(({ title }) => title)).toEqual(["Azure", "GitHub", "Repository", "Subscription", "Policies"]);
    expect(progress.refreshingTitles).toEqual(["Access Pass"]);
    expect(progress.missing).toEqual([]);
    expect(progress.error).toBeNull();
  });

  it("waits for late prerequisites and reflects subsequent publication changes", () => {
    const store = createAppContext();
    store.update("conditional_access_v2", { title: "Policies", currentBaseCardStatus: "blocked", currentStatus: "blocked", prerequisiteIds: ["repo_v2"] });
    expect(getAppProgress(store.getSnapshot(), "conditional_access_v2").missing).toEqual(["repo_v2"]);
    store.update("repo_v2", { title: "Updated repository", currentBaseCardStatus: "complete", currentStatus: "complete", prerequisiteIds: [], githubRepository: null });
    const progress = getAppProgress(store.getSnapshot(), "conditional_access_v2");
    expect(progress.missing).toEqual([]);
    expect(progress.cards.map(({ title }) => title)).toEqual(["Updated repository", "Policies"]);
  });

  it("reports unpublished dependencies and cycles instead of claiming completion", () => {
    const store = createAppContext();
    store.update("conditional_access_v2", { title: "Policies", currentBaseCardStatus: "complete", currentStatus: "complete" });
    expect(getAppProgress(store.getSnapshot(), "conditional_access_v2").error).toContain("Dependencies have not been published");
    store.update("conditional_access_v2", { title: "Policies", currentBaseCardStatus: "complete", currentStatus: "complete", prerequisiteIds: ["repo_v2"] });
    store.update("repo_v2", { title: "Repository", currentBaseCardStatus: "complete", currentStatus: "complete", prerequisiteIds: ["conditional_access_v2"], githubRepository: null });
    expect(getAppProgress(store.getSnapshot(), "conditional_access_v2").error).toContain("dependency cycle");
  });
});
