/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearGithubToken, useGithubLoginV2, type UseGithubLoginV2 } from "../useGithubLoginV2";
import GithubLoginV2, { CardContentMain } from "../GithubLoginV2";
import { createAppContext, SensitiveToken } from "../../../appContext";
import { createGithubApi } from "../../../api/github";
import { clearStoredToken, getStoredToken, setStoredToken } from "../../../logic/tokenStore";
import { generateCodeChallenge } from "../../../logic/oauth";
import theme from "../../../theme";

const { apiMocks } = vi.hoisted(() => ({
  apiMocks: {
    verifyAuth: vi.fn(),
    fetchGithubUser: vi.fn(),
  },
}));

// Only the flag is faked: these tests assert on the real exchange's outgoing request.
vi.mock("../../../api/backend", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/backend")>()),
  BACKEND_CONFIGURED: true,
}));

vi.mock("../../../api/github", () => ({
  createGithubApi: vi.fn(() => ({ verifyAuth: apiMocks.verifyAuth })),
  fetchGithubUser: apiMocks.fetchGithubUser,
}));

// jsdom refuses real navigation, so the redirect is captured instead of followed.
const navigations: string[] = [];
let v2Store = createAppContext();
let v2QueryClient = new QueryClient();
beforeEach(() => {
  navigations.length = 0;
  v2Store = createAppContext();
  v2QueryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      origin: "http://localhost",
      pathname: "/",
      search: "",
      href: "http://localhost/",
      replace: (u: string) => navigations.push(u),
    },
  });
  Object.defineProperty(window.location, "href", {
    configurable: true,
    get: () => "http://localhost/",
    set: (u: string) => navigations.push(u),
  });
});

function V2HarnessContent({ onUpdate }: { onUpdate: (value: UseGithubLoginV2) => void }) {
  const auth = useGithubLoginV2(v2Store);
  useEffect(() => onUpdate(auth), [auth, onUpdate]);
  return (
    <ThemeProvider theme={theme}>
      <CardContentMain baseCardContext={auth.baseCardContext} privateContext={auth.privateContext} />
    </ThemeProvider>
  );
}

function V2Harness(props: { onUpdate: (value: UseGithubLoginV2) => void }) {
  return <QueryClientProvider client={v2QueryClient}><V2HarnessContent {...props} /></QueryClientProvider>;
}

function getV2Shared() {
  const entry = v2Store.getSnapshot().cards.github_login_v2;
  return entry?.initialised ? entry : undefined;
}

async function waitFor(assertion: () => void, timeoutMs = 1500) {
  const start = Date.now();
  while (true) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() - start > timeoutMs) throw error;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
  }
}

