# Deploy: Vercel + Firebase (honest status)

## Vercel — correct and ready
- Project `free-ai-rock` already exists in Vercel and is linked to this GitHub repo.
- Domains: `free-ai-rock.vercel.app`, `free-ai-rock-sayanth-rock.vercel.app`,
  `free-ai-rock-git-main-sayanth-rock.vercel.app`.
- `vercel.json` in the repo root serves the static site from the repo root:
  `index.html` is the app, and `api/auth/github/*` are Vercel serverless
  functions used only for real GitHub OAuth login. No environment variables
  and no API key are needed for the free AI default.
- Merging to `main` triggers a production deployment automatically.
  Pull requests get preview deployments. Check the deployment is READY in
  Vercel before calling it live.
- Vercel Web Analytics is not enabled on the project yet; the
  `@vercel/analytics` dependency alone does not count visits. Enable it in
  Vercel project settings if wanted (free tier), then add the insights script.

## Firebase — not used, nothing fake
- This repo has no Firebase config (`google-services.json`, `firebase.json`),
  no Firebase SDK, and no Firebase project is wired to the app.
- Login does not need Firebase. Real GitHub OAuth login is implemented in
  `api/auth/github/*` (scope `read:user` only; the access token is used once
  server-side and never stored or sent to the browser; a signed httpOnly
  session cookie lasts 7 days). The older paste-a-token verify against
  `https://api.github.com/user` remains as a fallback. AI chat works with
  no login and no key.
- One-time free owner setup for OAuth (until this is done the button honestly
  says setup is needed; nothing is faked):
  1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
     Application name: `FREE AI ROCK`. Homepage URL:
     `https://free-ai-rock.vercel.app`. Authorization callback URL:
     `https://free-ai-rock.vercel.app/api/auth/github/callback`.
  2. Register the app and generate a client secret.
  3. In Vercel project `free-ai-rock` → Settings → Environment Variables
     (Production), add `GITHUB_OAUTH_CLIENT_ID` and
     `GITHUB_OAUTH_CLIENT_SECRET`. Optional: `SESSION_SECRET` (long random
     value) and `GITHUB_OAUTH_REDIRECT_URI` (only for a custom domain; it
     must exactly match the OAuth App callback URL).
  4. Redeploy, then test Settings → Login with GitHub on the Vercel site.
  Secrets go in Vercel env only — never in chat, never in the repo.
  GitHub Pages (github.io) cannot run serverless functions, so OAuth works
  on the Vercel site; token verify still works on github.io.
- Do not add a fake Firebase login. If Google login is wanted later, the owner
  must create a free Firebase project (Spark plan, no card), enable Google
  sign-in, add the Vercel domain to authorized domains, and provide the public
  web config; only then wire the SDK.

## Free AI model
- Default model: Pollinations free text endpoint
  `POST https://text.pollinations.ai/openai`, model `openai`, no key.
- Never send an `Authorization` header to the free endpoint; a dummy key
  triggers payment errors. A key is sent only when the user configures their
  own endpoint + key in Settings.
- Free tier is rate-limited per IP and best-effort; the UI says so honestly
  instead of faking a reply.
