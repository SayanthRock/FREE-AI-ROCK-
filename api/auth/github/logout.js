import { SESSION_COOKIE, clearCookieHeader, json } from '../../_github-oauth.js';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'POST');
    res.end('Method not allowed');
    return;
  }
  json(res, 200, { ok: true }, [clearCookieHeader(SESSION_COOKIE)]);
}
