import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, oauthConfig, readSession, timingSafeEqualStr } from '../api/_github-oauth.js';

test('oauth is not configured without owner env keys', () => {
  assert.equal(oauthConfig({}).configured, false);
  assert.equal(oauthConfig({ GITHUB_OAUTH_CLIENT_ID: 'id', GITHUB_OAUTH_CLIENT_SECRET: 'secret' }).configured, true);
});

test('signed session round-trips and tampering is rejected', () => {
  const now = 1_700_000_000_000;
  const value = createSession({ login: 'SayanthRock', name: 'Sayanth', avatar_url: 'https://example.com/a.png' }, 'test-secret', now);
  const req = { headers: { cookie: `free_ai_rock_github_session=${encodeURIComponent(value)}` } };
  assert.deepEqual(readSession(req, 'test-secret', now + 1000), {
    login: 'SayanthRock', name: 'Sayanth', avatar_url: 'https://example.com/a.png'
  });
  assert.equal(readSession(req, 'wrong-secret', now + 1000), null);
  assert.equal(readSession(req, 'test-secret', now + 8 * 24 * 60 * 60 * 1000), null);
});

test('state comparison requires an exact non-empty match', () => {
  assert.equal(timingSafeEqualStr('abc', 'abc'), true);
  assert.equal(timingSafeEqualStr('abc', 'abd'), false);
  assert.equal(timingSafeEqualStr('', ''), false);
});