describe("useGithubLoginV2", () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    sessionStorage.clear();
    clearGithubToken();
    apiMocks.verifyAuth.mockResolvedValue({ login: "octocat" });
  });

  it("renders the V2 entrypoint through BaseCard and publishes its ready status", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(
        <QueryClientProvider client={v2QueryClient}>
          <ThemeProvider theme={theme}>
            <GithubLoginV2 appCtx={v2Store} />
          </ThemeProvider>
        </QueryClientProvider>
      ));
      await waitFor(() => {
        expect(container.querySelector("#card-github_login_v2")).not.toBeNull();
        expect(container.textContent).toContain("Connect your GitHub account");
      });
      expect(container.textContent).toContain("Need help? Click here");
      expect(getV2Shared()).toMatchObject({
        currentBaseCardStatus: "ready",
        currentStatus: "ready",
      });
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("uses the new lifecycle for sign-in, failure, retry and sign-out", async () => {
    let latest: UseGithubLoginV2 | undefined;
    let resolveVerification!: (value: { login: string }) => void;
    apiMocks.verifyAuth.mockReturnValueOnce(new Promise((resolve) => { resolveVerification = resolve; }));
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { latest = value; }} />));
      expect(latest?.baseCardContext.lifecycle).toBe("ready");
      expect(latest).not.toHaveProperty("shared");
      expect(getV2Shared()).toMatchObject({ currentBaseCardStatus: "ready", currentStatus: "ready", githubAccount: null, githubToken: null });
      await act(async () => {
        latest?.privateContext.setMode("direct");
        latest?.privateContext.setToken("ghp_test");
      });
      expect(latest?.privateContext.token).toBeInstanceOf(SensitiveToken);
      expect(latest?.privateContext.token?.reveal()).toBe("ghp_test");
      expect(JSON.stringify({ value: latest?.privateContext.token })).toBe('{"value":"[REDACTED]"}');
      expect(JSON.stringify(latest?.privateContext)).not.toContain("ghp_test");
      expect(container.querySelector<HTMLInputElement>('input[name="password"]')?.value).toBe("ghp_test");
      expect(latest).not.toHaveProperty("login");
      expect(typeof latest?.privateContext.login).toBe("function");
      expect(getV2Shared()).not.toHaveProperty("token");
      expect(JSON.stringify(getV2Shared())).not.toContain("ghp_test");
      expect(container.textContent).toContain("Connect with PAT");
      await act(async () => { void latest?.privateContext.login(); });
      expect(latest?.baseCardContext.lifecycle).toBe("action");
      expect(getV2Shared()).toMatchObject({ initialised: true, title: "GitHub Login", currentBaseCardStatus: "action", currentStatus: "signing-in", githubAccount: null, githubToken: null, githubMode: null });
      await act(async () => resolveVerification({ login: "octocat" }));
      expect(latest?.baseCardContext.lifecycle).toBe("complete");
      expect(latest?.privateContext.account).toEqual({ login: "octocat" });
      expect(JSON.stringify(getV2Shared())).not.toContain("ghp_test");
      expect(container.textContent).toContain("Authenticated as");

      await act(async () => window.dispatchEvent(new Event("auth:session-expired:github_login_v2")));
      await act(async () => { await latest?.privateContext.logout(); });
      expect(latest?.baseCardContext.lifecycle).toBe("ready");
      expect(latest?.privateContext.sessionExpired).toBe(false);
      await act(async () => latest?.privateContext.setToken("ghp_test"));
      apiMocks.verifyAuth.mockRejectedValueOnce(new Error("invalid token"));
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => { });
      try {
        await act(async () => { await latest?.privateContext.login(); });
        expect(latest?.baseCardContext.lifecycle).toBe("error");
        await act(async () => { await latest?.privateContext.login(); });
        expect(latest?.baseCardContext.lifecycle).toBe("complete");
      } finally {
        errorLog.mockRestore();
      }
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("accepts and submits a wrapped PAT from the input", async () => {
    let latest: UseGithubLoginV2 | undefined;
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { latest = value; }} />));
      await act(async () => latest?.privateContext.setMode("direct"));
      const input = container.querySelector<HTMLInputElement>('input[name="password"]')!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "  ghp_input  ");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(latest?.privateContext.token?.reveal()).toBe("  ghp_input  ");
      expect(JSON.stringify(latest?.privateContext)).not.toContain("ghp_input");
      await act(async () => input.closest("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
      expect(createGithubApi).toHaveBeenCalledWith("ghp_input");
      expect(latest?.privateContext.account).toEqual({ login: "octocat" });
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("starts OAuth with a scoped PKCE verifier and redirect", async () => {
    let latest: UseGithubLoginV2 | undefined;
    const root = createRoot(document.createElement("div"));
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { latest = value; }} />));
      await act(async () => { await latest?.privateContext.login(); });
      const verifier = sessionStorage.getItem("github_login_v2_pkce_verifier");
      expect(verifier).toBeTruthy();
      const url = new URL(navigations[0]);
      expect(`${url.origin}${url.pathname}`).toBe("https://github.com/login/oauth/authorize");
      expect(url.searchParams.get("code_challenge_method")).toBe("S256");
      expect(url.searchParams.get("code_challenge")).toBe(await generateCodeChallenge(verifier!));
      expect(url.searchParams.get("redirect_uri")).toBe(new URL(import.meta.env.BASE_URL, window.location.origin).href);
      expect(url.searchParams.get("state")).toBe("github_login_v2:http://localhost/");
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("keeps sign-up beside the V2 connection modes and limits backend copy to backend", async () => {
    let latest: UseGithubLoginV2 | undefined;
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { latest = value; }} />));
      const button = (label: string) => [...container.querySelectorAll<HTMLButtonElement>("button")]
        .find((candidate) => candidate.textContent === label)!;

      expect(button("Backend")).toBeTruthy();
      expect(button("Direct (PAT)")).toBeTruthy();
      expect(button("Sign-Up")).toBeTruthy();
      expect(container.textContent).toContain("Backend signs you in through GitHub's OAuth flow");
      expect(container.textContent).toContain("Connect with Backend");

      await act(async () => button("Direct (PAT)").click());
      expect(container.textContent).not.toContain("Backend signs you in through GitHub's OAuth flow");
      expect(container.textContent).toContain("Connect with PAT");

      await act(async () => button("Sign-Up").click());
      expect(latest?.privateContext.selection).toBe("signup");
      const email = container.querySelector<HTMLInputElement>('input[name="user_email"]')!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(email, "person@example.com");
        email.dispatchEvent(new Event("input", { bubbles: true }));
        email.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(latest?.privateContext.signupEmail).toBe("person@example.com");
      expect(container.textContent).toContain("Continue to GitHub signup");
      expect(container.querySelector<HTMLFormElement>('form[action="https://github.com/signup"]')).not.toBeNull();
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("keeps V2 credentials and expiry events scoped to the card", async () => {
    let v2: UseGithubLoginV2 | undefined;
    const root = createRoot(document.createElement("div"));
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { v2 = value; }} />));
      expect(v2?.baseCardContext.cardId).toBe("github_login_v2");
      await act(async () => {
        v2?.privateContext.setMode("direct");
        v2?.privateContext.setToken("v2-token");
      });
      apiMocks.verifyAuth.mockResolvedValueOnce({ login: "v2-user" });
      await act(async () => { await v2?.privateContext.login(); });
      setStoredToken("github_access_token", "other-oauth-token");
      setStoredToken("github_login_v2_access_token", "v2-oauth-token");
      expect(getV2Shared()).toMatchObject({ title: "GitHub Login", currentBaseCardStatus: "complete", currentStatus: "signed-in", githubAccount: { login: "v2-user" }, githubMode: "direct" });
      expect(getV2Shared()?.githubToken?.reveal()).toBe("v2-token");

      await act(async () => window.dispatchEvent(new Event("auth:session-expired")));
      expect(v2?.privateContext.sessionExpired).toBe(false);
      await act(async () => window.dispatchEvent(new Event("auth:session-expired:github_login_v2")));
      expect(v2?.privateContext.sessionExpired).toBe(true);

      await act(async () => { await v2?.privateContext.logout(); });
      expect(getStoredToken(["github_access_token"])).toBe("other-oauth-token");
      expect(getStoredToken(["github_login_v2_access_token"])).toBeNull();
      expect(getV2Shared()?.githubAccount).toBeNull();
      expect(getV2Shared()?.githubToken).toBeNull();
    } finally {
      await act(async () => root.unmount());
      clearStoredToken("github_access_token");
    }
  });

  it("uses action while restoring and verifying a saved session", async () => {
    sessionStorage.setItem("github_login_v2_auth", JSON.stringify({ mode: "direct", token: "ghp_saved" }));
    let latest: UseGithubLoginV2 | undefined;
    let resolveVerification!: (value: { login: string }) => void;
    apiMocks.verifyAuth.mockReturnValueOnce(new Promise((resolve) => { resolveVerification = resolve; }));
    const root = createRoot(document.createElement("div"));
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { latest = value; }} />));
      expect(latest?.baseCardContext.lifecycle).toBe("action");
      await act(async () => resolveVerification({ login: "octocat" }));
      expect(latest?.baseCardContext.lifecycle).toBe("complete");
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("does not restore a shared token when verification finishes after logout", async () => {
    let latest: UseGithubLoginV2 | undefined;
    let resolveVerification!: (value: { login: string }) => void;
    apiMocks.verifyAuth.mockReturnValueOnce(new Promise((resolve) => { resolveVerification = resolve; }));
    const root = createRoot(document.createElement("div"));
    try {
      await act(async () => root.render(<V2Harness onUpdate={(value) => { latest = value; }} />));
      await act(async () => { latest?.privateContext.setMode("direct"); latest?.privateContext.setToken("v2-token"); });
      await act(async () => { void latest?.privateContext.login(); });
      await act(async () => { await latest?.privateContext.logout(); });
      await act(async () => resolveVerification({ login: "late-user" }));
      expect(getV2Shared()).toMatchObject({ githubAccount: null, githubToken: null, githubMode: null, currentBaseCardStatus: "ready", currentStatus: "ready" });
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("completes the OAuth callback with the independent V2 hook", async () => {
    sessionStorage.setItem("github_login_v2_pkce_verifier", "the-verifier");
    sessionStorage.setItem("oauth_pending_code:github_login_v2", "abc123");
    sessionStorage.setItem("oauth_pending_provider:github_login_v2", "github_login_v2");
    const exchange = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: "gho_exchanged" }),
    });
    vi.stubGlobal("fetch", exchange);
    apiMocks.fetchGithubUser.mockResolvedValueOnce({ login: "octocat" });
    let latest: UseGithubLoginV2 | undefined;
    const root = createRoot(document.createElement("div"));
    try {
      await act(async () => root.render(<StrictMode>
        <V2Harness onUpdate={(value) => { latest = value; }} />
      </StrictMode>));
      await waitFor(() => {
        expect(latest?.baseCardContext.lifecycle).toBe("complete");
        expect(latest?.privateContext.account?.login).toBe("octocat");
      });
      expect(JSON.parse(exchange.mock.calls[0][1].body)).toMatchObject({ code: "abc123", code_verifier: "the-verifier" });
      expect(JSON.parse(exchange.mock.calls[0][1].body).redirect_uri).toBe(new URL(import.meta.env.BASE_URL, window.location.origin).href);
      expect(exchange).toHaveBeenCalledOnce();
      expect(getStoredToken(["github_login_v2_access_token"])).toBe("gho_exchanged");
      expect(getV2Shared()?.githubToken?.reveal()).toBe("gho_exchanged");
      expect(sessionStorage.getItem("github_login_v2_login")).toBe("success");
      expect(sessionStorage.getItem("oauth_pending_code:github_login_v2")).toBeNull();
      expect(sessionStorage.getItem("github_login_v2_pkce_verifier")).toBeNull();
    } finally {
      await act(async () => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
