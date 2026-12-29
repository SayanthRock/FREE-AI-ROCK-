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

## Firebase — Google login wired, owner config pending
- Settings has a real **Continue with Google** button (`google-login.js`)
  using Firebase Authentication (`signInWithPopup`, `onAuthStateChanged`,
  `signOut`). Nothing is faked: until the owner adds the Firebase web
  config, the button is disabled and the UI says setup is pending.
- The public web config is served by `api/firebase-config.js` from Vercel
  environment variables, so wiring a project needs no code change:
  `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`,
  `FIREBASE_APP_ID` (required), plus optional
  `FIREBASE_MESSAGING_SENDER_ID` and `FIREBASE_STORAGE_BUCKET`.
  (`NEXT_PUBLIC_`-prefixed names are also accepted.) These values identify
  the project and are not secrets, but put them in Vercel env only, never
  in chat.
- Owner one-time setup (free Spark plan, no card):
  1. Firebase Console → create a project (or reuse a dedicated one; do not
     mix another app's users in by accident).
  2. Authentication → Sign-in method → enable **Google**.
  3. Authentication → Settings → Authorized domains → add
     `free-ai-rock.vercel.app` (each Vercel preview domain used for testing
     must be added separately).
  4. Project settings → add a Web app, copy its config values into the
     Vercel env vars above (Production + Preview), then redeploy.
- After that, verify on the phone: Settings → Continue with Google → pick
  an account → status shows the name; Log out returns to signed-out.
  An `auth/unauthorized-domain` error means step 3 is missing for that
  exact domain.
- GitHub login is unchanged and verified for real against
  `https://api.github.com/user`. AI chat works with no login and no key.
  Android Google sign-in is not part of this change; it would need
  `google-services.json` from the same project and a native build.

## Free AI model
- Default model: Pollinations free text endpoint
  `POST https://text.pollinations.ai/openai`, model `openai`, no key.
- Never send an `Authorization` header to the free endpoint; a dummy key
  triggers payment errors. A key is sent only when the user configures their
  own endpoint + key in Settings.
- Free tier is rate-limited per IP and best-effort; the UI says so honestly
  instead of faking a reply.
