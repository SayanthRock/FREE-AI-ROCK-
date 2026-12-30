import { test, expect } from '@playwright/test';

const appUrl = '/index.html';
// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
);

async function mockFreeProvider(page, onBody) {
  await page.route('**/text.pollinations.ai/openai', async route => {
    if (onBody) onBody(JSON.parse(route.request().postData()));
    const body = 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'കണ്ടു, നന്നായിരിക്കുന്നു.' } }] }) + '\n\n' + 'data: [DONE]\n\n';
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body });
  });
}

test.describe('image, language and voice conversation', () => {
  test('Malayalam by default, English switch persists', async ({ page }) => {
    await page.goto(appUrl);
    await expect(page.locator('#language')).toHaveValue('ml');
    await expect(page.locator('#messages')).toContainText('മലയാളത്തിൽ സംസാരിക്കൂ');
    await page.locator('#language').selectOption('en');
    await expect(page.locator('#messages')).toContainText('Talk in Malayalam or English');
    await page.reload();
    await expect(page.locator('#language')).toHaveValue('en');
    await expect(page.locator('#prompt')).toHaveAttribute('placeholder', 'Ask anything...');
  });

  test('image upload is sent with the question and shown in chat', async ({ page }) => {
    let sentBody = null;
    await mockFreeProvider(page, body => { sentBody = body; });
    await page.goto(appUrl);
    await page.locator('#imageInput').setInputFiles({
      name: 'photo.png', mimeType: 'image/png', buffer: PNG
    });
    await expect(page.locator('#imagePreview')).toBeVisible();
    await page.locator('#prompt').fill('ഇത് എന്താണ്?');
    await page.locator('#form').evaluate(form => form.requestSubmit());
    await expect(page.locator('.message.assistant')).toContainText('കണ്ടു');
    await expect(page.locator('.message.user img.chat-image')).toBeVisible();
    const userMessage = sentBody.messages.find(m => m.role === 'user');
    expect(Array.isArray(userMessage.content)).toBe(true);
    expect(userMessage.content[0]).toEqual({ type: 'text', text: 'ഇത് എന്താണ്?' });
    expect(userMessage.content[1].type).toBe('image_url');
    expect(userMessage.content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
  });

  test('voice conversation listens, answers aloud, then listens again', async ({ page }) => {
    await page.addInitScript(() => {
      window.__spoken = [];
      window.__listenCount = 0;
      class FakeRecognition {
        start() {
          window.__listenCount++;
          if (window.__listenCount === 1) {
            setTimeout(() => this.onresult({
              results: [[{ transcript: 'ഹലോ, സുഖമാണോ?' }]]
            }), 50);
          }
        }
        abort() {}
      }
      window.SpeechRecognition = FakeRecognition;
      window.webkitSpeechRecognition = FakeRecognition;
      const fakeSynth = {
        cancel() {},
        speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 30); }
      };
      try {
        Object.defineProperty(window, 'speechSynthesis', { value: fakeSynth, configurable: true });
      } catch {
        window.speechSynthesis.speak = fakeSynth.speak;
        window.speechSynthesis.cancel = fakeSynth.cancel;
      }
    });
    await mockFreeProvider(page);
    await page.goto(appUrl);
    await page.locator('#voiceChat').click();
    await expect(page.locator('.message.user')).toContainText('ഹലോ, സുഖമാണോ?');
    await expect(page.locator('.message.assistant')).toContainText('കണ്ടു');
    await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__listenCount)).toBeGreaterThanOrEqual(2);
    await page.locator('#voiceChat').click();
    await expect(page.locator('#voiceChat')).toHaveAttribute('aria-pressed', 'false');
  });

  test('renders markdown bold, code blocks, and newlines properly', async ({ page }) => {
    await page.route('**/text.pollinations.ai/openai', async route => {
      const text = 'Hello **Rock**\nLine two\n```js\nconst a = 1;\n```';
      const body = 'data: ' + JSON.stringify({ choices: [{ delta: { content: text } }] }) + '\n\n' + 'data: [DONE]\n\n';
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body });
    });
    await page.goto(appUrl);
    await page.locator('#language').selectOption('en');
    await page.locator('#prompt').fill('Format check');
    await page.locator('#form').evaluate(form => form.requestSubmit());
    await expect(page.locator('.message.assistant strong')).toContainText('Rock');
    await expect(page.locator('.message.assistant .code-block code')).toContainText('const a = 1;');
    await expect(page.locator('.message.assistant')).toContainText('Line two');
  });

  test('header toggle and Settings translate completely between Malayalam and English', async ({ page }) => {
    await page.goto(appUrl);
    await page.locator('#topSettings').click();
    await expect(page.locator('#settingsHeading')).toContainText('ക്രമീകരണങ്ങൾ');
    await page.locator('#langCardEn').click();
    await expect(page.locator('#settingsHeading')).toContainText('Workspace settings');
    await page.locator('#langCardMl').click();
    await expect(page.locator('#settingsHeading')).toContainText('ക്രമീകരണങ്ങൾ');
    await page.locator('#closeSettings').click();
    await page.locator('#headerLangToggle').click();
    await expect(page.locator('#language')).toHaveValue('en');
  });

  test('Malayalam UI fits phone screen without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto(appUrl);
    const overflowMain = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowMain).toBeLessThanOrEqual(0);
    await page.locator('#topSettings').click();
    const overflowSettings = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowSettings).toBeLessThanOrEqual(0);
  });

  test('overview landing page switches language and has valid links', async ({ page }) => {
    await page.goto('/free-ai-rock.html');
    await expect(page.locator('h1')).toContainText('മലയാളത്തിലും');
    await page.locator('#langBtn').click();
    await expect(page.locator('h1')).toContainText('Real AI assistant');
    const hrefs = await page.locator('a[href="#"]').count();
    expect(hrefs).toBe(0);
  });
});
