import { json, oauthConfig, readSession } from '../../_github-oauth.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end('Method not allowed');
    return;
  }
  const cfg = oauthConfig();
  const user = readSession(req, cfg.sessionSecret);
  json(res, 200, { authenticated: Boolean(user), configured: cfg.configured, user });
}
