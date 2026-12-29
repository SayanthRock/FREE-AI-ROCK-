import {
  SESSION_COOKIE, SESSION_MAX_AGE, STATE_COOKIE, clearCookieHeader, cookieHeader,
  createSession, oauthConfig, parseCookies, redirect, timingSafeEqualStr
} from '../../_github-oauth.js';

export default async function handler(req, res) {
  const cfg = oauthConfig();
  const clearState = clearCookieHeader(STATE_COOKIE);
  if (!cfg.configured) {
    redirect(res, '/?github_login=setup-needed', [clearState]);
    return;
  }
  const url = new URL(req.url, 'https://free-ai-rock.vercel.app');
  const code = url.searchParams.get('code') || '';
  const state = url.searchParams.get('state') || '';
  const expectedState = parseCookies(req)[STATE_COOKIE] || '';
  if (!code || !timingSafeEqualStr(state, expectedState)) {
    redirect(res, '/?github_login=error', [clearState]);
    return;
  }
  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: cfg.redirectUri
      })
    });
    const tokenData = await tokenRes.json().catch(() => null);
    if (!tokenRes.ok || !tokenData?.access_token) throw new Error('token exchange failed');
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'FREE-AI-ROCK'
      }
    });
    const user = await userRes.json().catch(() => null);
    if (!userRes.ok || !user?.login) throw new Error('user lookup failed');
    // The access token is used once here and never stored or sent to the browser.
    const session = createSession(user, cfg.sessionSecret);
    redirect(res, '/?github_login=ok', [cookieHeader(SESSION_COOKIE, session, SESSION_MAX_AGE), clearState]);
  } catch {
    redirect(res, '/?github_login=error', [clearState]);
  }
}
