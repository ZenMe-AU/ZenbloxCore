# Allow Zeninstaller access to GitHub

ZenInstaller uses a GitHub OAuth App (an app that lets users authorize sign-in with GitHub) so you can sign in with your GitHub account. This is separate from the AWS/Azure OIDC setup — this app is what lets people log **into ZenInstaller itself**.

Sign-in runs in the browser as an OAuth **authorization code flow with PKCE** (Proof Key for Code Exchange, which helps prevent an intercepted sign-in code from being reused). The frontend sends you to GitHub, GitHub returns a code to the frontend's own origin (the site's scheme, host, and port), and the backend's `getGhToken` endpoint swaps that code for an access token — the Client Secret never leaves the server.

## Using the GitHub login card

Open the **GitHub login** card and choose one of the available methods:

- **Backend:** Select **Sign in with GitHub** and authorize ZenInstaller on GitHub. The browser holds the access token for the session and sends it with requests through ZenInstaller's backend; the token is not stored on the server. After returning, the card should show **Authenticated as** and your GitHub username. This mode requires the deployment's OAuth app and backend to be configured.
- **Direct (PAT):** Paste a GitHub Personal Access Token and select **Connect with PAT**. The browser talks to GitHub directly; GitHub API requests do not go through ZenInstaller's backend. The card accepts tokens beginning with `ghp_` or `github_pat_` and recommends `repo + workflow` scopes. For a fine-grained token, grant access to the needed repositories and permissions for the actions you plan to perform.

Create tokens from GitHub's [personal access token settings](https://github.com/settings/personal-access-tokens). Your organization may restrict token types or require approval or SSO authorization. A recognized token format does not guarantee permission for every repository action.

If the token format is rejected, check that it starts with `ghp_` or `github_pat_` and remove surrounding spaces. If sign-in succeeds but a repository action fails, check that the token is active and has access and permissions for the target. For an OAuth or redirect error on a deployment you host, check the callback URL in Step 2; on a hosted deployment, contact its support channel. To switch accounts, sign out from the card and connect the other account.

> For local development, `GITHUB_TOKEN` in `zeninstallerPvt/func/local.settings.json` can be used by the Functions backend as a development fallback for GitHub API requests. It does not skip the GitHub OAuth sign-in in the card's **Backend** mode. To sign into the local UI without configuring an OAuth app, use **Direct (PAT)**. Do not commit `local.settings.json` or `.env` files.

## Step 1 — Add ZenInstaller app to your organisation

https://github.com/marketplace?query=zeninstaller

---

## Step 2 — Create the OAuth App

We do not need your GitHub Client Secret in ZenInstaller, but we do need a **Client ID** to allow your private ZenInstaller to communicate with your private GitHub repository. Here's how to create an OAuth app registration:

1. **Navigate to GitHub Developer Settings:**
   - Go to [https://github.com/settings/applications/new](https://github.com/settings/applications/new) in your browser.
   - If this OAuth app should belong to your GitHub organization instead of your personal account, go to your organization's **Settings → Developer settings** instead.

2. **Create a new OAuth App:**
   - In the left sidebar, click **OAuth Apps**.
   - Click the **New OAuth App** button.

3. **Fill in the application details:**
   - **Application name:** A descriptive name for your app, e.g. `ZenInstaller` or `ZenInstaller Private`.
   - **Homepage URL:** Use the full origin shown in your browser's address bar when accessing this ZenInstaller UI — for example, `https://zeninstaller.your-company.example` or `http://localhost:5173`.
   - **Application description (optional):** Add a note like "OAuth app for private ZenInstaller deployment" to help you identify it later.
   - **Authorization callback URL:** Enter the same origin you used for **Homepage URL** exactly (including the scheme and port, if one is shown).

   > **Important:** Use the URL through which you are accessing this UI, whether it is a local development URL or the URL on your private network. The origin is the scheme, host, and port without the path after the host. GitHub requires the callback URL to match the frontend's URL exactly.

4. **Register the application:**
   - Click the **Register application** button.
   - GitHub will redirect you to your new app's settings page.

> **About OAuth scopes:** You don't configure scopes during OAuth app registration. Scopes (permissions that grant access to specific GitHub resources) are requested by the frontend when asking the user to authorize ZenInstaller. The frontend requests `read:user`, `user:email`, and `repo` scopes, which are configured in `corp-src/config/githubConfig.ts`.

---

## Step 3 — Copy your Client ID

1. **On your OAuth app's settings page**, look at the top section. You'll see your **Client ID** displayed (a long string of characters like `0v231kd55skxQZcs1HE`).
2. **Copy the Client ID** and paste it into ZenInstaller's **OAuth App Client ID** field under **Build settings**.

   > The Client ID is public and safe to share — it's intended to be in your frontend code and seen by browsers. Never confuse it with the Client Secret (which you do not need for ZenInstaller).

---

## Step 4 — Where to put the Client ID

The Client ID is public and belongs in the frontend build configuration.

**In ZenInstaller's Build settings:**
- Paste the Client ID you copied from Step 3 into the **OAuth App Client ID** field.
- When you click **Build**, the frontend build bakes this Client ID into the application bundle.

You do not need to create, copy, or paste a Client Secret.

Whenever the address you use to access this UI changes, update both OAuth app URLs to that new origin.

---

## Step 5 — Update the callback URL if the frontend URL ever changes

Go back to the OAuth App's settings on GitHub and update **Homepage URL** and **Authorization callback URL** whenever the URL you use to access this UI changes. Otherwise sign-in fails with a redirect URI mismatch.
