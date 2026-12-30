/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactElement } from "react";
import { Box, Button, CircularProgress, IconButton, InputAdornment, Link, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import ClearIcon from "@mui/icons-material/Clear";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ViewLink from "../../components/ViewLink/ViewLink";
import { getGithubUserUrl, GITHUB_LOGIN_URL } from "./githubUrls";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import type { AppContext } from "../../appContext";
import type { UseGithubLoginV2 } from "./useGithubLoginV2";
import { useGithubLoginV2 } from "./useGithubLoginV2";
import { GITHUB_SIGNUP_URL } from "../../logic/github";

function Intro() {
  const docsUrl = import.meta.env.VITE_DOCS_URL || "";

  return (
    <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>
      Connect your GitHub account so ZenInstaller can create the repository, environment, and secrets needed to deploy Zenblox.{" "}
      <Link href={`${docsUrl}/Allow_access_to_GitHub`}>Need help? Click here</Link>
    </Typography>
  );
}

function GithubLoginAction({ login }: { login?: string }) {
  return <ViewLink href={login ? getGithubUserUrl(login) : GITHUB_LOGIN_URL} label={login ? "Open GitHub profile" : "Open GitHub sign-in"} />;
}

function GithubProfileButton({ privateContext }: { privateContext: UseGithubLoginV2['privateContext'] }) {
  return <GithubLoginAction login={privateContext.account?.login} />;
}

function GitHubPATButton() {
  return <ViewLink href="https://github.com/settings/tokens" label="GitHub PAT (Classic)" />;
}

export function CardContentMain({ privateContext }: UseGithubLoginV2) {
  const {
    loggingIn: authLoading,
    account: user,
    login: onLogin,
    logout: onLogout,
    mode,
    selection,
    setSelection,
    signupEmail,
    setSignupEmail,
    backendAvailable,
    token: pat,
    setToken: setPat,
    refresh: onRefresh,
    redirecting,
  } = privateContext;
  const patValue = pat?.reveal() ?? "";
  const signingIn = redirecting === "login";
  const [patError, setPatError] = useState("");
  const [showPat, setShowPat] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { refreshResult, markClicked } = useRefreshIndicator(refreshing);

  const handleRefresh = async () => {
    markClicked();
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleModeChange = (_: unknown, next: "backend" | "direct" | "signup" | null) => {
    if (!next) return;
    setSelection(next);
  };

  const handlePatSubmit = () => {
    const trimmed = patValue.trim();
    if (!trimmed.startsWith("ghp_") && !trimmed.startsWith("github_pat_")) {
      setPatError("Must be a GitHub PAT (ghp_… or github_pat_…)");
      return;
    }
    setPatError("");
    setPat(trimmed);
    onLogin();
  };

  return (
    <>
      <Box>
        <Box sx={{ mb: 2 }}>
          <Intro />
        </Box>

        {!user && (
          <Box sx={{ mb: 2 }}>
            <ToggleButtonGroup
              value={selection}
              exclusive
              onChange={handleModeChange}
              size="small"
            >
              {backendAvailable && <ToggleButton value="backend">Backend</ToggleButton>}
              <ToggleButton value="direct">Direct (PAT)</ToggleButton>
              <ToggleButton value="signup">Sign-Up</ToggleButton>
            </ToggleButtonGroup>
            {selection === "backend" && (
              <Typography color="text.muted" sx={{ mt: 1 }}>
                Backend signs you in through GitHub's OAuth flow and routes GitHub API requests through ZenInstaller's backend; your access token stays in this
                browser session and is sent with those requests, but is not stored on the server.
              </Typography>
            )}
          </Box>
        )}

        {authLoading ? (
          <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1 }}>
            <CircularProgress aria-label={signingIn ? "Signing you in" : "Verifying access"} size={16} sx={{ color: "text.disabled" }} />
            <Typography color="text.muted">{signingIn ? "Signing you in..." : "Verifying access..."}</Typography>
          </Box>
        ) : !user ? (
          selection === "signup" ? (
            <Box
              component="form"
              action={GITHUB_SIGNUP_URL}
              method="get"
              target="_blank"
              rel="noopener noreferrer"
              sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 480 }}
            >
              <Typography color="text.secondary">
                Enter your email to open GitHub signup in a new tab with it prefilled. Complete the remaining signup steps on GitHub, then return and connect
                using Direct (PAT).
              </Typography>
              <TextField
                label="Email address"
                name="user_email"
                type="email"
                autoComplete="email"
                required
                fullWidth
                size="small"
                value={signupEmail}
                onChange={(event) => setSignupEmail(event.target.value)}
                helperText="Your email is sent to GitHub only when you continue. No account is created automatically."
              />
              <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
                Continue to GitHub signup
              </Button>
            </Box>
          ) : selection === "direct" ? (
            <Box
              component="form"
              // Gives the browser's password manager a real submit to detect, so it can offer to save the token.
              onSubmit={(e) => {
                e.preventDefault();
                handlePatSubmit();
              }}
              sx={{ display: "flex", flexDirection: "column", gap: 1, maxWidth: 400 }}
            >
              {/* Password managers key an entry on a username; the token alone gives them nothing to name it by. */}
              <input type="text" name="username" autoComplete="username" value="github-pat" readOnly hidden />
              <TextField
                size="small"
                type={showPat ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder="ghp_… or github_pat_…"
                value={patValue}
                onChange={(e) => {
                  setPat(e.target.value);
                  setPatError("");
                }}
                error={!!patError}
                helperText={patError || "Create Personal Access Token (Classic) in GitHub settings and select repo and workflow access scopes"}
                aria-label="GitHub Personal Access Token"
                className="corpTechnicalInput"
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      {patValue && (
                        <IconButton
                          aria-label="Clear GitHub Personal Access Token"
                          size="small"
                          onClick={() => {
                            setPat("");
                            setPatError("");
                          }}
                          tabIndex={-1}
                        >
                          <ClearIcon sx={{ typography: "caption", color: "text.muted" }} />
                        </IconButton>
                      )}
                      <IconButton
                        size="small"
                        onClick={() => setShowPat((v) => !v)}
                        edge="end"
                        tabIndex={-1}
                        aria-label={showPat ? "Hide token" : "Show token"}
                      >
                        {showPat ? <VisibilityOffIcon sx={{ typography: "caption", color: "text.muted" }} /> : <VisibilityIcon sx={{ typography: "caption", color: "text.muted" }} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                FormHelperTextProps={{ role: patError ? "alert" : undefined }}
              />
              <Button
                variant="contained"
                type="submit"
                disabled={!patValue.trim() || signingIn}
                startIcon={signingIn ? <CircularProgress size={14} sx={{ color: "text.disabled" }} /> : undefined}
                sx={{
                  alignSelf: "flex-start",
                }}
              >
                {signingIn ? "Connecting..." : "Connect with PAT"}
              </Button>
            </Box>
          ) : (
            <Button
              variant="contained"
              onClick={onLogin}
              disabled={signingIn}
              startIcon={signingIn ? <CircularProgress size={14} sx={{ color: "text.disabled" }} /> : undefined}
            >
              {signingIn ? "Connecting..." : "Connect with Backend"}
            </Button>
          )
        ) : (
          <Box role="status" aria-live="polite">
            <Typography color="text.muted" sx={{ mb: 2 }}>
              Authenticated as{" "}
              <Box component="span" data-sensitive="true" sx={{ color: "success.main", fontWeight: 600 }}>
                {user.login}
              </Box>
              {mode === "direct" && (
                <Box component="span" sx={{ color: "text.muted" }}>
                  {" "}
                  · PAT mode
                </Box>
              )}
              . You can sign out and connect a different account below.
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Button
                size="small"
                variant="contained"
                color="error"
                onClick={onLogout}
              >
                Sign out
              </Button>
              {/* PAT mode re-verifies the same token, so refreshing only means anything for a backend session. */}
              {mode === "backend" && <RefreshButton busy={refreshing} result={refreshResult} onClick={handleRefresh} />}
            </Box>
          </Box>
        )}
      </Box>
    </>
  );
}

function GithubSignupButton() {
  return <ViewLink href={GITHUB_SIGNUP_URL} label="Sign up" />;
}

const CardEntrypoint = ({ appCtx }: CardEntrypointProps): ReactElement => {
  const card = useGithubLoginV2(appCtx);
  const { baseCardContext, privateContext } = card;
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<Intro />}
      ribbonButtonsPanel={
        <>
          <GithubProfileButton privateContext={privateContext} /> <GitHubPATButton />
        </>
      }
    >
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
};

export default CardEntrypoint;
