import crypto from 'node:crypto';

export const SESSION_COOKIE = 'free_ai_rock_github_session';
export const STATE_COOKIE = 'free_ai_rock_github_oauth_state';
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
const DEFAULT_REDIRECT_URI = 'https://free-ai-rock.vercel.app/api/auth/github/callback';

export function oauthConfig(env = process.env) {
  const clientId = env.GITHUB_OAUTH_CLIENT_ID || '';
  const clientSecret = env.GITHUB_OAUTH_CLIENT_SECRET || '';
  const sessionSecret = env.SESSION_SECRET || clientSecret;
  return {
    clientId,
    clientSecret,
    sessionSecret,
    redirectUri: env.GITHUB_OAUTH_REDIRECT_URI || DEFAULT_REDIRECT_URI,
    configured: Boolean(clientId && clientSecret && sessionSecret)
  };
}

export function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers?.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookieHeader(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearCookieHeader(name) {
  return cookieHeader(name, '', 0);
}

export function randomState() {
  return crypto.randomBytes(32).toString('base64url');
}

export function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && ba.length > 0 && crypto.timingSafeEqual(ba, bb);
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createSession(user, secret, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({
    login: user.login,
    name: user.name || '',
    avatar_url: user.avatar_url || '',
    exp: now + SESSION_MAX_AGE * 1000
  })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

export function readSession(req, secret, now = Date.now()) {
  if (!secret) return null;
  const raw = parseCookies(req)[SESSION_COOKIE] || '';
  const [payload, signature] = raw.split('.');
  if (!payload || !signature || !timingSafeEqualStr(signature, sign(payload, secret))) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!user.login || !user.exp || user.exp < now) return null;
    return { login: user.login, name: user.name || '', avatar_url: user.avatar_url || '' };
  } catch {
    return null;
  }
}

export function redirect(res, location, cookies = []) {
  res.statusCode = 302;
  res.setHeader('Location', location);
  res.setHeader('Cache-Control', 'no-store');
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.end();
}

export function json(res, status, body, cookies = []) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.end(JSON.stringify(body));
}
