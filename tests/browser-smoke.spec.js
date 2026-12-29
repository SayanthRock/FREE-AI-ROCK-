import { test, expect } from '@playwright/test';

const appUrl = '/index.html';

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
    await expect(page.locator('#messages')).toContainText('Ask better questions');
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
    await expect(page.locator('#ghStatus')).toContainText('Logged in as @SayanthRock');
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

  test('github oauth session is shown and logout works', async ({ page }) => {
    let loggedIn = true;
    await page.route('**/api/auth/github/me', async route => {
      await route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify(loggedIn
          ? { authenticated: true, configured: true, user: { login: 'SayanthRock' } }
          : { authenticated: false, configured: true, user: null })
      });
    });
    await page.route('**/api/auth/github/logout', async route => {
      loggedIn = false;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(appUrl);
    await openSettings(page);
    await expect(page.locator('#ghOauthStatus')).toContainText('Logged in with GitHub as @SayanthRock');
    await page.locator('#ghOauthLogout').click();
    await expect(page.locator('#ghOauthStatus')).toContainText('one tap');
    await expect(page.locator('#ghOauth')).toBeVisible();
  });

  test('github oauth not configured is stated honestly, no fake login', async ({ page }) => {
    await page.route('**/api/auth/github/me', async route => {
      await route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ authenticated: false, configured: false, user: null })
      });
    });
    await page.goto(appUrl);
    await openSettings(page);
    await expect(page.locator('#ghOauthStatus')).toContainText('not set up on this site yet');
    await page.locator('#ghOauth').click();
    await expect(page.locator('#ghOauthStatus')).toContainText('Owner setup needed');
  });
});
