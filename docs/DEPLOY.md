# Deploy: Vercel + Firebase (honest status)

## Vercel — correct and ready
- Project `free-ai-rock` already exists in Vercel and is linked to this GitHub repo.
- Domains: `free-ai-rock.vercel.app`, `free-ai-rock-sayanth-rock.vercel.app`,
  `free-ai-rock-git-main-sayanth-rock.vercel.app`.
- `vercel.json` in the repo root makes it a static site: no build command,
  output is the repo root, `index.html` is the app. No environment variables
  and no API key are needed for the free AI default.
- Merging to `main` triggers a production deployment automatically.
  Pull requests get preview deployments. Check the deployment is READY in
  Vercel before calling it live.
- Vercel Web Analytics is not enabled on the project yet; the
  `@vercel/analytics` dependency alone does not count visits. Enable it in
  Vercel project settings if wanted (free tier), then add the insights script.

## GitHub Pages (github.io) — same site as Vercel
- Live URL: https://sayanthrock.github.io/FREE-AI-ROCK-/ (note the trailing
  hyphen in `FREE-AI-ROCK-`; without it the address is a different repo path).
- One-time owner step (easiest): repo Settings → Pages → Build and
  deployment → Source: **Deploy from a branch**, Branch: `main`, folder:
  `/ (root)`, then Save. `index.html` is at the repo root, so github.io
  then serves the same file Vercel serves and updates on every merge.
  If Pages was off or pointing at another branch/folder, github.io kept
  serving an old copy (or nothing) while Vercel already had the new one —
  that mismatch is why github.io looked broken while Vercel worked.
- Alternative: `docs/pages-workflow.yml` is a ready GitHub Actions deploy
  workflow. The Muse GitHub App cannot create files under
  `.github/workflows/`, so the owner would copy it to
  `.github/workflows/pages.yml` and set Source to **GitHub Actions**.
  Only one of the two routes is needed.
- `.nojekyll` stops GitHub Pages from running the site through Jekyll, so
  the HTML/JS is served exactly as committed, like on Vercel.
- No API key, login, or paid plan is needed; the free AI endpoint is called
  directly from the browser on both hosts.

## Firebase — not used, nothing fake
- This repo has no Firebase config (`google-services.json`, `firebase.json`),
  no Firebase SDK, and no Firebase project is wired to the app.
- Login does not need Firebase: optional GitHub login is verified for real
  against `https://api.github.com/user` with a token the user pastes locally.
  AI chat works with no login and no key.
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
