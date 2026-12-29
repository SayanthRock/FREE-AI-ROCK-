import { STATE_COOKIE, cookieHeader, oauthConfig, randomState, redirect } from '../../_github-oauth.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end('Method not allowed');
    return;
  }
  const cfg = oauthConfig();
  if (!cfg.configured) {
    redirect(res, '/?github_login=setup-needed');
    return;
  }
  const redirectUrl = new URL(cfg.redirectUri);
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  // The state cookie must be set on the same host GitHub returns to.
  if (host && host !== redirectUrl.host) {
    redirect(res, `${redirectUrl.origin}/api/auth/github/start`);
    return;
  }
  const state = randomState();
  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', cfg.clientId);
  authorize.searchParams.set('redirect_uri', cfg.redirectUri);
  authorize.searchParams.set('scope', 'read:user');
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('allow_signup', 'true');
  redirect(res, authorize.toString(), [cookieHeader(STATE_COOKIE, state, 600)]);
}
