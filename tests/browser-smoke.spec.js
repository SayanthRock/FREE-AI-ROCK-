import { test, expect } from '@playwright/test';

const appUrl = '/index.html';

// UI now defaults to Malayalam; these smoke tests assert the English labels.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('free-ai-rock-language', 'en'));
});

async function seedSettings(page) {
  await page.addInitScript(() => {
    localStorage.setItem('free-ai-rock-config', JSON.stringify({
      endpoint: '/mock/v1/chat/completions',
      apiKey: 'browser-test-key',
      theme: 'dark'
    }));
  });
}

async function mockFreeProvider(page) {
  await page.route('**/text.pollinations.ai/openai', async route => {
    const headers = route.request().headers();
    if (headers.authorization) {
      await route.fulfill({ status: 402, contentType: 'application/json', body: '{}' });
      return;
    }
    const body = 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Free hello.' } }] }) + '\n\n' + 'data: [DONE]\n\n';
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body });
  });
}

async function mockStreamingProvider(page) {
  await page.route('**/mock/v1/chat/completions', async route => {
    const body = [
      'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Hello' } }] }) + '\n\n',
      'data: ' + JSON.stringify({ choices: [{ delta: { content: ' from Rock.' } }] }) + '\n\n',
      'data: [DONE]\n\n'
    ].join('');
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body });
  });
}

async function openSettings(page) {
  const needsOpen = await page.evaluate(() => window.innerWidth <= 760 && !document.querySelector('#sidebar').classList.contains('open'));
  if (needsOpen) {
    await page.locator('#open').click();
  }
  await page.locator('#settings').click();
}

test.describe('FREE AI ROCK browser smoke', () => {
  test('starts a chat, persists it, and renders streamed text', async ({ page }) => {
    await seedSettings(page);
    await mockStreamingProvider(page);
    await page.goto(appUrl);
    await expect(page.locator('#messages')).toContainText('Ask with an image');
    await page.locator('#prompt').fill('Say hello');
    await page.locator('#form').evaluate(form => form.requestSubmit());
    await expect(page.locator('.message.user')).toContainText('Say hello');
    await expect(page.locator('.message.assistant')).toContainText('Hello from Rock.');
    await expect(page.locator('#history')).toContainText('Say hello');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('free-ai-rock-chats')));
    expect(saved).toHaveLength(1);
    expect(saved[0].messages.map(message => message.role)).toEqual(['user', 'assistant']);
  });

  test('stop button aborts an in-flight stream', async ({ page }) => {
    await seedSettings(page);
    await page.route('**/mock/v1/chat/completions', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'partial' } }] }) + '\n\n' });
    });
    await page.goto(appUrl);
    await page.locator('#prompt').fill('Stop this');
    await page.locator('#form').evaluate(form => form.requestSubmit());
    await expect(page.locator('#send')).toContainText('Stop');
    await page.locator('#send').click();
    await expect(page.locator('#send')).toContainText('Send');
    await expect(page.locator('#status')).toContainText('Generation stopped');
  });

  test('free AI works with no key and no login', async ({ page }) => {
    await mockFreeProvider(page);
    await page.goto(appUrl);
    await expect(page.locator('#messages')).toContainText('no API key or login needed');
    await page.locator('#prompt').fill('Hello free');
    await page.locator('#form').evaluate(form => form.requestSubmit());
    await expect(page.locator('.message.assistant')).toContainText('Free hello.');
  });

  test('github login is verified for real', async ({ page }) => {
    await page.route('**/api.github.com/user', async route => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ login: 'SayanthRock' }) });
    });
    await page.goto(appUrl);
    await openSettings(page);
    await page.locator('#ghToken').fill('test-token');
    await page.locator('#ghLogin').click();
    await expect(page.locator('#ghStatus')).toContainText('Logged in with GitHub.');
    await expect(page.locator('#ghStatus')).not.toContainText('SayanthRock');
    await expect(page.locator('#ghToken')).toHaveValue('');
  });

  test('google login honestly reports pending setup without firebase config', async ({ page }) => {
    await page.route('**/api/firebase-config', async route => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ configured: false, missing: ['apiKey'] }) });
    });
    await page.goto(appUrl);
    await openSettings(page);
    await expect(page.locator('#googleStatus')).toContainText('setup is pending');
    await expect(page.locator('#googleLogin')).toBeDisabled();
    await expect(page.locator('#googleLogout')).toBeHidden();
  });

  test('google login signs in and out through firebase auth', async ({ page }) => {
    await page.route('**/api/firebase-config', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          configured: true,
          config: { apiKey: 'test', authDomain: 'example.firebaseapp.com', projectId: 'example', appId: '1:1:web:test' }
        })
      });
    });
    await page.route('**/firebasejs/*/firebase-app.js', async route => {
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: 'export function initializeApp(config){ window.__firebaseConfig = config; return {}; }' });
    });
    await page.route('**/firebasejs/*/firebase-auth.js', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'text/javascript',
        body: [
          'let listener = null;',
          'export function getAuth(){ return {}; }',
          'export class GoogleAuthProvider { setCustomParameters(){} }',
          'export function onAuthStateChanged(auth, fn){ listener = fn; fn(null); return () => {}; }',
          'export async function signInWithPopup(){ const user = { displayName: "Test User" }; listener(user); return { user }; }',
          'export async function signOut(){ listener(null); }'
        ].join('\n')
      });
    });
    await page.goto(appUrl);
    await openSettings(page);
    await expect(page.locator('#googleStatus')).toContainText('Not logged in with Google');
    await page.locator('#googleLogin').click();
    await expect(page.locator('#googleStatus')).toContainText('Logged in with Google.');
    await expect(page.locator('#googleStatus')).not.toContainText('Test User');
    await expect(page.locator('#googleLogout')).toBeVisible();
    await page.locator('#googleLogout').click();
    await expect(page.locator('#googleStatus')).toContainText('Logged out of Google');
    const config = await page.evaluate(() => window.__firebaseConfig);
    expect(config.projectId).toBe('example');
  });

  test('saved keys and account names are not shown in settings', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('free-ai-rock-config', JSON.stringify({
        endpoint: '/mock/v1/chat/completions',
        apiKey: 'browser-test-key',
        ghToken: 'browser-test-token',
        ghUser: 'SomeUser',
        theme: 'dark'
      }));
    });
    await page.goto(appUrl);
    await openSettings(page);
    await expect(page.locator('#key')).toHaveValue('');
    await expect(page.locator('#ghToken')).toHaveValue('');
    await expect(page.locator('#endpoint')).toHaveValue('');
    await expect(page.locator('#ghStatus')).toContainText('Logged in with GitHub.');
    await expect(page.locator('#ghStatus')).not.toContainText('SomeUser');
    await page.locator('#saveSettings').click();
    const cfg = await page.evaluate(() => JSON.parse(localStorage.getItem('free-ai-rock-config')));
    expect(cfg.apiKey).toBe('browser-test-key');
    expect(cfg.ghToken).toBe('browser-test-token');
    expect(cfg.endpoint).toBe('/mock/v1/chat/completions');
    expect(cfg.ghUser).toBeUndefined();
  });

  test('switches dark, light, and system themes', async ({ page }) => {
    await seedSettings(page);
    await page.goto(appUrl);
    await openSettings(page);
    await page.locator('#theme').selectOption('light');
    await page.locator('#saveSettings').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await openSettings(page);
    await page.locator('#theme').selectOption('dark');
    await page.locator('#saveSettings').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await openSettings(page);
    await page.locator('#theme').selectOption('system');
    await page.locator('#saveSettings').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/);
  });
});

test.describe('FREE AI ROCK UI/UX improvements', () => {
  test('model picker and top actions stay visible on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto(appUrl);
    await expect(page.locator('#model')).toBeVisible();
    await expect(page.locator('#rename')).toBeVisible();
    await expect(page.locator('#topSettings')).toBeVisible();
    await expect(page.locator('#mic')).toBeVisible();
  });

  test('send enables only with text, composer grows, Escape closes settings', async ({ page }) => {
    await page.goto(appUrl);
    await expect(page.locator('#send')).toBeDisabled();
    await page.locator('#prompt').fill('line one\nline two\nline three\nline four');
    await expect(page.locator('#send')).toBeEnabled();
    const height = await page.locator('#prompt').evaluate(el => el.getBoundingClientRect().height);
    expect(height).toBeGreaterThan(70);
    await openSettings(page);
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
  });

  test('settings fields fit a phone screen without sideways overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto(appUrl);
    await openSettings(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator('#ghToken')).toBeVisible();
    await expect(page.locator('#key')).toBeVisible();
  });
});
